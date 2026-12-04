// Unit-tests voor de opslaglaag: overzetten van JSON naar SQLite, back-ups en terugvallen op JSON.
//   node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openStore, inspectBackup } from '../server/db.js';

const quiet = () => {};
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tick-db-'));

test('zet bestaande JSON-bestanden over naar SQLite en bewaart een kopie', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'goals.json'), JSON.stringify([{ id: 'a', level: 99 }]));
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ game: 'rs3' }));
  const st = await openStore({ dir, keys: ['goals', 'settings', 'flips'], log: quiet });
  assert.equal(st.kind, 'sqlite');
  assert.deepEqual(await st.read('goals'), [{ id: 'a', level: 99 }]);
  assert.deepEqual(await st.read('settings'), { game: 'rs3' });
  assert.equal(await st.read('flips'), null);
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('json-backup')), 'kopie van de JSON-bestanden ontbreekt');
  st.close();
});

test('schrijven blijft bewaard na opnieuw openen', async () => {
  const dir = tmp();
  let st = await openStore({ dir, keys: ['goals'], log: quiet });
  await st.write('goals', [{ id: 'b' }]);
  st.close();
  st = await openStore({ dir, keys: ['goals'], log: quiet });
  assert.deepEqual(await st.read('goals'), [{ id: 'b' }]);
  st.close();
});

test('back-up maken en controleren', async () => {
  const dir = tmp();
  const st = await openStore({ dir, keys: ['goals'], log: quiet });
  await st.write('goals', [{ id: 'c' }]);
  const dest = path.join(dir, 'b.db');
  await st.backupTo(dest);
  const info = inspectBackup(dest);
  assert.ok(info, 'back-up onleesbaar');
  const bad = path.join(dir, 'kapot.db');
  fs.writeFileSync(bad, 'geen database');
  assert.throws(() => inspectBackup(bad), /geen geldige tick\.-back-up/);
  st.close();
});

test('kapotte database wordt apart gezet en de app start toch', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'tick.db'), 'dit is geen sqlite');
  const st = await openStore({ dir, keys: ['goals'], log: quiet });
  await st.write('goals', [{ id: 'd' }]);
  assert.deepEqual(await st.read('goals'), [{ id: 'd' }]);
  assert.ok(fs.readdirSync(dir).some((f) => f.includes('.kapot-')), 'kapotte database niet bewaard');
  st.close?.();
});

test('JSON-modus blijft werken (TICK_NO_SQLITE)', async () => {
  const dir = tmp();
  process.env.TICK_NO_SQLITE = '1';
  try {
    const st = await openStore({ dir, keys: ['goals'], log: quiet });
    assert.equal(st.kind, 'json');
    await st.write('goals', [{ id: 'e' }]);
    assert.deepEqual(await st.read('goals'), [{ id: 'e' }]);
  } finally {
    delete process.env.TICK_NO_SQLITE;
  }
});
