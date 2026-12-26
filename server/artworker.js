// Verkleint een PNG van de wiki naar WebP, in een eigen thread zodat de server ondertussen gewoon antwoordt.
// Alles is WebAssembly: geen aparte versie per besturingssysteem nodig.
import { parentPort } from 'node:worker_threads';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import omggif from 'omggif';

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

// Een opname (GIF van 1 tot 9 MB) wordt één vel van 5 bij 3 beeldjes, samen zo'n 100 KB
const CW = 380, CH = 250, COLS = 5, ROWS = 3;
async function sheet(buf) {
  const { resize, encode } = await ready;
  const g = new omggif.GifReader(buf), W = g.width, H = g.height, n = g.numFrames();
  if (!n || W * H > 4e6 || n > 1200) throw new Error('niet te verkleinen');
  const at = []; let total = 0;
  for (let i = 0; i < n; i++) { at.push(total); total += Math.max(2, g.frameInfo(i).delay); }
  const want = Array.from({ length: COLS * ROWS }, (_, i) => { const t = total * i / (COLS * ROWS); let j = n - 1; while (j > 0 && at[j] > t) j--; return j; });
  // Het deel dat het vakje vult, uit het midden
  const s = Math.max(CW / W, CH / H), w = Math.min(W, Math.round(CW / s)), h = Math.min(H, Math.round(CH / s)), x0 = (W - w) >> 1, y0 = (H - h) >> 1;
  const px = new Uint8Array(W * H * 4), out = new Uint8ClampedArray(CW * COLS * CH * ROWS * 4);
  for (let i = 0, k = 0; i < n && k < want.length; i++) {
    const f = g.frameInfo(i), back = f.disposal === 3 ? px.slice() : null;
    g.decodeAndBlitFrameRGBA(i, px);
    if (want[k] === i) {
      const cut = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) cut.set(px.subarray(((y + y0) * W + x0) * 4, ((y + y0) * W + x0 + w) * 4), y * w * 4);
      const img = await resize(new ImageData(cut, w, h), { width: CW, height: CH, method: 'catrom', linearRGB: false });
      for (; want[k] === i; k++) for (let y = 0; y < CH; y++) out.set(img.data.subarray(y * CW * 4, (y + 1) * CW * 4), ((Math.floor(k / COLS) * CH + y) * CW * COLS + (k % COLS) * CW) * 4);
    }
    if (f.disposal === 2) for (let y = f.y; y < f.y + f.height; y++) px.fill(0, (y * W + f.x) * 4, (y * W + f.x + f.width) * 4);
    if (back) px.set(back);
  }
  return { out: { clip: new Uint8Array(await encode(new ImageData(out, CW * COLS, CH * ROWS), { quality: 62, method: 3 })) } };
}

parentPort.on('message', async ({ id, buf, widths, clip }) => {
  try { parentPort.postMessage({ id, ...(await (clip ? sheet(buf) : convert(buf, widths))) }); } catch (e) { parentPort.postMessage({ id, error: String(e?.message || e) }); }
});
