import { createHash, randomUUID } from 'node:crypto';

/**
 * The Cloudinary account the app uploads to. Server only: the secret must
 * never reach the browser. This file has no `@/` imports so it can also be run
 * on its own for a one-off check against the real account.
 */
export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/** Where recipe photos live in the account. */
export const CLOUDINARY_FOLDER = 'whatisfordinner/recipes';

/** Give up on a Cloudinary call after this long. */
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * The most bytes read from a Cloudinary answer. A real upload answer is about
 * a kilobyte; anything larger is not from Cloudinary's API and is refused
 * instead of being held in memory.
 */
const MAX_RESPONSE_BYTES = 64 * 1024;

/**
 * Reads a response body as JSON, refusing one that is larger than
 * `MAX_RESPONSE_BYTES`. `response.json()` has no limit, so the body is read in
 * chunks and the read stops as soon as the limit is passed.
 */
const readLimitedJson = async (response: Response): Promise<unknown> => {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) {
    await response.body?.cancel();
    throw new Error('Response too large');
  }
  if (!response.body) throw new Error('No response body');

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error('Response too large');
    }
    chunks.push(value);
  }
  const text = new TextDecoder().decode(
    chunks.length === 1 ? chunks[0] : Buffer.concat(chunks)
  );
  return JSON.parse(text);
};

/**
 * The account from the environment, or `null` when any of the three values is
 * missing (photos are then switched off; the rest of the app works).
 */
export const getCloudinaryConfig = (
  env: Record<string, string | undefined> = process.env
): CloudinaryConfig | null => {
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim();
  return cloudName && apiKey && apiSecret
    ? { cloudName, apiKey, apiSecret }
    : null;
};

/**
 * The signature of an Upload API call: every parameter except the ones that
 * are not signed, as `name=value` sorted by name and joined with `&`, then the
 * API secret appended, hashed with SHA-1 (Cloudinary's default).
 */
export const signParams = (
  params: Record<string, string>,
  apiSecret: string
): string => {
  const toSign = Object.entries(params)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, value]) => `${name}=${value}`)
    .join('&');
  return createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex');
};

const seconds = () => String(Math.floor(Date.now() / 1000));

/** What a successful upload gives back. */
export interface UploadedImage {
  publicId: string;
}

/**
 * Uploads one image to the recipes folder under a random public id made here,
 * so nothing a user typed ends up in the id. Returns the new id. Throws a
 * generic error on any failure (the details can hold the account's keys).
 *
 * The id is chosen before the request, so it is known even when the answer is
 * lost. When the outcome is uncertain (a timeout, a dropped connection, or an
 * answer that cannot be read), the image may still have been stored without
 * any recipe pointing at it; a best-effort delete of that id then removes it
 * before the error is thrown. Deleting an id that does not exist is harmless.
 */
export const uploadImage = async (
  config: CloudinaryConfig,
  bytes: Uint8Array<ArrayBuffer>,
  contentType: string,
  incomingTransformation?: string
): Promise<UploadedImage> => {
  const publicId = randomUUID();
  const requestedId = `${CLOUDINARY_FOLDER}/${publicId}`;
  const params: Record<string, string> = {
    folder: CLOUDINARY_FOLDER,
    public_id: publicId,
    timestamp: seconds(),
    // Applied before the image is stored (for example a size limit), so a
    // huge original is never kept. Part of the signature.
    ...(incomingTransformation && { transformation: incomingTransformation }),
  };

  const body = new FormData();
  body.set('file', new Blob([bytes], { type: contentType }), 'photo');
  for (const [name, value] of Object.entries(params)) body.set(name, value);
  body.set('api_key', config.apiKey);
  body.set('signature', signParams(params, config.apiSecret));

  /** The photo may be stored although the caller got no answer. */
  const failUncertain = async (): Promise<never> => {
    await deleteImage(config, requestedId);
    throw new Error('Image upload failed');
  };

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
      {
        method: 'POST',
        body,
        // The API does not redirect; one that does is not Cloudinary.
        redirect: 'error',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );
  } catch {
    return failUncertain();
  }
  // An error answer means nothing was stored.
  if (!response.ok) throw new Error('Image upload failed');

  let result: unknown;
  try {
    result = await readLimitedJson(response);
  } catch {
    return failUncertain();
  }
  const returned =
    typeof result === 'object' && result !== null && 'public_id' in result
      ? result.public_id
      : null;
  if (typeof returned !== 'string' || returned === '') return failUncertain();
  return { publicId: returned };
};

/**
 * Deletes one image. Returns whether Cloudinary accepted the call; it never
 * throws, because a photo that could not be deleted is only an unused file.
 */
export const deleteImage = async (
  config: CloudinaryConfig,
  publicId: string
): Promise<boolean> => {
  const params = { public_id: publicId, timestamp: seconds() };
  const body = new URLSearchParams({
    ...params,
    api_key: config.apiKey,
    signature: signParams(params, config.apiSecret),
  });
  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${config.cloudName}/image/destroy`,
      {
        method: 'POST',
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );
    return response.ok;
  } catch {
    return false;
  }
};
