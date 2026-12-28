/**
 * Copies the barcode reader's WebAssembly into `public/`, so that the app
 * serves it itself instead of a third-party CDN. Run by `dev` and `build`.
 */
import { copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// `zxing-wasm` belongs to `barcode-detector`, so it is resolved from there.
const fromApp = createRequire(import.meta.url);
const fromReader = createRequire(fromApp.resolve('barcode-detector/ponyfill'));

copyFileSync(
  fromReader.resolve('zxing-wasm/reader/zxing_reader.wasm'),
  new URL('../public/zxing_reader.wasm', import.meta.url)
);
