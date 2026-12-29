/**
 * The barcode reader of the browser side. Loaded only when the camera is
 * opened, and the same in every browser (many have no reader of their own).
 */

/** Reads the barcode in the current frame of a video, if there is one. */
export type ReadBarcode = (video: HTMLVideoElement) => Promise<string | null>;

export const loadBarcodeReader = async (): Promise<ReadBarcode> => {
  const { BarcodeDetector, prepareZXingModule } =
    await import('barcode-detector/ponyfill');
  // Loaded now, so that a failure is reported. Left to the detector, it would
  // be swallowed and every frame would read as empty.
  await prepareZXingModule({
    fireImmediately: true,
    overrides: {
      // Served by the app (see `scripts/copy-zxing-wasm.mjs`), not by a CDN.
      locateFile: (path: string, prefix: string) =>
        path.endsWith('.wasm') ? '/zxing_reader.wasm' : prefix + path,
    },
  });
  const detector = new BarcodeDetector({
    formats: ['ean_13', 'ean_8', 'upc_a'],
  });
  return async video => (await detector.detect(video))[0]?.rawValue ?? null;
};
