// Opslag van tick.: één SQLite-bestand (tick.db) in de datamap, met de ingebouwde SQLite van Node.
// - De eerste start zet de losse JSON-bestanden van vroeger automatisch over. Die blijven als back-up
//   staan in json-backup-<datum>/. Gaat het overzetten mis, dan blijft alles bij het oude (JSON).
// - Is SQLite niet beschikbaar (oude Node in ontwikkelmodus), dan werkt alles zoals vroeger met JSON.
// - WAL-modus: een crash halverwege een schrijfactie laat de database heel.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const today = () => new Date().toISOString().slice(0, 10);

function loadSqlite() {
  if (process.env.TICK_NO_SQLITE === '1') return null;
  try {
    // Geen ExperimentalWarning in de console van de gebruiker
    const orig = process.emitWarning;
    process.emitWarning = (w, ...a) => (String(w?.message || w).includes('SQLite') ? undefined : orig.call(process, w, ...a));
    const mod = require('node:sqlite');
    process.emitWarning = orig;
    return mod;
  } catch { return null; }
}

// ---------- JSON (terugval en bron voor de migratie) ----------
function jsonStore(dir) {
  const file = (k) => path.join(dir, `${k}.json`);
  return {
    kind: 'json',
    file: null,
    async read(k) { try { return JSON.parse(await fsp.readFile(file(k), 'utf8')); } catch { return null; } },
    async write(k, v) {
      await fsp.mkdir(dir, { recursive: true });
      await fsp.writeFile(file(k) + '.tmp', JSON.stringify(v ?? null, null, 2), 'utf8');
      await fsp.rename(file(k) + '.tmp', file(k));
    },
    async stats() { return { kind: 'json' }; },
    close() {},
  };
}

// ---------- SQLite ----------
function sqliteStore(sqlite, dbFile) {
  const db = new sqlite.DatabaseSync(dbFile);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;');
  db.exec(`CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated INTEGER NOT NULL);
           CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
  const qGet = db.prepare('SELECT value FROM kv WHERE key = ?');
  const qPut = db.prepare('INSERT INTO kv (key, value, updated) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated = excluded.updated');
  const qMetaGet = db.prepare('SELECT value FROM meta WHERE key = ?');
  const qMetaPut = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  return {
    kind: 'sqlite',
    file: dbFile,
    db,
    async read(k) { const r = qGet.get(k); if (!r) return null; try { return JSON.parse(r.value); } catch { return null; } },
    async write(k, v) { qPut.run(k, JSON.stringify(v ?? null), Date.now()); },
    meta: { get: (k) => qMetaGet.get(k)?.value ?? null, set: (k, v) => qMetaPut.run(k, String(v)) },
    async stats() {
      const rows = db.prepare('SELECT key, length(value) AS size, updated FROM kv ORDER BY key').all();
      let bytes = 0;
      // Logische grootte (inclusief wat nog in het WAL-bestand staat), niet alleen het hoofdbestand
      try { bytes = db.prepare('PRAGMA page_count').get().page_count * db.prepare('PRAGMA page_size').get().page_size; } catch { try { bytes = fs.statSync(dbFile).size; } catch { /* nieuw */ } }
      return { kind: 'sqlite', file: dbFile, bytes, keys: rows.map((r) => ({ key: r.key, size: r.size, updated: r.updated })), migratedAt: qMetaGet.get('migrated_at')?.value || null };
    },
    // Een consistente kopie, ook terwijl de app draait
    backupTo(dest) {
      try { fs.unlinkSync(dest); } catch { /* bestaat niet */ }
      db.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
    },
    close() { try { db.close(); } catch { /* al dicht */ } },
  };
}

// Oude JSON-bestanden overzetten: alles in één transactie, en pas daarna de bestanden opruimen (eerst kopiëren
// naar json-backup-<datum>). Gaat er halverwege iets mis, dan blijft de database leeg en proberen we het later opnieuw.
async function migrate(store, dir, keys, log) {
  if (store.meta.get('migrated_at')) {
    // Eerder overgezet: zijn er nog originele bestanden blijven staan (afgebroken opruimen)? Dan alsnog wegzetten.
    await tidy(dir, keys, store.meta.get('json_backup') || `json-backup-${today()}`, log);
    return { migrated: false };
  }
  const found = [];
  for (const k of keys) {
    const f = path.join(dir, `${k}.json`);
    let txt;
    try { txt = await fsp.readFile(f, 'utf8'); } catch { continue; }
    let val;
    try { val = JSON.parse(txt); } catch { log(`[db] ${k}.json is onleesbaar en wordt overgeslagen (blijft als back-up staan)`); continue; }
    found.push({ k, val });
  }
  const backupName = `json-backup-${today()}`;
  if (found.length) {
    // 1. Kopie maken
    const bdir = path.join(dir, backupName);
    await fsp.mkdir(bdir, { recursive: true });
    for (const { k } of found) await fsp.copyFile(path.join(dir, `${k}.json`), path.join(bdir, `${k}.json`));
  }
  // 2. Alles in één keer in de database
  const { db } = store;
  db.exec('BEGIN IMMEDIATE');
  try {
    const put = db.prepare('INSERT INTO kv (key, value, updated) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated = excluded.updated');
    for (const { k, val } of found) put.run(k, JSON.stringify(val), Date.now());
    store.meta.set('migrated_at', new Date().toISOString());
    store.meta.set('migrated_keys', found.map((x) => x.k).join(','));
    if (found.length) store.meta.set('json_backup', backupName);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  // 3. Originelen opruimen (de kopie staat al veilig)
  if (found.length) await tidy(dir, keys, backupName, log);
  log(`[db] ${found.length} bestand(en) overgezet naar tick.db${found.length ? `, back-up in ${backupName}` : ''}`);
  return { migrated: true, keys: found.map((x) => x.k) };
}

async function tidy(dir, keys, backupName, log) {
  const bdir = path.join(dir, backupName);
  for (const k of keys) {
    const f = path.join(dir, `${k}.json`);
    if (!fs.existsSync(f)) continue;
    try {
      await fsp.mkdir(bdir, { recursive: true });
      const target = path.join(bdir, `${k}.json`);
      if (!fs.existsSync(target)) await fsp.copyFile(f, target);
      await fsp.unlink(f);
    } catch (e) { log(`[db] ${k}.json opruimen lukte niet: ${e.message}`); }
  }
}

// Openen: SQLite als het kan, anders JSON. Nooit crashen op opslag.
export async function openStore({ dir, keys, log = console.log }) {
  const sqlite = loadSqlite();
  if (!sqlite) { log('[db] SQLite niet beschikbaar, opslag in JSON-bestanden'); return jsonStore(dir); }
  await fsp.mkdir(dir, { recursive: true });
  const file = path.join(dir, 'tick.db');
  let store;
  try {
    store = sqliteStore(sqlite, file);
    const r = store.db.prepare('PRAGMA quick_check').get();
    if (r && Object.values(r)[0] !== 'ok') throw new Error('database beschadigd');
  } catch (e) {
    // Beschadigd: opzijzetten en met JSON verder (er staan dan nog back-ups)
    log(`[db] tick.db is niet te openen (${e.message}); terug naar JSON`);
    try { store?.close(); } catch { /* */ }
    try { await fsp.rename(file, `${file}.kapot-${Date.now()}`); } catch { /* */ }
    return jsonStore(dir);
  }
  try {
    await migrate(store, dir, keys, log);
  } catch (e) {
    log(`[db] Overzetten mislukt (${e.message}); opslag blijft voorlopig JSON`);
    store.close();
    return jsonStore(dir);
  }
  return store;
}

// Controleren of een bestand een tick.-database is (voor herstellen en importeren)
export function inspectBackup(file) {
  const sqlite = loadSqlite();
  if (!sqlite) throw new Error('SQLite niet beschikbaar');
  let db;
  try { db = new sqlite.DatabaseSync(file, { readOnly: true }); db.prepare('SELECT 1 FROM sqlite_master LIMIT 1').get(); } catch { try { db?.close(); } catch { /* */ } throw new Error('Dit is geen geldige tick.-back-up'); }
  try {
    const t = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'kv'").get();
    if (!t) throw new Error('Dit is geen tick.-back-up');
    const keys = db.prepare('SELECT key FROM kv').all().map((r) => r.key);
    return { keys };
  } finally { db.close(); }
}
