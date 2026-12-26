import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import express from 'express';
import { shrinkAnswers, readyMade } from '../server/compress.js';
import { setupArt, makeShrinker, WIDTHS } from '../server/art.js';
import { pic, swapImg } from '../web/src/lib/pic.js';

const serve = async (t, app) => { const s = app.listen(0, '127.0.0.1'); await new Promise((r) => s.once('listening', r)); t.after(() => { s.closeAllConnections(); s.close(); }); return s.address().port; };
const get = (port, url, headers = {}) => new Promise((ok, no) => http.get({ port, path: url, headers, host: '127.0.0.1' }, (r) => { const l = []; r.on('data', (d) => l.push(d)); r.on('end', () => ok({ status: r.statusCode, headers: r.headers, body: Buffer.concat(l) })); }).on('error', no));
class UpstreamError extends Error { constructor(s, m) { super(m); this.status = s; } }
const wrap = (fn) => (q, r) => fn(q, r).catch((e) => r.status(e.status || 500).json({ error: e.message }));

test('antwoorden gaan verkleind over de lijn, en ongewijzigde data kost niets', async (t) => {
  const app = express(); app.use(shrinkAnswers());
  const data = { list: Array.from({ length: 500 }, (_, i) => ({ id: i, name: `item ${i}` })) };
  app.get('/api/x', (q, r) => r.set('Cache-Control', 'private, no-cache').json(data));
  const port = await serve(t, app);
  const br = await get(port, '/api/x', { 'accept-encoding': 'gzip, br' });
  assert.equal(br.headers['content-encoding'], 'br');
  assert.deepEqual(JSON.parse(zlib.brotliDecompressSync(br.body)), data);
  const gz = await get(port, '/api/x', { 'accept-encoding': 'gzip' });
  assert.deepEqual(JSON.parse(zlib.gunzipSync(gz.body)), data);
  assert.deepEqual(JSON.parse((await get(port, '/api/x')).body), data);
  const same = await get(port, '/api/x', { 'accept-encoding': 'gzip, br', 'if-none-match': br.headers.etag });
  assert.equal(same.status, 304); assert.equal(same.body.length, 0);
});

test('live-streams komen direct door, zonder verkleinen', async (t) => {
  const app = express(); app.use(shrinkAnswers());
  for (const p of ['/api/events', '/api/mcp']) app.get(p, (q, r) => { r.set('Content-Type', 'text/event-stream'); r.flushHeaders(); r.write('data: hoi\n\n'); });
  const port = await serve(t, app);
  for (const p of ['/api/events', '/api/mcp']) {
    const first = await new Promise((ok, no) => { const q = http.get({ port, path: p, host: '127.0.0.1', headers: { 'accept-encoding': 'gzip, br' } }, (r) => { assert.equal(r.headers['content-encoding'], undefined); r.once('data', (d) => { q.destroy(); ok(String(d)); }); }); q.on('error', () => {}); setTimeout(() => no(new Error('stream blijft hangen')), 2000).unref(); });
    assert.equal(first, 'data: hoi\n\n');
  }
});

test('bestanden van de app: kant-en-klare .br of .gz, met het juiste type', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dist-')), src = Buffer.from('const a = 1;'.repeat(200));
  await fs.writeFile(path.join(dir, 'a.js'), src); await fs.writeFile(path.join(dir, 'a.js.br'), zlib.brotliCompressSync(src)); await fs.writeFile(path.join(dir, 'a.js.gz'), zlib.gzipSync(src));
  const app = express(); app.use(shrinkAnswers()); app.use('/assets', readyMade(dir), express.static(dir, { index: false, maxAge: '365d', immutable: true }));
  const port = await serve(t, app);
  for (const [accept, enc, open] of [['gzip, br', 'br', zlib.brotliDecompressSync], ['gzip', 'gzip', zlib.gunzipSync], ['gzip, br;q=0', 'gzip', zlib.gunzipSync], ['', undefined, (b) => b]]) {
    const r = await get(port, '/assets/a.js', { 'accept-encoding': accept });
    assert.equal(r.headers['content-encoding'], enc); assert.match(r.headers['content-type'], /javascript/); assert.match(r.headers['cache-control'], /max-age=31536000, immutable/); assert.match(r.headers.vary || '', /Accept-Encoding/i);
    assert.deepEqual(open(r.body), src);
  }
});

test('plaatjes: drie breedtes WebP, van een echte PNG', async (t) => {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'art-')), png = await fs.readFile('build/icon.png');
  let n = 0;
  const app = express(); setupArt({ app, wrap, UpstreamError, dataDir, userAgent: 'x', fetchImpl: async () => { n++; return new Response(png); } });
  const port = await serve(t, app);
  for (const w of [...WIDTHS, undefined]) {
    const r = await get(port, `/api/art/rs3-geld${w ? `?w=${w}` : ''}`);
    assert.equal(r.headers['content-type'], 'image/webp'); assert.equal(String(r.body.subarray(8, 12)), 'WEBP'); assert.ok(r.body.length < png.length);
  }
  assert.equal(n, 1);
  assert.equal((await get(port, '/api/art/rs3-geld?w=7')).status, 400);
  assert.equal((await get(port, '/api/art/../settings')).status, 404);
});

test('plaatjes: lukt verkleinen niet of duurt het te lang, dan gewoon de PNG', async (t) => {
  const png = await fs.readFile('build/icon.png');
  for (const [shrink, cache] of [[async () => { throw new Error('stuk'); }, /max-age/], [() => new Promise(() => {}), /no-store/]]) {
    const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'art-')), app = express();
    setupArt({ app, wrap, UpstreamError, dataDir, userAgent: 'x', fetchImpl: async () => new Response(png), shrink, patience: 40 });
    const r = await get(await serve(t, app), '/api/art/rs3-geld?w=480');
    assert.equal(r.headers['content-type'], 'image/png'); assert.match(r.headers['cache-control'], cache); assert.deepEqual(r.body, png);
  }
  await assert.rejects(makeShrinker()(Buffer.from('geen plaatje')));
});

test('plaatjes: wat al op schijf staat wordt vanzelf alvast verkleind', async () => {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'art-')); await fs.mkdir(path.join(dataDir, 'art'));
  await fs.copyFile('build/icon.png', path.join(dataDir, 'art', 'rs3-geld.png'));
  setupArt({ app: { get() {} }, wrap, UpstreamError, dataDir, userAgent: 'x', fetchImpl: async () => { throw new Error('niet nodig'); }, warm: 5 });
  for (let i = 0; i < 100 && (await fs.readdir(path.join(dataDir, 'art'))).filter((f) => f.endsWith('.webp')).length < 3; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal((await fs.readdir(path.join(dataDir, 'art'))).filter((f) => f.endsWith('.webp')).length, 3);
});

test('srcset alleen voor onze eigen beelden, en een vervangbeeld haalt hem weg', () => {
  assert.match(pic('/api/art/rs3-geld').srcSet, /w=480 480w, .*w=1600 1600w$/);
  assert.deepEqual(pic('https://runescape.wiki/x.png'), { src: 'https://runescape.wiki/x.png' });
  const gone = []; const im = { removeAttribute: (a) => gone.push(a) }; swapImg(im, '/b'); assert.deepEqual([gone, im.src], [['srcset'], '/b']);
});
