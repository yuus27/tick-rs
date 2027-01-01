// De rooktest in stukken, tegelijk op een paar testservers met elk hun eigen map. Alles: node tests/run.mjs. Een deel: node tests/run.mjs gear money
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// Langste eerst, dan loopt het netjes tegelijk af
const ALL = ['accounts', 'money', 'rs3', 'rs3-mobiel', 'oud-rs3', 'oud-rs3-mobiel', 'osrs', 'osrs-mobiel', 'oud-osrs', 'oud-osrs-mobiel', 'beweegt', 'settings', 'goals', 'logboek', 'flips', 'gear', 'start', 'overzicht', 'questhelper', 'bossprep', 'kaart', 'apparaten', 'minikaart', 'api', 'schakelaar'];
const todo = process.argv.length > 2 ? process.argv.slice(2) : [...ALL], lanes = Math.min(todo.length, Number(process.env.E2E_LANES) || Math.max(3, Math.min(5, os.cpus().length)));
for (const p of todo) if (!ALL.includes(p)) { console.error(`Onbekend deel: ${p}. Kies uit ${ALL.join(', ')}`); process.exit(2); }
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'tick-e2e-')), t0 = Date.now(), bad = [];
const run = (args, env) => new Promise((ok) => { let out = ''; const c = spawn(process.execPath, args, { env: { ...process.env, ...env } }); c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('exit', (code) => ok({ code, out })); });

async function lane(i) {
  const port = 5180 + i, url = `http://localhost:${port}`;
  const srv = spawn(process.execPath, ['--import', './tests/mock.mjs', 'server/index.js'], { stdio: 'ignore', env: { ...process.env, PORT: String(port), TICK_DATA_DIR: path.join(tmp, `d${i}`), TICK_FU_DIR: path.join(tmp, `fu${i}`) } });
  try {
    let up = false; for (let k = 0; k < 80 && !up; k++) { up = await fetch(`${url}/api/health`).then((r) => r.ok, () => false); if (!up) await new Promise((r) => { setTimeout(r, 250); }); }
    if (!up) { bad.push(`testserver ${i}`); return; }
    while (todo.length) {
      const p = todo.shift(), t = Date.now(); let r = await run(['tests/e2e.mjs'], { E2E_PART: p, TICK_URL: url });
      // Eén herkansing: op een drukke computer kan een klik net te vroeg zijn. Gaat het weer mis, dan is het echt.
      const again = r.code !== 0; if (again) { console.log(`  opnieuw: ${p}\n${r.out.split('\n').filter((l) => /✗|Error/.test(l)).join('\n')}`); r = await run(['tests/e2e.mjs'], { E2E_PART: p, TICK_URL: url }); }
      console.log(`${r.code ? '✗' : '✓'} ${p} ${Math.round((Date.now() - t) / 1000)}s${again && !r.code ? ' (tweede keer goed)' : ''}`);
      if (r.code) { bad.push(p); console.log(r.out); }
    }
  } finally { srv.kill(); }
}
await Promise.all(Array.from({ length: lanes }, (_, i) => lane(i)));
await fs.rm(tmp, { recursive: true, force: true }).catch(() => {});
console.log(bad.length ? `\nNiet goed: ${bad.join(', ')}` : `\n✓ Alles in orde in ${Math.round((Date.now() - t0) / 1000)} seconden`);
process.exit(bad.length ? 1 : 0);
