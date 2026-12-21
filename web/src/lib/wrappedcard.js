// De deelbare Wrapped-afbeelding (1600 × 1000), getekend op een canvas. Zonder spelersnaam.
import { wikiFile } from './theme.js';
import { SKILL_PLACES, artUrl, figureUrl } from './places.js';
import { bigXp, wrappedText } from './wrapped.js';
import { short } from './format.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
// RS3: de plek van de skill waar je dat jaar de meeste XP in haalde
export function artFor(game, w) {
  if (game !== 'rs3') return { bg: wikiFile(game, 'Varrock.png'), fig: null, bar: '#ffce5c', shade: '14,10,5' };
  const skill = w.top[0]?.skill;
  const p = SKILL_PLACES[skill];
  return { bg: artUrl('rs3', 'vandaag', skill), fig: figureUrl('rs3', skill), bar: p?.accent || '#ffd98a', shade: rgb(p?.ground || '#0f150c') };
}

// Lukt een plaatje niet, dan maken we de kaart zonder. ?tick zorgt dat een eerder geladen versie zonder CORS niet in de weg zit.
const load = (src) => new Promise((res) => {
  const i = new Image();
  const t = setTimeout(() => res(null), 12000);
  i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer';
  i.onload = () => { clearTimeout(t); res(i); }; i.onerror = () => { clearTimeout(t); res(null); };
  i.src = src.startsWith('/') ? src : src + '?tick=1';
});

export async function drawWrapped(w, game) {
  const W = 1600, H = 1000, a = artFor(game, w), F = "'Space Grotesk', sans-serif";
  const [bg, fig] = await Promise.all([load(a.bg), a.fig ? load(a.fig) : null, document.fonts?.load(`700 40px ${F}`), document.fonts?.load(`500 40px ${F}`)]);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = `rgb(${a.shade})`; x.fillRect(0, 0, W, H);
  if (bg) { const s = Math.max(W / bg.width, H / bg.height); x.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s); }
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(${a.shade},.76)`); g.addColorStop(0.45, `rgba(${a.shade},.2)`); g.addColorStop(1, `rgba(${a.shade},.9)`);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (fig) {
    const h = Math.min(700, (560 * fig.height) / fig.width), fw = (fig.width / fig.height) * h, o = document.createElement('canvas'); o.width = fw; o.height = h;
    const y = o.getContext('2d'); y.drawImage(fig, 0, 0, fw, h);
    const m = y.createLinearGradient(0, h * 0.68, 0, h); m.addColorStop(0, '#000'); m.addColorStop(1, 'transparent');
    y.globalCompositeOperation = 'destination-in'; y.fillStyle = m; y.fillRect(0, 0, fw, h);
    x.drawImage(o, W - fw - 30, 44);
  }
  x.fillStyle = '#f2f7fd'; x.textBaseline = 'alphabetic';
  x.font = `500 26px ${F}`; x.fillText(`Jouw ${w.year} in Gielinor`, 70, 104);
  let size = 150; const big = bigXp(w.xp);
  do { x.font = `700 ${size}px ${F}`; size -= 4; } while (x.measureText(big).width > (fig ? 920 : W - 140) && size > 60);
  x.fillText(big, 64, 236);
  x.font = `500 33px ${F}`;
  let line = '', yy = 300;
  for (const word of wrappedText(w).split(' ')) { if (x.measureText(line + word).width > 760) { x.fillText(line, 70, yy); line = ''; yy += 44; } line += word + ' '; }
  x.fillText(line, 70, yy);
  const n = w.bars.length, gap = n > 14 ? 8 : 15, bw = (W - 140 - gap * (n - 1)) / n, base = 895, max = Math.max(...w.bars.map((b) => b.xp), 1);
  x.textAlign = 'center';
  w.bars.forEach((b, i) => {
    const bx = 70 + i * (bw + gap), h = Math.max(3, (b.xp / max) * 290), top = b.xp === max;
    x.globalAlpha = top ? 1 : 0.55; x.fillStyle = a.bar; x.fillRect(bx, base - h, bw, h); x.globalAlpha = 1;
    x.fillStyle = '#f2f7fd';
    if (b.xp && (n <= 14 || top)) { x.font = `700 ${top ? 28 : 20}px ${F}`; x.fillText(short(b.xp, 0), bx + bw / 2, base - h - 12); }
    x.font = `500 ${n > 14 ? 15 : 19}px ${F}`; x.fillText(b.label, bx + bw / 2, base + 30);
  });
  x.textAlign = 'right'; x.font = `700 26px ${F}`; x.fillText('tick.', W - 70, H - 28);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('leeg'))), 'image/png'));
}
