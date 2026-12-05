// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  IMAGE_ACCEPT,
  MAX_IMAGE_BYTES,
  checkImageFile,
  detectImageType,
} from './image-file';

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0x10];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];
const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50];

const file = (bytes: number[], name = 'x.bin', type = 'application/x') =>
  new File([new Uint8Array(bytes)], name, { type });

describe('detectImageType', () => {
  it.each([
    ['a JPEG', JPEG, 'image/jpeg'],
    ['a PNG', PNG, 'image/png'],
    ['a WebP', WEBP, 'image/webp'],
  ])('recognizes %s by its first bytes', (_name, bytes, type) => {
    expect(detectImageType(Uint8Array.from(bytes))).toBe(type);
  });

  it.each([
    ['text', [...new TextEncoder().encode('hello world!')]],
    [
      'an SVG',
      [
        ...new TextEncoder().encode(
          '<svg xmlns="http://www.w3.org/2000/svg"/>'
        ),
      ],
    ],
    ['a GIF', [...new TextEncoder().encode('GIF89a......')]],
    [
      'a RIFF file that is not WebP',
      [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45],
    ],
    ['an empty file', []],
    ['a short file', [0xff, 0xd8]],
  ])('refuses %s', (_name, bytes) => {
    expect(detectImageType(Uint8Array.from(bytes))).toBeNull();
  });

  it('lists the accepted types for the file input', () => {
    expect(IMAGE_ACCEPT).toBe('image/jpeg,image/png,image/webp');
  });
});

describe('checkImageFile', () => {
  it('accepts a picture and returns its bytes and real type', async () => {
    const result = await checkImageFile(file(PNG));

    expect(result).toMatchObject({ ok: true, type: 'image/png' });
    expect(result.ok && [...result.bytes]).toEqual(PNG);
  });

  it('does not trust the name or the type the browser reports', async () => {
    // Called "photo.jpg" and claimed to be a JPEG, but it is text.
    const liar = new File(['<script>alert(1)</script>'], 'photo.jpg', {
      type: 'image/jpeg',
    });
    expect(await checkImageFile(liar)).toEqual({
      ok: false,
      error: 'imageInvalid',
    });

    // The other way round: a real JPEG with a wrong name and type.
    expect(
      await checkImageFile(file(JPEG, 'notes.txt', 'text/plain'))
    ).toMatchObject({
      ok: true,
      type: 'image/jpeg',
    });
  });

  it('refuses a file over the limit without reading it', async () => {
    const big = new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'big.jpg');

    expect(await checkImageFile(big)).toEqual({
      ok: false,
      error: 'imageTooLarge',
    });
  });

  it('accepts a file exactly at the limit', async () => {
    const bytes = new Uint8Array(MAX_IMAGE_BYTES);
    bytes.set(JPEG);

    expect(await checkImageFile(new File([bytes], 'edge.jpg'))).toMatchObject({
      ok: true,
    });
  });
});
