// Beveiliging van de lokale server en de telefoonkoppeling:
// - back-ups terugzetten/importeren alleen door tick. zelf (niet door een willekeurige website)
// - de AI-koppeling (MCP) is nooit bereikbaar via de telefoon, ook niet met andere hoofdletters
// - LAN uitzetten of de koppelcode vernieuwen verbreekt open verbindingen van de telefoon
// - de desktop-app herkent zijn eigen adres op origin, niet op een prefix
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import { setupBackup } from '../server/backup.js';
import { setupLan } from '../server/lan.js';
import { isAppUrl, backupDirFor } from '../electron/urls.mjs';

const tmpDir = () => fs.mkdtemp(path.join(os.tmpdir(), 'tick-sec-'));
class UpstreamError extends Error { constructor(status, message) { super(message); this.status = status; } }
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => res.status(e.status || 500).json({ error: e.message }));

function listen(app) {
  return new Promise((resolve) => { const srv = app.listen(0, '127.0.0.1', () => resolve(srv)); });
}

// Een minimale versie van de app met alleen de back-uproutes. De opslag houdt bij of er iets vervangen wordt.
async function backupApp() {
  const dataDir = await tmpDir();
  let touched = false;
  const store = async () => { touched = true; return { kind: 'json', stats: async () => ({}) }; };
  const app = express();
  setupBackup({ app, wrap, UpstreamError, dataDir, store, getStore: () => null, setStore: () => {}, keys: [], queue: (fn) => fn() });
  const srv = await listen(app);
  return { srv, base: `http://127.0.0.1:${srv.address().port}`, touched: () => touched };
}

test('back-up importeren: een andere website wordt geweigerd', async () => {
  const b = await backupApp();
  try {
    // Zo stuurt een kwaadaardige pagina een "simpel" verzoek (geen preflight): text/plain, vreemde Origin, geen X-Tick
    const evil = await fetch(`${b.base}/api/backup/import`, { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: 'https://evil.example' }, body: 'SQLite format 3\0' });
    assert.equal(evil.status, 403);
    // Ook met de header, maar vanaf een vreemde Origin
    const evil2 = await fetch(`${b.base}/api/backup/import`, { method: 'POST', headers: { 'X-Tick': '1', Origin: 'https://evil.example' }, body: 'x' });
    assert.equal(evil2.status, 403);
    for (const [method, url] of [['POST', '/api/backup/restore'], ['PUT', '/api/backup/config'], ['POST', '/api/backup/now']]) {
      const r = await fetch(b.base + url, { method, headers: { 'Content-Type': 'text/plain', Origin: 'https://evil.example' }, body: '{}' });
      assert.equal(r.status, 403, `${method} ${url}`);
    }
    assert.equal(b.touched(), false, 'de opslag mag niet aangeraakt zijn');
    // tick. zelf (met X-Tick, zonder of met eigen Origin) komt wel langs de controle
    const ok = await fetch(`${b.base}/api/backup/import`, { method: 'POST', headers: { 'X-Tick': '1', Origin: 'http://localhost:5180', 'Content-Type': 'application/octet-stream' }, body: '' });
    assert.equal(ok.status, 400); // leeg bestand: voorbij de beveiliging
  } finally { b.srv.close(); }
});

// De hoofd-app (127.0.0.1) met daarachter de LAN-ingang voor de telefoon
async function lanSetup() {
  const dataDir = await tmpDir();
  const lanPort = 20000 + Math.floor(Math.random() * 20000);
  await fs.writeFile(path.join(dataDir, 'lan.json'), JSON.stringify({ enabled: true, token: 'geheim-test-token', port: lanPort }));
  const app = express();
  app.use(express.json());
  const lan = setupLan(app, { dataDir });
  // Stand-ins voor de echte routes
  app.get('/api/mcp/info', (req, res) => res.json({ token: 'mcp-sleutel' }));
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.get('/api/events', (req, res) => { res.set('Content-Type', 'text/event-stream'); res.flushHeaders(); res.write('retry: 3000\n\n'); });
  const main = await listen(app);
  await lan.boot();
  return { main, mainBase: `http://127.0.0.1:${main.address().port}`, lanBase: `http://127.0.0.1:${lanPort}`, cookie: 'tick_lan=geheim-test-token' };
}
const appHeaders = { 'X-Tick': '1', 'Content-Type': 'application/json' };

test('telefoonkoppeling: de AI-koppeling blijft dicht, ook met hoofdletters', async () => {
  const l = await lanSetup();
  try {
    const health = await fetch(`${l.lanBase}/api/health`, { headers: { Cookie: l.cookie } });
    assert.equal(health.status, 200);
    for (const p of ['/api/mcp/info', '/api/MCP/info', '/API/mcp/info', '/Api/Mcp/Info', '//api/mcp/info', '/api/LAN/info']) {
      const r = await fetch(l.lanBase + p, { headers: { Cookie: l.cookie, 'X-Tick': '1' } });
      assert.notEqual(r.status, 200, p);
      const body = await r.text();
      assert.ok(!body.includes('mcp-sleutel'), `${p} lekt de sleutel`);
    }
  } finally {
    await fetch(`${l.mainBase}/api/lan/config`, { method: 'POST', headers: appHeaders, body: JSON.stringify({ enabled: false }) });
    l.main.close();
  }
});

// Een open live-stream vanaf de "telefoon"; resolve't zodra de server de verbinding verbreekt
function openStream(url, cookie) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers: { Cookie: cookie } }, (res) => {
      if (res.statusCode !== 200) return reject(new Error(`status ${res.statusCode}`));
      res.once('data', () => resolve({ closed: new Promise((r) => { res.on('close', r); res.on('end', r); res.on('error', r); }), req }));
    });
    req.on('error', reject);
  });
}
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} duurde langer dan ${ms} ms`)), ms))]);

test('telefoonkoppeling: uitzetten hangt niet en verbreekt de live-stream', async () => {
  const l = await lanSetup();
  try {
    const s = await openStream(`${l.lanBase}/api/events`, l.cookie);
    const off = fetch(`${l.mainBase}/api/lan/config`, { method: 'POST', headers: appHeaders, body: JSON.stringify({ enabled: false }) });
    const r = await within(off, 3000, 'LAN uitzetten');
    assert.equal(r.status, 200);
    await within(s.closed, 3000, 'verbinding verbreken');
  } finally { l.main.close(); }
});

test('telefoonkoppeling: een nieuwe koppelcode verbreekt oude verbindingen', async () => {
  const l = await lanSetup();
  try {
    const s = await openStream(`${l.lanBase}/api/events`, l.cookie);
    const r = await fetch(`${l.mainBase}/api/lan/reset`, { method: 'POST', headers: appHeaders, body: '{}' });
    assert.equal(r.status, 200);
    await within(s.closed, 3000, 'verbinding verbreken');
    const again = await fetch(`${l.lanBase}/api/health`, { headers: { Cookie: l.cookie } });
    assert.equal(again.status, 401);
  } finally {
    await fetch(`${l.mainBase}/api/lan/config`, { method: 'POST', headers: appHeaders, body: JSON.stringify({ enabled: false }) });
    l.main.close();
  }
});

test('desktop-app: eigen adres herkennen op origin', () => {
  const base = 'http://localhost:5180';
  assert.equal(isAppUrl('http://localhost:5180/#/skills', base), true);
  assert.equal(isAppUrl('http://localhost:5180', base), true);
  assert.equal(isAppUrl('http://localhost:5180@evil.com/', base), false);
  assert.equal(isAppUrl('http://localhost:51800/', base), false);
  assert.equal(isAppUrl('http://localhost:5180.evil.com/', base), false);
  assert.equal(isAppUrl('https://runescape.wiki/', base), false);
  assert.equal(isAppUrl('geen url', base), false);
});

test('desktop-app: alleen de eigen of ingestelde back-upmap openen', () => {
  const dataDir = path.resolve('/data/tick');
  const own = path.join(dataDir, 'backups');
  const mine = path.resolve('/home/me/OneDrive/tick');
  assert.equal(backupDirFor(null, { dataDir, configuredDir: null }), own);
  assert.equal(backupDirFor(own, { dataDir, configuredDir: null }), own);
  assert.equal(backupDirFor(mine, { dataDir, configuredDir: mine }), mine);
  assert.equal(backupDirFor(path.resolve('/windows/system32/calc.exe'), { dataDir, configuredDir: mine }), own);
  assert.equal(backupDirFor(mine, { dataDir, configuredDir: null }), own);
});
