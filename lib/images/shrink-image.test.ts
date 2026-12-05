import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_EDGE, shrinkImage } from './shrink-image';

type Bitmap = { width: number; height: number; close: () => void };

const drawImage = vi.fn();
const fillRect = vi.fn();
let canvasSize = { width: 0, height: 0 };
let toBlobResult: Blob | null = null;

const stubBitmap = (width: number, height: number): Bitmap => {
  const bitmap = { width, height, close: vi.fn() };
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => bitmap)
  );
  return bitmap;
};

beforeEach(() => {
  toBlobResult = new Blob(['jpeg'], { type: 'image/jpeg' });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    function (this: HTMLCanvasElement) {
      canvasSize = { width: this.width, height: this.height };
      return {
        fillStyle: '',
        fillRect,
        drawImage,
      } as unknown as CanvasRenderingContext2D;
    } as never
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
    (callback: BlobCallback) => callback(toBlobResult)
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  drawImage.mockClear();
  fillRect.mockClear();
});

describe('shrinkImage', () => {
  it('scales a big photo down so its long side is the maximum', async () => {
    const bitmap = stubBitmap(4000, 3000);

    const result = await shrinkImage(new File(['x'], 'IMG_0001.heic'));

    expect(canvasSize).toEqual({ width: MAX_IMAGE_EDGE, height: 1200 });
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, MAX_IMAGE_EDGE, 1200);
    expect(bitmap.close).toHaveBeenCalled();
    // Always a JPEG with a neutral name, whatever the original was called.
    expect(result.type).toBe('image/jpeg');
    expect(result.name).toBe('photo.jpg');
  });

  it('turns the photo upright the way the camera held it', async () => {
    stubBitmap(100, 100);

    await shrinkImage(new File(['x'], 'a.jpg'));

    expect(createImageBitmap).toHaveBeenCalledWith(expect.any(File), {
      imageOrientation: 'from-image',
    });
  });

  it('does not enlarge a small photo', async () => {
    stubBitmap(800, 600);

    await shrinkImage(new File(['x'], 'a.jpg'));

    expect(canvasSize).toEqual({ width: 800, height: 600 });
  });

  it('paints white first, so transparency does not turn black', async () => {
    stubBitmap(10, 10);

    await shrinkImage(new File(['x'], 'a.png'));

    expect(fillRect).toHaveBeenCalledWith(0, 0, 10, 10);
    expect(fillRect.mock.invocationCallOrder[0]).toBeLessThan(
      drawImage.mock.invocationCallOrder[0]
    );
  });

  it('fails when the browser cannot read the file', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        throw new Error('unknown format');
      })
    );

    await expect(shrinkImage(new File(['x'], 'a.bin'))).rejects.toThrow();
  });

  it('fails and still frees the picture when it cannot be saved', async () => {
    const bitmap = stubBitmap(10, 10);
    toBlobResult = null;

    await expect(shrinkImage(new File(['x'], 'a.jpg'))).rejects.toThrow();
    expect(bitmap.close).toHaveBeenCalled();
  });

  it('fails when there is no canvas to draw on', async () => {
    const bitmap = stubBitmap(10, 10);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    await expect(shrinkImage(new File(['x'], 'a.jpg'))).rejects.toThrow();
    expect(bitmap.close).toHaveBeenCalled();
  });
});
