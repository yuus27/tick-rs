// Leest de bedragen van een screenshot van de wealth evaluator. Draait helemaal op je eigen pc: het plaatje gaat nergens heen.
// De herkenning (tesseract.js) laadt pas als je er een plakt. De bestanden staan in /ocr (scripts/copy-ocr.mjs).
import { readEvaluator } from './count.js';

let worker = null;
const start = () => (worker ||= (async () => {
  const { createWorker } = await import('tesseract.js');
  const base = `${window.location.origin}/ocr`;
  const w = await createWorker('eng', 1, { workerPath: `${base}/worker.min.js`, corePath: `${base}/tesseract-core-simd-lstm.wasm.js`, langPath: base, workerBlobURL: false, cacheMethod: 'none', gzip: true });
  await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
  return w;
})().catch((e) => { worker = null; throw e; }));
export const stopOcr = () => { worker?.then((w) => w.terminate()).catch(() => {}); worker = null; };

// Lichte letters op een donkere achtergrond → zwart op wit en groot genoeg. left: hoeveel van de breedte meedoet, top: vanaf welk deel van de hoogte.
function prepare(img, scale, left = 1, top = 0) {
  const W = Math.round(img.width * left), c = document.createElement('canvas'), Y = Math.round(img.height * top), H = img.height - Y, pad = 40;
  c.width = Math.round(W * scale) + pad * 2; c.height = Math.round(H * scale) + pad * 2;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, Y, W, H, pad, pad, c.width - pad * 2, c.height - pad * 2);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const v = Math.max(p[i], p[i + 1], p[i + 2]), g = v < 70 ? 255 : v > 190 ? 0 : 255 - ((v - 70) / 120) * 255; p[i] = p[i + 1] = p[i + 2] = g; }
  x.putImageData(d, 0, 0);
  return c;
}
// Probeert een paar groottes tot de som klopt met het totaal. Geeft anders de beste poging terug.
export async function readScreenshot(blob) {
  const img = await createImageBitmap(blob);
  if (img.width < 150 || img.height < 120) throw new Error('klein');
  const w = await start(), big = Math.min(4, 4200 / img.width);
  let best = null;
  // In het venster staan de bedragen links en de chatknoppen rechts: eerst alles, dan alleen het linker deel
  for (const [s, left] of [[Math.min(3, big), 0.745], [Math.min(3, big), 1], [Math.min(4, big), 0.745], [Math.min(2, big), 1], [Math.min(4, big), 1]]) {
    const { data } = await w.recognize(prepare(img, s, left));
    let r = readEvaluator(data.text);
    // De onderste regel wordt soms overgeslagen: lees die dan los
    if (r.total == null && r.found >= 8) { const last = await w.recognize(prepare(img, s, left, 0.84)); r = readEvaluator(`${data.text}\n${last.data.text}`); }
    if (!best || r.ok > best.ok || (r.ok === best.ok && r.found > best.found)) best = { ...r, text: data.text };
    if (r.ok && r.found >= 12) break;
  }
  return best;
}
