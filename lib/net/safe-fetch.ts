import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import type { Transform } from 'node:stream';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import { isBlockedAddress } from './ip-guard';

/**
 * Fetches a URL on behalf of a user without letting them reach the app's own
 * network (SSRF). Used by the recipe importer for pages and images. Rules:
 *
 * - only `http` and `https`, on the default ports (80 and 443), no
 *   `user:password@` in the address;
 * - every address the host name resolves to must be public (`ip-guard`), and
 *   the connection is made to one of those checked addresses, so a host that
 *   answers differently a second time (DNS rebinding) cannot slip through;
 * - redirects are followed by hand, a few at most, and each one is checked
 *   again from the start;
 * - a limit on the size of the body (also after decompression) and on the
 *   total time; only the content types the caller asks for;
 * - a clear User-Agent, no cookies, no credentials.
 *
 * Server only. Never log the URL or the response: they come from the user.
 */

export type SafeFetchErrorCode =
  | 'invalidUrl'
  | 'blockedAddress'
  | 'dnsFailed'
  | 'timeout'
  | 'tooManyRedirects'
  | 'badStatus'
  | 'badContentType'
  | 'tooLarge'
  | 'networkError';

export type SafeFetchResult =
  | {
      ok: true;
      /** The address the body came from, after redirects. */
      url: string;
      /** The content type without parameters, in lower case. */
      contentType: string;
      /** The `Content-Type` header as sent (it may name a charset). */
      contentTypeHeader: string;
      body: Uint8Array;
    }
  | {
      ok: false;
      error: SafeFetchErrorCode;
      /** The HTTP status, for `badStatus`. */
      status?: number;
    };

export interface SafeFetchOptions {
  /** The most bytes of body (after decompression). */
  maxBytes: number;
  /** The content types accepted: an exact type or a prefix ending in `/`. */
  contentTypes: readonly string[];
  /** The `Accept` header to send. */
  accept: string;
  /** Total time for all redirects together. Default 10 seconds. */
  timeoutMs?: number;
  /** Default 5. */
  maxRedirects?: number;
}

/**
 * The parts that tests replace (a fake resolver, a local test server). The
 * defaults are the real rules; nothing in the app passes anything else.
 */
export interface SafeFetchDeps {
  lookup: (
    hostname: string,
    callback: (
      error: NodeJS.ErrnoException | null,
      addresses: LookupAddress[]
    ) => void
  ) => void;
  isBlocked: (address: string) => boolean;
  allowedPorts: readonly number[];
}

const DEFAULT_DEPS: SafeFetchDeps = {
  lookup: (hostname, callback) =>
    dnsLookup(hostname, { all: true, verbatim: true }, callback),
  isBlocked: isBlockedAddress,
  allowedPorts: [80, 443],
};

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_REDIRECTS = 5;
const MAX_URL_LENGTH = 2000;
const USER_AGENT =
  'WhatIsForDinnerBot/1.0 (recipe import for a personal app; one page per request)';
const BLOCKED_CODE = 'EBLOCKEDADDRESS';

/** The address as a URL, or `null` when it may not be fetched at all. */
export const parseFetchUrl = (
  input: string,
  allowedPorts: readonly number[] = DEFAULT_DEPS.allowedPorts
): URL | null => {
  if (input.length > MAX_URL_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username !== '' || url.password !== '') return null;
  if (url.hostname === '') return null;
  if (url.port !== '' && !allowedPorts.includes(Number(url.port))) return null;
  return url;
};

/** The host name without the brackets an IPv6 address has in a URL. */
const hostOf = (url: URL): string => url.hostname.replace(/^\[|\]$/g, '');

type Hop =
  | { type: 'redirect'; location: string }
  | {
      type: 'done';
      contentType: string;
      contentTypeHeader: string;
      body: Uint8Array;
    }
  | { type: 'error'; error: SafeFetchErrorCode; status?: number };

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const decoderFor = (encoding: string | undefined) => {
  switch ((encoding ?? '').trim().toLowerCase()) {
    case '':
    case 'identity':
      return null;
    case 'gzip':
    case 'x-gzip':
      return createGunzip();
    case 'deflate':
      return createInflate();
    case 'br':
      return createBrotliDecompress();
    default:
      return undefined;
  }
};

const matchesType = (type: string, allowed: readonly string[]): boolean =>
  allowed.some(rule =>
    rule.endsWith('/') ? type.startsWith(rule) : type === rule
  );

const errorFor = (error: NodeJS.ErrnoException): SafeFetchErrorCode => {
  if (error.code === BLOCKED_CODE) return 'blockedAddress';
  if (error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN') {
    return 'dnsFailed';
  }
  if (error.code === 'ETIMEDOUT') return 'timeout';
  return 'networkError';
};

/** One request, without following a redirect. */
const requestOnce = (
  url: URL,
  options: SafeFetchOptions,
  deps: SafeFetchDeps,
  deadline: number
): Promise<Hop> =>
  new Promise(resolve => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return resolve({ type: 'error', error: 'timeout' });

    let settled = false;
    let decoder: Transform | null = null;
    const finish = (hop: Hop) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      // Stopping early must really stop: reading and discarding a body
      // (`resume()`) would keep the socket busy for as long as the server
      // keeps sending, with no deadline and no size limit left. Destroying the
      // request drops the rest of the response and closes the connection.
      if (hop.type !== 'done') {
        decoder?.destroy();
        request.destroy();
      }
      resolve(hop);
    };

    const transport = url.protocol === 'https:' ? https : http;
    const request = transport.request(
      {
        hostname: hostOf(url),
        port: url.port === '' ? undefined : Number(url.port),
        path: `${url.pathname}${url.search}`,
        method: 'GET',
        // A new connection for every request: nothing is shared or reused.
        agent: false,
        headers: {
          Accept: options.accept,
          'Accept-Encoding': 'gzip, deflate, br',
          'User-Agent': USER_AGENT,
        },
        // The only place a host name becomes an address. Every address must be
        // public, and the connection goes to one of these checked addresses.
        lookup: (hostname, lookupOptions, callback) => {
          deps.lookup(hostname, (error, addresses) => {
            if (error) return callback(error, '', 0);
            if (
              addresses.length === 0 ||
              addresses.some(item => deps.isBlocked(item.address))
            ) {
              const blocked: NodeJS.ErrnoException = new Error(
                'Address is not public'
              );
              blocked.code = BLOCKED_CODE;
              return callback(blocked, '', 0);
            }
            if (typeof lookupOptions === 'object' && lookupOptions.all) {
              return (
                callback as unknown as (
                  error: null,
                  addresses: LookupAddress[]
                ) => void
              )(null, addresses);
            }
            return callback(null, addresses[0].address, addresses[0].family);
          });
        },
      },
      response => {
        const status = response.statusCode ?? 0;

        if (REDIRECT_STATUSES.has(status)) {
          const location = response.headers.location;
          return finish(
            location
              ? { type: 'redirect', location }
              : { type: 'error', error: 'badStatus', status }
          );
        }
        if (status < 200 || status > 299) {
          return finish({ type: 'error', error: 'badStatus', status });
        }

        const header = response.headers['content-type'] ?? '';
        const type = header.split(';')[0].trim().toLowerCase();
        if (!matchesType(type, options.contentTypes)) {
          return finish({ type: 'error', error: 'badContentType' });
        }

        const chosen = decoderFor(response.headers['content-encoding']);
        if (chosen === undefined) {
          return finish({ type: 'error', error: 'networkError' });
        }
        decoder = chosen;

        // The limit is on decoded bytes. Without an encoding the header says
        // how many there will be, so a big body is refused before it is read;
        // with one, `Content-Length` counts the compressed bytes, which says
        // nothing about the decoded size, so only the running count decides.
        const declared = Number(response.headers['content-length']);
        if (
          chosen === null &&
          Number.isFinite(declared) &&
          declared > options.maxBytes
        ) {
          return finish({ type: 'error', error: 'tooLarge' });
        }

        const chunks: Buffer[] = [];
        let total = 0;
        const source = decoder ? response.pipe(decoder) : response;
        source.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > options.maxBytes) {
            // Counted after decompression, so a small compressed bomb is cut
            // off as soon as it grows past the limit.
            return finish({ type: 'error', error: 'tooLarge' });
          }
          chunks.push(chunk);
        });
        source.on('end', () =>
          finish({
            type: 'done',
            contentType: type,
            contentTypeHeader: header,
            body: Buffer.concat(chunks),
          })
        );
        source.on('error', () =>
          finish({ type: 'error', error: 'networkError' })
        );
        response.on('error', () =>
          finish({ type: 'error', error: 'networkError' })
        );
        response.on('close', () => {
          // The connection ended before the whole body arrived.
          if (!response.complete) {
            finish({ type: 'error', error: 'networkError' });
          }
        });
      }
    );

    const timer = setTimeout(() => {
      request.destroy();
      finish({ type: 'error', error: 'timeout' });
    }, remaining);
    request.on('error', (error: NodeJS.ErrnoException) =>
      finish({ type: 'error', error: errorFor(error) })
    );
    request.end();
  });

/**
 * Fetches `input` under the rules at the top of this file. Never throws: every
 * failure is a result with an error code.
 */
export const safeFetch = async (
  input: string,
  options: SafeFetchOptions,
  deps: SafeFetchDeps = DEFAULT_DEPS
): Promise<SafeFetchResult> => {
  const deadline = Date.now() + (options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;

  let current = parseFetchUrl(input, deps.allowedPorts);
  if (!current) return { ok: false, error: 'invalidUrl' };

  for (let redirects = 0; redirects <= maxRedirects; redirects++) {
    // An address written as an IP number never reaches the resolver, so it is
    // judged here. (`new URL` turns `2130706433` or `0x7f.1` into 127.0.0.1.)
    const host = hostOf(current);
    if (isIP(host) !== 0 && deps.isBlocked(host)) {
      return { ok: false, error: 'blockedAddress' };
    }

    const hop = await requestOnce(current, options, deps, deadline);
    if (hop.type === 'error') {
      return { ok: false, error: hop.error, status: hop.status };
    }
    if (hop.type === 'done') {
      return {
        ok: true,
        url: current.href,
        contentType: hop.contentType,
        contentTypeHeader: hop.contentTypeHeader,
        body: hop.body,
      };
    }

    // A redirect is a new request: it starts the checks again.
    let target: string;
    try {
      target = new URL(hop.location, current).href;
    } catch {
      return { ok: false, error: 'invalidUrl' };
    }
    const next = parseFetchUrl(target, deps.allowedPorts);
    if (!next) return { ok: false, error: 'invalidUrl' };
    current = next;
  }
  return { ok: false, error: 'tooManyRedirects' };
};
