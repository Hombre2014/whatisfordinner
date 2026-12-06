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

type Outcome = Partial<Response> | Error;

/** A fetch that answers with each outcome in turn (the last one repeats). */
const stubFetch = (...outcomes: Outcome[]) => {
  let call = 0;
  const fetchMock = vi.fn(async () => {
    const outcome = outcomes[Math.min(call++, outcomes.length - 1)];
    if (outcome instanceof Error) throw outcome;
    return outcome as Response;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

/** A real response, so the body is read the way it is in production. */
const jsonResponse = (value: unknown, init?: ResponseInit) =>
  new Response(JSON.stringify(value), init);

type FetchCall = [string, RequestInit];
const callsOf = (fetchMock: ReturnType<typeof stubFetch>) =>
  fetchMock.mock.calls as unknown as FetchCall[];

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
    const fetchMock = stubFetch(
      jsonResponse({ public_id: `${CLOUDINARY_FOLDER}/abc` })
    );

    const result = await uploadImage(config, bytes, 'image/jpeg');

    expect(result).toEqual({ publicId: `${CLOUDINARY_FOLDER}/abc` });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = callsOf(fetchMock)[0];
    expect(url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
    expect(init.method).toBe('POST');
    // The API does not redirect, so a redirect is refused.
    expect(init.redirect).toBe('error');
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

  it('signs the incoming transformation when one is given', async () => {
    const fetchMock = stubFetch(
      jsonResponse({ public_id: `${CLOUDINARY_FOLDER}/abc` })
    );

    await uploadImage(config, bytes, 'image/jpeg', 'c_limit,w_1600,h_1600');

    const body = callsOf(fetchMock)[0][1].body as FormData;
    expect(body.get('transformation')).toBe('c_limit,w_1600,h_1600');
    const signed = {
      folder: body.get('folder') as string,
      public_id: body.get('public_id') as string,
      timestamp: body.get('timestamp') as string,
      transformation: 'c_limit,w_1600,h_1600',
    };
    expect(body.get('signature')).toBe(signParams(signed, 'secret-1'));
  });

  it('sends no transformation by default', async () => {
    const fetchMock = stubFetch(
      jsonResponse({ public_id: `${CLOUDINARY_FOLDER}/abc` })
    );

    await uploadImage(config, bytes, 'image/jpeg');

    expect(
      (callsOf(fetchMock)[0][1].body as FormData).has('transformation')
    ).toBe(false);
  });

  it('throws a generic error for an error status, and deletes nothing', async () => {
    const fetchMock = stubFetch({ ok: false } as Partial<Response>);

    await expect(uploadImage(config, bytes, 'image/png')).rejects.toThrow(
      'Image upload failed'
    );

    // An error answer means nothing was stored: no clean-up call.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  describe('when the outcome is uncertain', () => {
    /** The id the upload asked for, and the id the clean-up deleted. */
    const requestedAndDeleted = (fetchMock: ReturnType<typeof stubFetch>) => {
      const [upload, destroy] = callsOf(fetchMock);
      const requested = (upload[1].body as FormData).get('public_id');
      return {
        requested: `${CLOUDINARY_FOLDER}/${requested}`,
        destroyUrl: destroy[0],
        deleted: (destroy[1].body as URLSearchParams).get('public_id'),
      };
    };

    it.each([
      ['no public id', jsonResponse({})],
      ['an empty public id', jsonResponse({ public_id: '' })],
      ['a body that is not an object', jsonResponse('x')],
      ['a body that is not JSON', new Response('<html>oops</html>')],
      ['a body that cannot be read', new Response(null, { status: 200 })],
    ])('deletes the requested photo for %s', async (_name, response) => {
      const fetchMock = stubFetch(response, { ok: true } as Partial<Response>);

      await expect(uploadImage(config, bytes, 'image/png')).rejects.toThrow(
        'Image upload failed'
      );

      // Cloudinary may have stored the photo: the id that was asked for is
      // deleted, so it does not stay behind without a recipe.
      const { requested, deleted, destroyUrl } = requestedAndDeleted(fetchMock);
      expect(destroyUrl).toBe(
        'https://api.cloudinary.com/v1_1/demo/image/destroy'
      );
      expect(deleted).toBe(requested);
    });

    it.each([
      ['a network failure', new Error('network down')],
      ['a timeout', new DOMException('timed out', 'TimeoutError')],
    ])('deletes the requested photo after %s', async (_name, failure) => {
      const fetchMock = stubFetch(
        failure as Error,
        {
          ok: true,
        } as Partial<Response>
      );

      await expect(uploadImage(config, bytes, 'image/png')).rejects.toThrow(
        'Image upload failed'
      );

      const { requested, deleted } = requestedAndDeleted(fetchMock);
      expect(deleted).toBe(requested);
    });

    it('still throws the generic error when the clean-up fails too', async () => {
      const fetchMock = stubFetch(new Error('network down'));

      await expect(uploadImage(config, bytes, 'image/png')).rejects.toThrow(
        'Image upload failed'
      );

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('the size of the answer', () => {
    it('refuses an answer that says it is too large, without reading it', async () => {
      const fetchMock = stubFetch(
        jsonResponse(
          { public_id: `${CLOUDINARY_FOLDER}/abc` },
          { headers: { 'content-length': String(10 * 1024 * 1024) } }
        ),
        { ok: true } as Partial<Response>
      );

      await expect(uploadImage(config, bytes, 'image/png')).rejects.toThrow(
        'Image upload failed'
      );

      // It was treated as unreadable, so the photo is cleaned up.
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('stops reading an answer that grows past the limit', async () => {
      let sent = 0;
      let canceled = false;
      const endless = new ReadableStream<Uint8Array>({
        pull(controller) {
          sent += 16 * 1024;
          controller.enqueue(new Uint8Array(16 * 1024));
        },
        cancel() {
          canceled = true;
        },
      });
      const fetchMock = stubFetch(new Response(endless), {
        ok: true,
      } as Partial<Response>);

      await expect(uploadImage(config, bytes, 'image/png')).rejects.toThrow(
        'Image upload failed'
      );

      expect(canceled).toBe(true);
      // About the limit (64 KB) plus what was already in flight, never all of it.
      expect(sent).toBeLessThan(512 * 1024);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('reads an answer made of several chunks', async () => {
      const text = JSON.stringify({ public_id: `${CLOUDINARY_FOLDER}/abc` });
      const encoded = new TextEncoder().encode(text);
      const chunked = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoded.slice(0, 10));
          controller.enqueue(encoded.slice(10));
          controller.close();
        },
      });
      stubFetch(new Response(chunked));

      expect(await uploadImage(config, bytes, 'image/png')).toEqual({
        publicId: `${CLOUDINARY_FOLDER}/abc`,
      });
    });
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
