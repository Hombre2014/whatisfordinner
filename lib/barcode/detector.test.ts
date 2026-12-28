import { describe, expect, it, vi } from 'vitest';

const library = vi.hoisted(() => ({ prepare: vi.fn(), detect: vi.fn() }));
vi.mock('barcode-detector/ponyfill', () => ({
  prepareZXingModule: library.prepare,
  BarcodeDetector: class {
    detect = library.detect;
  },
}));

const { loadBarcodeReader } = await import('./detector');

describe('loadBarcodeReader', () => {
  it('serves the reader from the app and returns the code seen', async () => {
    const read = await loadBarcodeReader();
    const video = document.createElement('video');

    library.detect.mockResolvedValueOnce([{ rawValue: '96385074' }]);
    await expect(read(video)).resolves.toBe('96385074');
    library.detect.mockResolvedValueOnce([]);
    await expect(read(video)).resolves.toBeNull();

    const { locateFile } = library.prepare.mock.calls[0][0].overrides;
    expect(locateFile('zxing_reader.wasm', 'https://cdn.example/')).toBe(
      '/zxing_reader.wasm'
    );
    expect(locateFile('other.js', '/a/')).toBe('/a/other.js');
  });
});
