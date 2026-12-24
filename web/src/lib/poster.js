// De poster aan het eind van Wrapped, als PNG. Zelfde opmaak als op het scherm, in drie formaten.
import { bigXp } from './wrapped.js';
import { nl } from './format.js';

export const FORMATS = { staand: ['Staand', 1080, 1350], vierkant: ['Vierkant', 1080, 1080], liggend: ['Liggend', 1600, 1000] };
export const xpText = (n) => (n >= 1e6 ? bigXp(n).replace(' miljoen XP', 'M XP').replace(' miljard XP', 'B XP') : `${nl(n)} XP`);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
const load = (src) => new Promise((res) => { if (!src) { res(null); return; } const i = new Image(), t = setTimeout(() => res(null), 12000); i.onload = () => { clearTimeout(t); res(i); }; i.onerror = () => { clearTimeout(t); res(null); }; i.src = src; });

export async function drawPoster({ year, xp, type, facts, name = null, head = null }, scene, format) {
  const [, W, h0] = FORMATS[format] || FORMATS.staand, H = h0, wide = W > H, M = 70;
  const HEAD = "'Grenze', Georgia, serif", TEXT = "'Alegreya Sans', system-ui, sans-serif", G = rgb(scene.ground);
  const [bg, fig] = await Promise.all([load(scene.img), load(scene.fig), document.fonts?.load(`700 60px ${HEAD}`), document.fonts?.load(`500 30px ${TEXT}`)]);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = scene.ground; x.fillRect(0, 0, W, H);
  if (bg) { const s = Math.max(W / bg.width, H / bg.height); x.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s); }
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(${G},.55)`); g.addColorStop(0.34, `rgba(${G},.05)`); g.addColorStop(0.88, `rgba(${G},.97)`); g.addColorStop(1, `rgba(${G},1)`);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (fig) {
    const s = Math.min((H * (wide ? 0.86 : 0.64)) / fig.height, (W * (wide ? 0.42 : 0.66)) / fig.width);
    x.save(); x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 50; x.shadowOffsetY = 26;
    x.drawImage(fig, W - fig.width * s - 20, wide ? H * 0.07 : H * 0.09, fig.width * s, fig.height * s); x.restore();
    if (!wide) { const f = x.createLinearGradient(0, H * 0.42, 0, H * 0.8); f.addColorStop(0, `rgba(${G},0)`); f.addColorStop(1, `rgba(${G},.94)`); x.fillStyle = f; x.fillRect(0, H * 0.42, W, H * 0.58); }
  }
  const fit = (t, max, size, font) => { let z = size; do { x.font = `700 ${z}px ${font}`; z -= 4; } while (x.measureText(t).width > max && z > 30); };
  x.textBaseline = 'alphabetic'; x.fillStyle = '#f7f5f0';
  x.font = `700 58px ${HEAD}`; x.fillText(head || (name ? `${name} in ${year}` : `Mijn ${year} in Gielinor`), M, M + 48);
  const max = wide && fig ? W * 0.56 : W - 2 * M;
  fit(xpText(xp), max, 190, HEAD); x.fillText(xpText(xp), M - 4, H - 286);
  x.fillStyle = scene.accent; fit(type, max, 72, HEAD); x.fillText(type, M, H - 200);
  let at = M; const step = Math.min(230, (max) / Math.max(1, facts.length));
  for (const [v, l] of facts) { x.fillStyle = '#f7f5f0'; x.font = `700 62px ${HEAD}`; x.fillText(nl(v), at, H - 106); x.font = `500 32px ${TEXT}`; x.fillText(l, at, H - 64); at += step; }
  x.textAlign = 'right'; x.font = `700 44px ${HEAD}`; x.fillText('tick.', W - M, H - 64);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('leeg'))), 'image/png'));
}
