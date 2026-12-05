// @vitest-environment node
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CLOUDINARY_FOLDER,
  deleteImage,
  getCloudinaryConfig,
  signParams,
  uploadImage,
} from './cloudinary';

const config = { cloudName: 'demo', apiKey: 'key-1', apiSecret: 'secret-1' };
const bytes = new Uint8Array([1, 2, 3]);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const stubFetch = (response: Partial<Response> | Error) => {
  const fetchMock = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response as Response;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('getCloudinaryConfig', () => {
  const full = {
    CLOUDINARY_CLOUD_NAME: ' demo ',
    CLOUDINARY_API_KEY: 'key-1',
    CLOUDINARY_API_SECRET: 'secret-1',
  };

  it('reads the three values, trimmed', () => {
    expect(getCloudinaryConfig(full)).toEqual({
      cloudName: 'demo',
      apiKey: 'key-1',
      apiSecret: 'secret-1',
    });
  });

  it.each([
    'CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
  ])('is null when %s is missing or blank', name => {
    expect(getCloudinaryConfig({ ...full, [name]: undefined })).toBeNull();
    expect(getCloudinaryConfig({ ...full, [name]: '  ' })).toBeNull();
  });
});

describe('signParams', () => {
  it('hashes the sorted name=value pairs with the secret appended', () => {
    const expected = createHash('sha1')
      .update('folder=a&public_id=b&timestamp=123secret-1')
      .digest('hex');

    expect(
      signParams({ timestamp: '123', public_id: 'b', folder: 'a' }, 'secret-1')
    ).toBe(expected);
  });

  it("matches Cloudinary's documented example", () => {
    // From Cloudinary's "Generating authentication signatures" page.
    expect(signParams({ timestamp: '1315060510' }, 'abcd')).toBe(
      'a21ad0f63beb4de2e5575204b79ab90bffb02c10'
    );
  });

  it('changes when the secret or a value changes', () => {
    const base = signParams({ timestamp: '1' }, 'a');
    expect(signParams({ timestamp: '1' }, 'b')).not.toBe(base);
    expect(signParams({ timestamp: '2' }, 'a')).not.toBe(base);
  });
});

describe('uploadImage', () => {
  it('posts the signed file to the account and returns the public id', async () => {
    const fetchMock = stubFetch({
      ok: true,
      json: async () => ({ public_id: `${CLOUDINARY_FOLDER}/abc` }),
    });

    const result = await uploadImage(config, bytes, 'image/jpeg');

    expect(result).toEqual({ publicId: `${CLOUDINARY_FOLDER}/abc` });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
    expect(init.method).toBe('POST');
    const body = init.body as FormData;
    expect(body.get('api_key')).toBe('key-1');
    expect(body.get('folder')).toBe(CLOUDINARY_FOLDER);
    expect(body.get('file')).toBeInstanceOf(Blob);
    // The id is made here (a UUID), not taken from anything the user sent.
    expect(body.get('public_id')).toMatch(/^[0-9a-f-]{36}$/);
    const signed = {
      folder: body.get('folder') as string,
      public_id: body.get('public_id') as string,
      timestamp: body.get('timestamp') as string,
    };
    expect(body.get('signature')).toBe(signParams(signed, 'secret-1'));
    // The secret itself is never sent.
    expect([...body.values()].map(String)).not.toContain('secret-1');
  });

  it.each([
    ['an error status', { ok: false } as Partial<Response>],
    ['no public id', { ok: true, json: async () => ({}) }],
    ['an empty public id', { ok: true, json: async () => ({ public_id: '' }) }],
    ['a body that is not an object', { ok: true, json: async () => 'x' }],
  ])('throws a generic error for %s', async (_name, response) => {
    stubFetch(response);

    await expect(uploadImage(config, bytes, 'image/png')).rejects.toThrow(
      'Image upload failed'
    );
  });

  it('lets a network failure through for the caller to handle', async () => {
    stubFetch(new Error('network down'));

    await expect(uploadImage(config, bytes, 'image/png')).rejects.toThrow();
  });
});

describe('deleteImage', () => {
  it('posts the signed public id and reports success', async () => {
    const fetchMock = stubFetch({ ok: true });

    expect(await deleteImage(config, 'folder/abc')).toBe(true);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe('https://api.cloudinary.com/v1_1/demo/image/destroy');
    const body = init.body as URLSearchParams;
    expect(body.get('public_id')).toBe('folder/abc');
    expect(body.get('api_key')).toBe('key-1');
    expect(body.get('signature')).toBe(
      signParams(
        {
          public_id: 'folder/abc',
          timestamp: body.get('timestamp') as string,
        },
        'secret-1'
      )
    );
    expect(body.toString()).not.toContain('secret-1');
  });

  it('says false for an error status and for a network failure', async () => {
    stubFetch({ ok: false });
    expect(await deleteImage(config, 'x')).toBe(false);

    stubFetch(new Error('network down'));
    expect(await deleteImage(config, 'x')).toBe(false);
  });
});
