/**
 * Copies the barcode decoder (zxing-wasm, used by the barcode-detector polyfill on browsers
 * without a native BarcodeDetector) into public/, so it is served from our own origin instead
 * of a CDN. Runs after install.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

/** The root of the package an entry file belongs to (its exports don't expose package.json). */
function packageRoot(file, name) {
  let dir = dirname(file);
  while (!(existsSync(join(dir, "package.json")) && JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).name === name)) {
    if (dirname(dir) === dir) throw new Error(`${name} not found`);
    dir = dirname(dir);
  }
  return dir;
}

const detectorEntry = createRequire(import.meta.url).resolve("barcode-detector");
const zxing = packageRoot(createRequire(detectorEntry).resolve("zxing-wasm/reader"), "zxing-wasm");

const out = join(import.meta.dirname, "..", "public", "zxing");
mkdirSync(out, { recursive: true });
for (const file of readdirSync(out)) rmSync(join(out, file));
copyFileSync(join(zxing, "dist", "reader", "zxing_reader.wasm"), join(out, "zxing_reader.wasm"));
console.log("zxing_reader.wasm copied to public/zxing");
