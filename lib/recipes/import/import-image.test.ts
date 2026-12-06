// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ safeFetch: vi.fn(), storeImage: vi.fn() }));
vi.mock('@/lib/net/safe-fetch', () => ({ safeFetch: mocks.safeFetch }));
vi.mock('../recipe-photo', () => ({ storeImage: mocks.storeImage }));

const { IMPORT_IMAGE_TRANSFORMATION, MAX_IMPORT_IMAGE_BYTES, copyRecipeImage } =
  await import('./import-image');

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const fetched = (body: Uint8Array, contentType = 'image/jpeg') => ({
  ok: true,
  url: 'https://cdn.example.com/a.jpg',
  contentType,
  contentTypeHeader: contentType,
  body,
});
const STORED = { publicId: 'folder/abc', url: 'https://res.example/abc' };

describe('copyRecipeImage', () => {
  beforeEach(() => {
    mocks.safeFetch.mockReset();
    mocks.storeImage.mockReset();
    mocks.storeImage.mockResolvedValue({ ok: true, image: STORED });
  });

  it('downloads a picture safely, limits its size and stores it', async () => {
    mocks.safeFetch.mockResolvedValue(fetched(JPEG));

    expect(await copyRecipeImage('https://cdn.example.com/a.jpg')).toBe(STORED);

    expect(mocks.safeFetch).toHaveBeenCalledWith(
      'https://cdn.example.com/a.jpg',
      expect.objectContaining({
        maxBytes: MAX_IMPORT_IMAGE_BYTES,
        contentTypes: ['image/'],
      })
    );
    expect(MAX_IMPORT_IMAGE_BYTES).toBe(5 * 1024 * 1024);
    expect(mocks.storeImage).toHaveBeenCalledWith(
      JPEG,
      'image/jpeg',
      IMPORT_IMAGE_TRANSFORMATION
    );
    expect(IMPORT_IMAGE_TRANSFORMATION).toBe('c_limit,w_1600,h_1600');
  });

  it('goes by the first bytes, not by what the server says', async () => {
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    mocks.safeFetch.mockResolvedValue(fetched(png, 'image/jpeg'));

    await copyRecipeImage('https://cdn.example.com/a.jpg');

    expect(mocks.storeImage).toHaveBeenCalledWith(
      png,
      'image/png',
      IMPORT_IMAGE_TRANSFORMATION
    );
  });

  it.each([
    [
      'an SVG that says it is an image',
      new TextEncoder().encode('<svg onload="x()"/>'),
    ],
    ['a GIF', new TextEncoder().encode('GIF89a')],
    ['an empty body', new Uint8Array()],
  ])('refuses %s', async (_label, body) => {
    mocks.safeFetch.mockResolvedValue(fetched(body, 'image/svg+xml'));

    expect(await copyRecipeImage('https://cdn.example.com/a')).toBeNull();
    expect(mocks.storeImage).not.toHaveBeenCalled();
  });

  it('gives null when the download fails', async () => {
    mocks.safeFetch.mockResolvedValue({ ok: false, error: 'blockedAddress' });

    expect(await copyRecipeImage('http://10.0.0.1/a.jpg')).toBeNull();
    expect(mocks.storeImage).not.toHaveBeenCalled();
  });

  it('gives null when the upload fails', async () => {
    mocks.safeFetch.mockResolvedValue(fetched(JPEG));
    mocks.storeImage.mockResolvedValue({
      ok: false,
      error: 'imageUnavailable',
    });

    expect(await copyRecipeImage('https://cdn.example.com/a.jpg')).toBeNull();
  });
});
