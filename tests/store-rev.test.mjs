import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('server: een verouderde versie overschrijft niets, en andere vensters krijgen een seintje', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'rev-')), port = 5371, B = `http://localhost:${port}`;
  const srv = spawn(process.execPath, ['--import', './tests/mock.mjs', 'server/index.js'], { stdio: 'ignore', env: { ...process.env, PORT: String(port), TICK_DATA_DIR: dir, TICK_FU_DIR: path.join(dir, 'fu') } });
  t.after(() => srv.kill());
  for (let i = 0; i < 60; i++) { if (await fetch(`${B}/api/health`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 200)); }
  const put = async (v, base, by = 'a') => { const r = await fetch(`${B}/api/store/goals`, { method: 'PUT', headers: { 'content-type': 'application/json', 'x-tick-client': by, ...(base ? { 'x-tick-base': base } : {}) }, body: JSON.stringify(v) }); return { status: r.status, ...(await r.json()) }; };
  const many = async (q) => (await fetch(`${B}/api/store?${q}`)).json();
  const start = (await many('keys=goals,settings')).goals;
  assert.equal(start.value, null);
  const events = []; const es = await fetch(`${B}/api/events`), rd = es.body.getReader();
  (async () => { try { for (;;) { const { value, done } = await rd.read(); if (done) break; events.push(Buffer.from(value).toString()); } } catch { /* dicht */ } })();
  const one = await put([{ id: 'pc' }], start.rev);
  assert.equal(one.status, 200);
  const late = await put([{ id: 'tel' }], start.rev, 'b');
  assert.equal(late.status, 409); assert.equal(late.rev, one.rev); assert.deepEqual(late.value, [{ id: 'pc' }]);
  assert.equal((await put([{ id: 'pc' }, { id: 'tel' }], late.rev, 'b')).status, 200);
  assert.equal((await put([])).status, 200); // zonder versie (oude app of script) werkt zoals vroeger
  assert.equal((await many('revs=1')).goals, (await many('keys=goals')).goals.rev);
  assert.equal((await fetch(`${B}/api/store?keys=../x`)).status, 400);
  await new Promise((r) => setTimeout(r, 200)); await rd.cancel();
  const ev = events.join('').split('\n').filter((l) => l.startsWith('data:')).map((l) => JSON.parse(l.slice(5))).filter((e) => e.type === 'store');
  assert.deepEqual(ev.map((e) => e.by), ['a', 'b', 'a']);
});
