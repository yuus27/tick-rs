// Meet hoe snel tick. start en hoeveel hij verbruikt, met vaste meetdata (tests/perf-data.mjs).
//   npm run build && node tests/perf.mjs [--game rs3|osrs] [--runs 3] [--idle 30] [--json bestand] [--check]
// Desktop: 1440x900. Telefoon: 390x844, 9 Mbit/s, 4x tragere processor.
// Tijden schommelen per computer: vergelijk alleen metingen van dezelfde machine. --check kijkt daarom alleen naar groottes.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const GAME = arg('game', 'rs3'), RUNS = Number(arg('runs', 3)), IDLE = Number(arg('idle', 30)), PORT = 5391, BASE = `http://localhost:${PORT}`;
const LIMIT = { startKB: 180, apiMB: 4 }; // zie .github/workflows/check.yml
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tick-perf-'));
const srv = spawn(process.execPath, ['--import', './tests/mock.mjs', '--import', './tests/perf-data.mjs', 'server/index.js'], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, PORT: String(PORT), TICK_DATA_DIR: dir, TICK_FU_DIR: path.join(dir, 'fu') } });
const stop = () => { srv.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* Windows houdt het bestand nog even vast */ } };
for (let i = 0; i < 60; i++) { if (await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false)) break; await wait(500); }

const seed = () => fetch(`${BASE}/api/store/settings`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ game: GAME, osrsName: 'Speler', rs3Name: 'Speler', accounts: { osrs: [{ name: 'Speler' }], rs3: [{ name: 'Speler' }] }, seenVersion: '99.0.0', onboarded: true, welcomed: true, notify: false }) });

const DEVICES = {
  desktop: { ctx: { viewport: { width: 1440, height: 900 } } },
  telefoon: { ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, cpu: 4, net: { offline: false, latency: 60, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 } },
};

async function visit(ctx, dev, idle) {
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Performance.enable');
  if (dev.net) await cdp.send('Network.emulateNetworkConditions', dev.net);
  if (dev.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: dev.cpu });
  const urls = new Map(); let api = 0, n = 0, other = 0;
  cdp.on('Network.requestWillBeSent', (e) => { const u = new URL(e.request.url); urls.set(e.requestId, u.pathname); if (u.pathname.startsWith('/api/')) n++; });
  cdp.on('Network.loadingFinished', (e) => { if (urls.get(e.requestId)?.startsWith('/api/')) api += e.encodedDataLength; else other += e.encodedDataLength; });
  await page.addInitScript(() => {
    window.__p = { lcp: 0, el: '', cls: 0, busy: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__p.lcp = e.startTime; window.__p.el = e.element?.className || e.element?.tagName || ''; } }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__p.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__p.busy += Math.max(0, e.duration - 50); }).observe({ type: 'longtask', buffered: true });
  });
  await page.goto(`${BASE}/#/`);
  await wait(dev.cpu ? 25000 : 15000); // vaste tijd: ook wat tick. na de start nog ophaalt telt mee
  const p = await page.evaluate(() => window.__p);
  const out = { lcp: p.lcp / 1000, el: String(p.el).slice(0, 40), cls: p.cls, busy: p.busy / 1000, apiMB: api / 1e6, apiN: n, restMB: other / 1e6 };
  if (idle) {
    const task = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value;
    const a = await task(); await wait(IDLE * 1000); out.idle = (await task() - a) / IDLE * 100;
  }
  await page.close();
  return out;
}

const html = fs.readFileSync(path.join(ROOT, 'web/dist/index.html'), 'utf8');
const entry = fs.readFileSync(path.join(ROOT, 'web/dist', html.match(/src="\/(assets\/[^"]+\.js)"/)[1]));
const result = { game: GAME, start: { kb: entry.length / 1024, brKB: zlib.brotliCompressSync(entry).length / 1024 } };
try {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {});
  await seed();
  { const c = await browser.newContext(); const p = await c.newPage(); await p.goto(`${BASE}/#/`); await wait(12000); await c.close(); } // server warm
  for (const [name, dev] of Object.entries(DEVICES)) {
    const first = [], second = [];
    for (let i = 0; i < RUNS; i++) {
      await seed();
      const ctx = await browser.newContext(dev.ctx);
      first.push(await visit(ctx, dev, i === 0 && IDLE > 0)); second.push(await visit(ctx, dev, false));
      await ctx.close();
    }
    const mid = (l) => Object.fromEntries(Object.keys(l[0]).map((k) => [k, k === 'el' ? l[0].el : median(l.map((x) => x[k]))]));
    result[name] = { eerste: mid(first), tweede: mid(second) };
  }
  await browser.close();
} finally { stop(); }

const f = (x, d = 1) => (x == null ? '-' : x.toFixed(d).replace('.', ','));
console.log(`\nStartbestand: ${f(result.start.kb, 0)} KB, met brotli ${f(result.start.brKB, 0)} KB (${GAME})`);
for (const name of Object.keys(DEVICES)) for (const [w, r] of Object.entries(result[name])) console.log(`${name.padEnd(9)} ${w.padEnd(7)} zichtbaar ${f(r.lcp)} s | api ${f(r.apiMB, 2)} MB in ${r.apiN} | rest ${f(r.restMB, 2)} MB | geblokkeerd ${f(r.busy)} s | verspringen ${f(r.cls, 3)}${r.idle != null ? ` | stil ${f(r.idle)}%` : ''}`);
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(result, null, 2));
if (process.argv.includes('--check')) {
  const bad = [];
  if (result.start.brKB > LIMIT.startKB) bad.push(`startbestand ${f(result.start.brKB, 0)} KB, maximaal ${LIMIT.startKB} KB`);
  if (result.desktop.eerste.apiMB > LIMIT.apiMB) bad.push(`Overview laadt ${f(result.desktop.eerste.apiMB)} MB, maximaal ${LIMIT.apiMB} MB`);
  if (bad.length) { console.error('✗ ' + bad.join('\n✗ ')); process.exit(1); }
  console.log('✓ Binnen de grenzen');
}
