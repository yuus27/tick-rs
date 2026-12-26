// De installer bevat alleen de mappen uit package.json. Alles wat de app bij het starten laadt, moet daarin zitten.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILES = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).build.files;

test('elk bestand van de server en Electron laadt alleen wat ook in de installer zit', () => {
  const inPack = (f) => FILES.some((g) => (g.endsWith('/**') ? f.startsWith(g.slice(0, -2)) : g.includes('*') ? path.dirname(f) === path.dirname(g) && f.endsWith(path.extname(g)) : f === g));
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(m?js|cjs)$/.test(e.name) ? [path.join(d, e.name)] : []));
  const bad = [];
  for (const f of [...walk(path.join(ROOT, 'server')), ...walk(path.join(ROOT, 'electron'))]) {
    const rel = path.relative(ROOT, f).split(path.sep).join('/');
    if (/^server\/ai\/(?!tick-ai)/.test(rel)) continue; // bron van de AI-bundel, wordt samengepakt
    if (/bundle\.mjs$/.test(rel)) continue;
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from\s+|import\s+|import\(\s*|require\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const to = path.relative(ROOT, path.resolve(path.dirname(f), m[1])).split(path.sep).join('/');
      if (!inPack(to)) bad.push(`${rel} → ${to}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('de server start met alleen de bestanden uit de installer', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tick-pack-'));
  for (const d of ['server', 'electron', 'data']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
  fs.mkdirSync(path.join(dir, 'web', 'dist'), { recursive: true }); fs.writeFileSync(path.join(dir, 'web', 'dist', 'index.html'), '<!doctype html>');
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(dir, 'package.json'));
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  const p = spawn(process.execPath, ['server/index.js'], { cwd: dir, env: { ...process.env, PORT: '5391', TICK_DATA_DIR: path.join(dir, 'd') } });
  let err = ''; p.stderr.on('data', (x) => { err += x; });
  let ok = false;
  try { for (let i = 0; i < 60 && !ok && p.exitCode == null; i++) { await new Promise((r) => setTimeout(r, 250)); ok = await fetch('http://127.0.0.1:5391/api/store/settings', { headers: { 'x-tick': '1' } }).then((r) => r.ok).catch(() => false); } }
  finally { p.kill(); await new Promise((r) => setTimeout(r, 200)); fs.rmSync(dir, { recursive: true, force: true }); }
  assert.ok(ok, err.slice(0, 400));
});
