// Tekent de beelden van de installer (build/installer/*.png). Alleen nodig als het ontwerp verandert: node scripts/installer/art.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), out = path.join(root, 'build/installer');
const url = (p) => pathToFileURL(path.join(root, p)).href, f = (n, w) => url(`node_modules/@fontsource/${n}/files/${n}-latin-${w}-normal.woff2`);
const html = fs.readFileSync(path.join(here, 'art.html'), 'utf8').replace('FONT_H', f('grenze', 700)).replace('FONT_R', f('alegreya-sans', 400)).replace('FONT_B', f('alegreya-sans', 800)).replace('LOGO', url('build/logo.svg'));
const tmp = path.join(here, '.art.html'); fs.writeFileSync(tmp, html); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH }), p = await b.newPage({ viewport: { width: 760, height: 480 }, deviceScaleFactor: 2 });
const open = async (q) => { await p.goto(`${pathToFileURL(tmp).href}?${new URLSearchParams(q)}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); };
for (const l of ['nl', 'en']) {
  for (const s of ['start', 'bezig', 'klaar']) { await open({ l, s }); await p.screenshot({ path: path.join(out, `${s}-${l}.png`) }); }
  for (const k of ['go', 'open', 'map']) { await open({ l, b: k }); await p.locator('#b').screenshot({ path: path.join(out, `knop-${k}-${l}.png`) }); }
}
// Zijbeeld voor het verwijderscherm (164 x 314, het vaste formaat van NSIS); wordt een bmp
await open({ l: 'nl', s: 'start' }); await p.evaluate(() => { document.querySelector('.in').style.display = 'none'; });
await p.screenshot({ path: path.join(out, 'zij.png'), clip: { x: 520, y: 0, width: 240, height: 459.5 } });
await b.close(); fs.unlinkSync(tmp);
