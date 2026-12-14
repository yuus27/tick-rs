// Back-ups van tick.db: elke dag automatisch (de laatste 7 bewaren), desgewenst ook naar een eigen map
// (bijvoorbeeld OneDrive), en terugzetten of exporteren vanuit Instellingen.
// Terugzetten, importeren en de map wijzigen kan alleen vanaf deze computer zelf, niet via de telefoonkoppeling.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import express from 'express';
import { openStore, inspectBackup } from './db.js';

const DAY = 864e5;
const NAME = /^tick-(\d{4}-\d{2}-\d{2})(?:-[\w-]+)?\.db$/;
const stamp = () => new Date().toISOString().slice(0, 10);
const local = (req) => {
  if (req.tickLan) return false; // via de telefoonkoppeling
  const a = req.socket?.remoteAddress || '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
};

export function setupBackup({ app, wrap, UpstreamError, dataDir, store, getStore, setStore, keys, queue }) {
  const DIR = path.join(dataDir, 'backups');
  const CFG = path.join(dataDir, 'backup.json');
  let cfg = { dir: null, keep: 7, last: null, lastExternal: null, error: null };
  try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(CFG, 'utf8')) }; } catch { /* nog geen instellingen */ }
  const save = () => fsp.writeFile(CFG, JSON.stringify(cfg, null, 2)).catch(() => {});
  const mustLocal = (req) => { if (!local(req)) throw new UpstreamError(403, 'Dit kan alleen op de computer waar tick. draait'); };
  // Alleen tick. zelf mag back-ups maken, terugzetten of de map wijzigen: eigen header (dwingt bij een andere
  // website een CORS-preflight af) en geen vreemde Origin. Zonder deze check kan elke website in je browser
  // een "simpel" POST-verzoek naar 127.0.0.1 sturen en zo je database vervangen.
  const mustApp = (req) => {
    const o = req.headers.origin;
    if (req.headers['x-tick'] !== '1' || (o && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o))) throw new UpstreamError(403, 'Alleen tick. zelf mag dit doen');
  };

  async function list(dir, where) {
    try {
      const names = (await fsp.readdir(dir)).filter((n) => NAME.test(n));
      const out = [];
      for (const n of names) {
        try { const st = await fsp.stat(path.join(dir, n)); out.push({ name: n, where, size: st.size, at: st.mtimeMs }); } catch { /* weg */ }
      }
      return out;
    } catch { return []; }
  }
  async function prune(dir) {
    const items = (await list(dir, '')).filter((b) => !b.name.includes('-voor-herstel')).sort((a, b) => b.at - a.at);
    for (const b of items.slice(Math.max(1, cfg.keep || 7))) await fsp.unlink(path.join(dir, b.name)).catch(() => {});
  }

  async function backupNow(reason = 'auto') {
    const st = await store();
    if (st.kind !== 'sqlite') throw new Error('Back-ups kunnen alleen met de database (tick.db)');
    await fsp.mkdir(DIR, { recursive: true });
    // Tijd tot op de seconde, en nooit een bestaand bestand overschrijven: twee keer terugzetten binnen
    // dezelfde minuut overschreef anders de veiligheidskopie van je originele data.
    const hms = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
    let name = `tick-${stamp()}${reason === 'auto' ? '' : `-${hms}-${reason}`}.db`;
    if (reason !== 'auto' && fs.existsSync(path.join(DIR, name))) name = name.replace(/\.db$/, `-${Date.now() % 1000}.db`);
    const file = path.join(DIR, name);
    await queue(async () => st.backupTo(file));
    cfg.last = new Date().toISOString();
    if (reason === 'auto' || reason === 'handmatig') await prune(DIR);
    if (cfg.dir && reason !== 'voor-herstel' && reason !== 'voor-import') {
      try {
        await fsp.mkdir(cfg.dir, { recursive: true });
        await fsp.copyFile(file, path.join(cfg.dir, name));
        await prune(cfg.dir);
        cfg.lastExternal = new Date().toISOString();
        cfg.error = null;
      } catch (e) { cfg.error = `Kopiëren naar je map lukte niet: ${e.message}`; }
    }
    await save();
    return { name, file };
  }

  // Elke dag één automatische back-up (bij het starten en daarna elke 6 uur gecontroleerd)
  async function tick() {
    try {
      const st = await store();
      if (st.kind !== 'sqlite') return;
      if (cfg.last && cfg.last.slice(0, 10) === stamp()) return;
      await backupNow('auto');
    } catch (e) { console.warn('[backup]', e.message); }
  }
  setTimeout(tick, 60e3).unref?.();
  setInterval(tick, 6 * 3600e3).unref?.();

  // Een back-upbestand terugzetten: eerst een veiligheidskopie van nu, dan vervangen en opnieuw openen
  async function restoreFrom(src) {
    inspectBackup(src); // gooit een fout als het geen tick.-back-up is
    const st = await store();
    if (st.kind !== 'sqlite') throw new Error('Terugzetten kan alleen met de database (tick.db)');
    await backupNow('voor-herstel');
    await queue(async () => {
      const file = st.file;
      st.close();
      for (const ext of ['-wal', '-shm']) await fsp.unlink(file + ext).catch(() => {});
      await fsp.copyFile(src, file);
      const fresh = await openStore({ dir: dataDir, keys });
      setStore(fresh);
    });
  }

  app.get('/api/backup', wrap(async (req, res) => {
    const st = await store();
    const items = [...(await list(DIR, 'lokaal')), ...(cfg.dir ? await list(cfg.dir, 'map') : [])].sort((a, b) => b.at - a.at);
    res.set('Cache-Control', 'no-store').json({ storage: await st.stats(), config: { dir: cfg.dir, keep: cfg.keep, last: cfg.last, lastExternal: cfg.lastExternal, error: cfg.error }, folder: DIR, items, canManage: local(req), home: os.homedir() });
  }));

  app.post('/api/backup/now', express.json(), wrap(async (req, res) => {
    mustApp(req);
    // 'voor-import': de veiligheidskopie die de app maakt vóór het importeren van een oude JSON-export
    const r = await backupNow(req.body?.reason === 'voor-import' ? 'voor-import' : 'handmatig');
    res.json({ ok: true, name: r.name });
  }));

  app.put('/api/backup/config', express.json(), wrap(async (req, res) => {
    mustApp(req);
    mustLocal(req);
    const dir = req.body?.dir ? path.resolve(String(req.body.dir)) : null;
    const keep = Math.min(60, Math.max(1, Number(req.body?.keep) || cfg.keep || 7));
    if (dir) {
      try {
        await fsp.mkdir(dir, { recursive: true });
        const probe = path.join(dir, `.tick-test-${Date.now()}`);
        await fsp.writeFile(probe, 'ok');
        await fsp.unlink(probe);
      } catch (e) { throw new UpstreamError(400, `Deze map kan tick. niet gebruiken: ${e.message}`); }
    }
    cfg.dir = dir;
    cfg.keep = keep;
    cfg.error = null;
    await save();
    if (dir) await backupNow('handmatig').catch(() => {});
    res.json({ ok: true });
  }));

  app.post('/api/backup/restore', express.json(), wrap(async (req, res) => {
    mustApp(req);
    mustLocal(req);
    const name = String(req.body?.name || '');
    if (!NAME.test(name)) throw new UpstreamError(400, 'Onbekende back-up');
    const dir = req.body?.where === 'map' ? cfg.dir : DIR;
    if (!dir) throw new UpstreamError(400, 'Geen back-upmap ingesteld');
    const src = path.join(dir, name);
    if (!fs.existsSync(src)) throw new UpstreamError(404, 'Back-up niet gevonden');
    try { await restoreFrom(src); } catch (e) { throw new UpstreamError(400, e.message); }
    res.json({ ok: true });
  }));

  // Exporteren: een verse kopie om op te slaan of naar een andere pc mee te nemen
  app.get('/api/backup/export', wrap(async (req, res) => {
    mustLocal(req);
    const st = await store();
    if (st.kind !== 'sqlite') throw new UpstreamError(400, 'Exporteren kan alleen met de database (tick.db)');
    const tmp = path.join(os.tmpdir(), `tick-export-${Date.now()}.db`);
    await queue(async () => st.backupTo(tmp));
    res.download(tmp, `tick-backup-${stamp()}.db`, () => fsp.unlink(tmp).catch(() => {}));
  }));

  // Importeren: een back-upbestand van een andere pc (of van eerder) terugzetten
  const appOnly = (req, res, next) => { try { mustApp(req); mustLocal(req); next(); } catch (e) { res.status(e.status || 403).json({ error: e.message }); } };
  app.post('/api/backup/import', appOnly, express.raw({ type: '*/*', limit: '300mb' }), wrap(async (req, res) => {
    if (!req.body?.length) throw new UpstreamError(400, 'Leeg bestand');
    const tmp = path.join(os.tmpdir(), `tick-import-${Date.now()}.db`);
    await fsp.writeFile(tmp, req.body);
    try { await restoreFrom(tmp); } catch (e) { throw new UpstreamError(400, e.message); } finally { fsp.unlink(tmp).catch(() => {}); }
    res.json({ ok: true });
  }));

  return { backupNow, getConfig: () => cfg, store: getStore };
}

export { DAY };
