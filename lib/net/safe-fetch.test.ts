// @vitest-environment node
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { brotliCompressSync, deflateSync, gzipSync } from 'node:zlib';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  parseFetchUrl,
  safeFetch,
  type SafeFetchDeps,
  type SafeFetchOptions,
} from './safe-fetch';

/**
 * The test server below listens on 127.0.0.1 only, on a free port, and the
 * names used in these tests are resolved by a fake resolver, so nothing leaves
 * this machine and no DNS server is asked. That is deliberate: a mocked
 * transport could not show what `safeFetch` is for (a gzip bomb that is cut
 * off, a body that never ends being closed, a socket pinned to a checked
 * address). The one test that uses the real rules and the default resolver
 * mocks `node:dns` instead.
 */
const dns = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock('node:dns', async importOriginal => {
  const actual = await importOriginal<typeof import('node:dns')>();
  return { ...actual, default: actual, lookup: dns.lookup };
});

const HTML: SafeFetchOptions = {
  maxBytes: 100_000,
  contentTypes: ['text/html', 'application/xhtml+xml'],
  accept: 'text/html',
};

let server: http.Server;
let port = 0;
let handler: http.RequestListener = () => undefined;
const requests: http.IncomingMessage[] = [];

beforeAll(async () => {
  server = http.createServer((request, response) => {
    requests.push(request);
    handler(request, response);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});

afterEach(() => {
  requests.length = 0;
  server.closeAllConnections();
});

afterAll(async () => {
  await new Promise<void>(resolve => server.close(() => resolve()));
});

/** The names a test uses, and where the fake resolver sends them. */
const lookups: string[] = [];
const testDeps = (overrides: Partial<SafeFetchDeps> = {}): SafeFetchDeps => ({
  lookup: (hostname, callback) => {
    lookups.push(hostname);
    callback(null, [
      {
        address: hostname === 'evil.test' ? '169.254.169.254' : '127.0.0.1',
        family: 4,
      },
    ]);
  },
  // Only the test server counts as public here.
  isBlocked: address => address !== '127.0.0.1',
  allowedPorts: [port],
  ...overrides,
});

const url = (path = '/', host = 'good.test') => `http://${host}:${port}${path}`;

const html = (body = '<p>hi</p>') =>
  ((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(body);
  }) satisfies http.RequestListener;

describe('parseFetchUrl', () => {
  it.each([
    'http://example.com/recipe',
    'https://example.com/recipe?id=1#top',
    'https://example.com:443/recipe',
    'http://example.com:80/',
    'https://[2606:4700::1]/',
  ])('accepts %s', input => {
    expect(parseFetchUrl(input)).not.toBeNull();
  });

  it.each([
    ['ftp://example.com/file', 'another protocol'],
    ['file:///etc/passwd', 'a local file'],
    ['javascript:alert(1)', 'a script'],
    ['data:text/html,<p>x</p>', 'a data address'],
    ['gopher://example.com/', 'another protocol'],
    ['not a url', 'not an address'],
    ['', 'nothing'],
    ['//example.com/', 'no protocol'],
    ['http://user:pass@example.com/', 'a password in the address'],
    ['http://user@example.com/', 'a user name in the address'],
    ['http://example.com:8080/', 'another port'],
    ['https://example.com:8443/', 'another port'],
    ['http://example.com:22/', 'another port'],
    [`http://example.com/${'a'.repeat(2000)}`, 'a very long address'],
  ])('refuses %s (%s)', input => {
    expect(parseFetchUrl(input)).toBeNull();
  });
});

describe('safeFetch: addresses that are refused before any request', () => {
  it.each([
    'ftp://example.com/',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'not a url',
    'http://user:pass@example.com/',
    'http://example.com:8080/',
  ])('says invalidUrl for %s', async input => {
    expect(await safeFetch(input, HTML)).toEqual({
      ok: false,
      error: 'invalidUrl',
      status: undefined,
    });
  });

  it.each([
    'http://127.0.0.1/',
    'http://127.1/',
    'http://0x7f.0.0.1/',
    'http://2130706433/',
    'http://017700000001/',
    'http://0.0.0.0/',
    'http://10.0.0.5/admin',
    'http://192.168.1.1/',
    'http://172.16.0.1/',
    'http://169.254.169.254/latest/meta-data/',
    'http://100.64.0.1/',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://[::ffff:7f00:1]/',
    'http://[fe80::1]/',
    'http://[fd00::1]/',
    'http://[64:ff9b::7f00:1]/',
    'https://127.0.0.1/',
  ])('blocks the address %s without connecting', async input => {
    const result = await safeFetch(input, HTML);

    expect(result).toMatchObject({ ok: false, error: 'blockedAddress' });
  });
});

describe('safeFetch: the real rules with a mocked resolver', () => {
  /** What the (mocked) system resolver answers for any host name. */
  const resolvesTo = (...addresses: string[]) =>
    dns.lookup.mockImplementation(
      (
        _host: string,
        _options: unknown,
        callback: (
          error: Error | null,
          answers: { address: string; family: number }[]
        ) => void
      ) =>
        callback(
          null,
          addresses.map(address => ({
            address,
            family: address.includes(':') ? 6 : 4,
          }))
        )
    );

  beforeEach(() => {
    dns.lookup.mockReset();
  });

  it.each([
    ['loopback', ['127.0.0.1']],
    ['IPv6 loopback', ['::1']],
    ['the cloud metadata address', ['169.254.169.254']],
    ['a private address', ['10.0.0.5']],
    ['one private answer among public ones', ['93.184.216.34', '10.0.0.5']],
    ['an IPv4 address hidden in IPv6', ['::ffff:127.0.0.1']],
    ['no answer at all', []],
  ])('blocks a host name that resolves to %s', async (_name, addresses) => {
    resolvesTo(...addresses);

    const result = await safeFetch('http://recipes.example/', HTML);

    expect(result).toMatchObject({ ok: false, error: 'blockedAddress' });
    expect(dns.lookup).toHaveBeenCalledTimes(1);
  });

  it('reports a host name that does not resolve', async () => {
    dns.lookup.mockImplementation(
      (
        _host: string,
        _options: unknown,
        callback: (error: Error & { code: string }) => void
      ) =>
        callback(Object.assign(new Error('not found'), { code: 'ENOTFOUND' }))
    );

    expect(await safeFetch('http://nowhere.example/', HTML)).toMatchObject({
      ok: false,
      error: 'dnsFailed',
    });
  });
});

describe('safeFetch: a normal page', () => {
  it('returns the body, the type, and the address it came from', async () => {
    handler = html('<p>Soup</p>');

    const result = await safeFetch(url('/soup'), HTML, testDeps());

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(new TextDecoder().decode(result.body)).toBe('<p>Soup</p>');
    expect(result.contentType).toBe('text/html');
    expect(result.contentTypeHeader).toBe('text/html; charset=utf-8');
    expect(result.url).toBe(url('/soup'));
  });

  it('sends a clear User-Agent, what was asked to Accept, and no cookies', async () => {
    handler = html();

    await safeFetch(
      url('/'),
      { ...HTML, accept: 'text/html,q=0.9' },
      testDeps()
    );

    const [request] = requests;
    expect(request.headers['user-agent']).toMatch(/^WhatIsForDinnerBot\/1\.0/);
    expect(request.headers.accept).toBe('text/html,q=0.9');
    expect(request.headers.cookie).toBeUndefined();
    expect(request.headers.authorization).toBeUndefined();
    expect(request.method).toBe('GET');
  });

  it('asks for the path and the query string', async () => {
    handler = html();

    await safeFetch(url('/a/b?x=1&y=2'), HTML, testDeps());

    expect(requests[0].url).toBe('/a/b?x=1&y=2');
  });

  it('resolves the host name once and connects to that address', async () => {
    handler = html();
    lookups.length = 0;

    await safeFetch(url('/'), HTML, testDeps());

    // One resolution, whose answer was checked and then used: the address
    // cannot change between the check and the connection.
    expect(lookups).toEqual(['good.test']);
  });
});

describe('safeFetch: a server that never stops sending', () => {
  /**
   * A handler that answers with `headers` and then sends a chunk every few
   * milliseconds until the connection is closed. `closed` resolves when the
   * server sees that happen.
   */
  const endless = (status: number, headers: Record<string, string>) => {
    let resolveClosed: () => void = () => {};
    const closed = new Promise<void>(resolve => {
      resolveClosed = resolve;
    });
    const handler: http.RequestListener = (_request, response) => {
      response.writeHead(status, headers);
      const timer = setInterval(() => response.write('x'.repeat(1024)), 5);
      response.on('close', () => {
        clearInterval(timer);
        resolveClosed();
      });
    };
    return { handler, closed };
  };

  const stopsSoon = (closed: Promise<void>) =>
    Promise.race([
      closed.then(() => 'closed'),
      new Promise(resolve => setTimeout(() => resolve('still open'), 2000)),
    ]);

  it.each([
    [302, { Location: '/elsewhere' }],
    [500, { 'Content-Type': 'text/html' }],
    [404, {}],
  ] as const)(
    'closes the connection after a %i answer instead of reading the body',
    async (status, headers) => {
      const server = endless(status, headers);
      handler = server.handler;

      const result = await safeFetch(
        url('/'),
        // A redirect is followed, so stop it from asking again.
        { ...HTML, maxRedirects: 0 },
        testDeps()
      );

      expect(result.ok).toBe(false);
      expect(await stopsSoon(server.closed)).toBe('closed');
    }
  );

  it('closes the connection when the content type is not accepted', async () => {
    const server = endless(200, { 'Content-Type': 'application/zip' });
    handler = server.handler;

    expect(await safeFetch(url('/'), HTML, testDeps())).toMatchObject({
      ok: false,
      error: 'badContentType',
    });
    expect(await stopsSoon(server.closed)).toBe('closed');
  });

  it('closes the connection when the body grows past the limit', async () => {
    const server = endless(200, { 'Content-Type': 'text/html' });
    handler = server.handler;

    expect(
      await safeFetch(url('/'), { ...HTML, maxBytes: 4096 }, testDeps())
    ).toMatchObject({ ok: false, error: 'tooLarge' });
    expect(await stopsSoon(server.closed)).toBe('closed');
  });

  it('closes the connection when the deadline passes', async () => {
    const server = endless(200, { 'Content-Type': 'text/html' });
    handler = server.handler;

    expect(
      await safeFetch(
        url('/'),
        { ...HTML, timeoutMs: 150, maxBytes: 1e9 },
        testDeps()
      )
    ).toMatchObject({ ok: false, error: 'timeout' });
    expect(await stopsSoon(server.closed)).toBe('closed');
  });
});

describe('safeFetch: redirects', () => {
  it('follows a redirect, also a relative one', async () => {
    handler = (request, response) => {
      if (request.url === '/old') {
        response.writeHead(301, { Location: '/new' });
        return response.end();
      }
      return html('<p>new</p>')(request, response);
    };

    const result = await safeFetch(url('/old'), HTML, testDeps());

    expect(result.ok && result.url).toBe(url('/new'));
    expect(requests.map(request => request.url)).toEqual(['/old', '/new']);
  });

  it.each([301, 302, 303, 307, 308])('follows a %i', async status => {
    handler = (request, response) => {
      if (request.url === '/a') {
        response.writeHead(status, { Location: '/b' });
        return response.end();
      }
      return html()(request, response);
    };

    expect((await safeFetch(url('/a'), HTML, testDeps())).ok).toBe(true);
  });

  it('checks the address of every hop: a redirect to an internal host is refused', async () => {
    handler = (_request, response) => {
      response.writeHead(302, { Location: url('/meta', 'evil.test') });
      response.end();
    };

    const result = await safeFetch(url('/'), HTML, testDeps());

    expect(result).toMatchObject({ ok: false, error: 'blockedAddress' });
    // The first request was made, the second never was.
    expect(requests).toHaveLength(1);
  });

  it('refuses a redirect to a private IP number', async () => {
    handler = (_request, response) => {
      response.writeHead(302, { Location: 'http://10.0.0.1/' });
      response.end();
    };

    expect(await safeFetch(url('/'), HTML, testDeps())).toMatchObject({
      ok: false,
      error: 'blockedAddress',
    });
  });

  it.each([
    'ftp://example.com/',
    'file:///etc/passwd',
    'javascript:alert(1)',
    `http://good.test:9/`,
    'http://user:pass@good.test/',
  ])('refuses a redirect to %s', async location => {
    handler = (_request, response) => {
      response.writeHead(302, { Location: location });
      response.end();
    };

    expect(await safeFetch(url('/'), HTML, testDeps())).toMatchObject({
      ok: false,
      error: 'invalidUrl',
    });
  });

  it('refuses a redirect without a Location', async () => {
    handler = (_request, response) => {
      response.writeHead(302);
      response.end();
    };

    expect(await safeFetch(url('/'), HTML, testDeps())).toMatchObject({
      ok: false,
      error: 'badStatus',
      status: 302,
    });
  });

  it('gives up after the most redirects it allows', async () => {
    handler = (_request, response) => {
      response.writeHead(302, { Location: '/again' });
      response.end();
    };

    const result = await safeFetch(
      url('/'),
      { ...HTML, maxRedirects: 3 },
      testDeps()
    );

    expect(result).toMatchObject({ ok: false, error: 'tooManyRedirects' });
    // The first request plus three redirects.
    expect(requests).toHaveLength(4);
  });

  it('allows five redirects by default, and no more', async () => {
    let count = 0;
    handler = (request, response) => {
      count++;
      if (count <= 5) {
        response.writeHead(302, { Location: '/next' });
        return response.end();
      }
      return html()(request, response);
    };
    expect((await safeFetch(url('/'), HTML, testDeps())).ok).toBe(true);

    count = -1;
    requests.length = 0;
    expect(await safeFetch(url('/'), HTML, testDeps())).toMatchObject({
      error: 'tooManyRedirects',
    });
  });
});

describe('safeFetch: what the resolver says', () => {
  it('refuses a host if any of its addresses is not public', async () => {
    handler = html();
    const deps = testDeps({
      lookup: (_hostname, callback) =>
        callback(null, [
          { address: '127.0.0.1', family: 4 },
          { address: '169.254.169.254', family: 4 },
        ]),
      isBlocked: address => address === '169.254.169.254',
    });

    expect(await safeFetch(url('/'), HTML, deps)).toMatchObject({
      ok: false,
      error: 'blockedAddress',
    });
    expect(requests).toHaveLength(0);
  });

  it('refuses a host that has no address at all', async () => {
    const deps = testDeps({
      lookup: (_hostname, callback) => callback(null, []),
    });

    expect(await safeFetch(url('/'), HTML, deps)).toMatchObject({
      ok: false,
      error: 'blockedAddress',
    });
  });

  it.each(['ENOTFOUND', 'EAI_AGAIN'])('says dnsFailed for %s', async code => {
    const deps = testDeps({
      lookup: (_hostname, callback) =>
        callback(Object.assign(new Error('no'), { code }), []),
    });

    expect(await safeFetch(url('/'), HTML, deps)).toMatchObject({
      ok: false,
      error: 'dnsFailed',
    });
  });

  it('says networkError when nothing listens at the address', async () => {
    const closed = http.createServer();
    await new Promise<void>(resolve => closed.listen(0, '127.0.0.1', resolve));
    const closedPort = (closed.address() as AddressInfo).port;
    await new Promise<void>(resolve => closed.close(() => resolve()));

    const result = await safeFetch(
      `http://good.test:${closedPort}/`,
      HTML,
      testDeps({ allowedPorts: [closedPort] })
    );

    expect(result).toMatchObject({ ok: false, error: 'networkError' });
  });
});

describe('safeFetch: the answer', () => {
  it.each([403, 404, 429, 500, 503])('says badStatus for %i', async status => {
    handler = (_request, response) => {
      response.writeHead(status, { 'Content-Type': 'text/html' });
      response.end('nope');
    };

    expect(await safeFetch(url('/'), HTML, testDeps())).toEqual({
      ok: false,
      error: 'badStatus',
      status,
    });
  });

  it.each([
    ['application/json', '{}'],
    ['text/plain', 'hello'],
    ['application/pdf', '%PDF'],
    ['image/png', 'x'],
  ])(
    'refuses the content type %s when a page is expected',
    async (type, body) => {
      handler = (_request, response) => {
        response.writeHead(200, { 'Content-Type': type });
        response.end(body);
      };

      expect(await safeFetch(url('/'), HTML, testDeps())).toMatchObject({
        ok: false,
        error: 'badContentType',
      });
    }
  );

  it('refuses an answer without a content type', async () => {
    handler = (_request, response) => {
      response.writeHead(200);
      response.end('<p>x</p>');
    };

    expect(await safeFetch(url('/'), HTML, testDeps())).toMatchObject({
      ok: false,
      error: 'badContentType',
    });
  });

  it('accepts the content type of the whole kind that was asked for', async () => {
    handler = (_request, response) => {
      response.writeHead(200, { 'Content-Type': 'IMAGE/WebP' });
      response.end('x');
    };

    const result = await safeFetch(
      url('/'),
      { maxBytes: 100, contentTypes: ['image/'], accept: 'image/*' },
      testDeps()
    );

    expect(result).toMatchObject({ ok: true, contentType: 'image/webp' });
  });

  it('accepts XHTML as a page', async () => {
    handler = (_request, response) => {
      response.writeHead(200, { 'Content-Type': 'application/xhtml+xml' });
      response.end('<html/>');
    };

    expect((await safeFetch(url('/'), HTML, testDeps())).ok).toBe(true);
  });
});

describe('safeFetch: size', () => {
  it('refuses a body that says it is too large, without reading it', async () => {
    handler = (_request, response) => {
      response.writeHead(200, {
        'Content-Type': 'text/html',
        'Content-Length': '5000',
      });
      response.write('x'.repeat(100));
      // The rest is never sent: the answer must be refused from the header.
    };

    const result = await safeFetch(
      url('/'),
      { ...HTML, maxBytes: 1000 },
      testDeps()
    );

    expect(result).toMatchObject({ ok: false, error: 'tooLarge' });
  });

  it('stops a body that grows past the limit without announcing its size', async () => {
    handler = (_request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/html' });
      // Chunked: there is no Content-Length to check.
      for (let index = 0; index < 50; index++) response.write('x'.repeat(100));
      response.end();
    };

    const result = await safeFetch(
      url('/'),
      { ...HTML, maxBytes: 1000 },
      testDeps()
    );

    expect(result).toMatchObject({ ok: false, error: 'tooLarge' });
  });

  it('accepts a body of exactly the limit, and refuses one byte more', async () => {
    handler = html('x'.repeat(1000));
    expect(
      (await safeFetch(url('/'), { ...HTML, maxBytes: 1000 }, testDeps())).ok
    ).toBe(true);

    handler = html('x'.repeat(1001));
    expect(
      await safeFetch(url('/'), { ...HTML, maxBytes: 1000 }, testDeps())
    ).toMatchObject({ ok: false, error: 'tooLarge' });
  });
});

describe('safeFetch: compressed answers', () => {
  const compressed = (encoding: string, make: (input: Buffer) => Buffer) =>
    ((_request, response) => {
      response.writeHead(200, {
        'Content-Type': 'text/html',
        'Content-Encoding': encoding,
      });
      response.end(make(Buffer.from('<p>Zucchini soup</p>')));
    }) satisfies http.RequestListener;

  it.each([
    ['gzip', gzipSync],
    ['x-gzip', gzipSync],
    ['deflate', deflateSync],
    ['br', brotliCompressSync],
  ])('reads %s', async (encoding, make) => {
    handler = compressed(encoding, make);

    const result = await safeFetch(url('/'), HTML, testDeps());

    expect(result.ok && new TextDecoder().decode(result.body)).toBe(
      '<p>Zucchini soup</p>'
    );
  });

  it('asks for the encodings it can read', async () => {
    handler = html();

    await safeFetch(url('/'), HTML, testDeps());

    expect(requests[0].headers['accept-encoding']).toBe('gzip, deflate, br');
  });

  it('counts the size after decompression, so a compressed bomb is cut off', async () => {
    // 5 MB of zeros is only a few kilobytes compressed.
    const bomb = gzipSync(Buffer.alloc(5 * 1024 * 1024));
    expect(bomb.length).toBeLessThan(10_000);
    handler = (_request, response) => {
      response.writeHead(200, {
        'Content-Type': 'text/html',
        'Content-Encoding': 'gzip',
      });
      response.end(bomb);
    };

    const result = await safeFetch(
      url('/'),
      { ...HTML, maxBytes: 100_000 },
      testDeps()
    );

    expect(result).toMatchObject({ ok: false, error: 'tooLarge' });
  });

  it('applies the size limit to decoded bytes, not to the Content-Length of a compressed body', async () => {
    // 11 bytes once decoded, but 31 bytes on the wire (the gzip overhead).
    const compressed = gzipSync('hello world');
    expect(compressed.length).toBeGreaterThan(11);
    handler = (_request, response) => {
      response.writeHead(200, {
        'Content-Type': 'text/html',
        'Content-Encoding': 'gzip',
        'Content-Length': String(compressed.length),
      });
      response.end(compressed);
    };

    const result = await safeFetch(
      url('/'),
      { ...HTML, maxBytes: 11 },
      testDeps()
    );

    expect(result.ok).toBe(true);
    if (result.ok)
      expect(new TextDecoder().decode(result.body)).toBe('hello world');
  });

  it('still refuses a compressed body that is one byte over once decoded', async () => {
    const compressed = gzipSync('hello world!');
    handler = (_request, response) => {
      response.writeHead(200, {
        'Content-Type': 'text/html',
        'Content-Encoding': 'gzip',
        'Content-Length': String(compressed.length),
      });
      response.end(compressed);
    };

    expect(
      await safeFetch(url('/'), { ...HTML, maxBytes: 11 }, testDeps())
    ).toMatchObject({ ok: false, error: 'tooLarge' });
  });

  it('refuses an encoding it does not know', async () => {
    handler = (_request, response) => {
      response.writeHead(200, {
        'Content-Type': 'text/html',
        'Content-Encoding': 'compress',
      });
      response.end('x');
    };

    expect(await safeFetch(url('/'), HTML, testDeps())).toMatchObject({
      ok: false,
      error: 'networkError',
    });
  });

  it('says networkError for a body that is not valid gzip', async () => {
    handler = (_request, response) => {
      response.writeHead(200, {
        'Content-Type': 'text/html',
        'Content-Encoding': 'gzip',
      });
      response.end('this is not gzip');
    };

    expect(await safeFetch(url('/'), HTML, testDeps())).toMatchObject({
      ok: false,
      error: 'networkError',
    });
  });
});

describe('safeFetch: time and broken connections', () => {
  it('gives up on a server that never answers', async () => {
    handler = () => undefined;
    const started = Date.now();

    const result = await safeFetch(
      url('/'),
      { ...HTML, timeoutMs: 200 },
      testDeps()
    );

    expect(result).toMatchObject({ ok: false, error: 'timeout' });
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it('gives up on a server that stops in the middle of the body', async () => {
    handler = (_request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/html' });
      response.write('<p>start');
      // Never finished.
    };

    expect(
      await safeFetch(url('/'), { ...HTML, timeoutMs: 200 }, testDeps())
    ).toMatchObject({ ok: false, error: 'timeout' });
  });

  it('says networkError when the connection ends before the whole body', async () => {
    handler = (request, response) => {
      response.writeHead(200, {
        'Content-Type': 'text/html',
        'Content-Length': '100',
      });
      response.write('short');
      setTimeout(() => request.socket.destroy(), 20);
    };

    expect(await safeFetch(url('/'), HTML, testDeps())).toMatchObject({
      ok: false,
      error: 'networkError',
    });
  });

  it('keeps one deadline for all redirects together', async () => {
    handler = (_request, response) => {
      setTimeout(() => {
        response.writeHead(302, { Location: '/next' });
        response.end();
      }, 120);
    };

    const result = await safeFetch(
      url('/'),
      { ...HTML, timeoutMs: 300, maxRedirects: 50 },
      testDeps()
    );

    expect(result).toMatchObject({ ok: false, error: 'timeout' });
    // Far fewer than the 50 redirects that were allowed.
    expect(requests.length).toBeLessThan(6);
  });
});
