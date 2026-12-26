// Verkleint een PNG van de wiki naar WebP, in een eigen thread zodat de server ondertussen gewoon antwoordt.
// Alles is WebAssembly: geen aparte versie per besturingssysteem nodig.
import { parentPort } from 'node:worker_threads';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';

globalThis.ImageData ??= class ImageData { constructor(data, width, height) { this.data = data; this.width = width; this.height = height; } };
const need = createRequire(import.meta.url);
const wasm = async (file) => WebAssembly.compile(await fs.readFile(need.resolve(file)));

const ready = (async () => {
  const [png, scale, webp] = await Promise.all([import('@jsquash/png/decode.js'), import('@jsquash/resize'), import('@jsquash/webp/encode.js')]);
  await png.init(await wasm('@jsquash/png/codec/pkg/squoosh_png_bg.wasm'));
  await scale.initResize(await wasm('@jsquash/resize/lib/resize/pkg/squoosh_resize_bg.wasm'));
  const { simd } = await import('wasm-feature-detect');
  await webp.init(await wasm(`@jsquash/webp/codec/enc/webp_enc${(await simd()) ? '_simd' : ''}.wasm`));
  return { decode: png.decode, resize: scale.default, encode: webp.default };
})();
ready.catch(() => {}); // de fout komt bij het eerste plaatje terug

async function convert(buf, widths) {
  const { decode, resize, encode } = await ready;
  let img = await decode(buf);
  const out = {}, full = img.width;
  // Van groot naar klein: elke stap gaat uit van de vorige, dat scheelt veel rekenwerk
  for (const w of [...widths].sort((a, b) => b - a)) {
    if (img.width > w) img = await resize(img, { width: w, height: Math.max(1, Math.round(img.height * w / img.width)), method: 'catrom', linearRGB: false });
    out[w] = new Uint8Array(await encode(img, { quality: 80, method: 3 }));
  }
  return { out, full };
}

parentPort.on('message', async ({ id, buf, widths }) => {
  try { parentPort.postMessage({ id, ...(await convert(buf, widths)) }); } catch (e) { parentPort.postMessage({ id, error: String(e?.message || e) }); }
});
