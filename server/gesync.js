// GE-sync: volgt de bestanden van Flipping Utilities (RuneLite-plugin, ~/.runelite/flipping/<naam>.json).
// Elke GE-aankoop en -verkoop die daar na het aanzetten bijkomt, past de cash (en waar nodig de bezittingen)
// van het bijbehorende OSRS-account in tick. aan. Wat al geteld is, houden we hier op de server bij
// (gesync.json), zodat een app die een oudere stand opslaat nooit iets dubbel laat tellen.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { offersFromJson } from './shared/fu.js';

const DAY = 864e5;
const TICK_MS = 15e3;
const osrsTax = (p) => (p < 50 ? 0 : Math.min(Math.floor(p * 0.02), 5_000_000));
const norm = (s) => String(s || '').toLowerCase().replace(/\.json$/i, '').replace(/[\s_\- ]+/g, ' ').trim();

// Netto per stuk: sommige versies bewaren de prijs al na tax (dan staat de prijs vóór tax er los bij)
export function netPrice(o) {
  if (o.buy) return o.price;
  if (o.preTax && o.price < o.preTax) return o.price;
  return o.price - osrsTax(o.price);
}

// Hoeveel er sinds de vorige keer bij elk offer verhandeld is. `seen[uuid] = { q, gp, t }`.
// Bij het eerste bezoek van een offer telt alleen wat er na `since` gebeurde.
export function progress(offers, seen, since) {
  const byUuid = new Map();
  for (const o of offers) {
    if (o.buy == null || !o.price || !o.uuid) continue;
    const cur = byUuid.get(o.uuid) || { last: null, before: 0, itemId: o.itemId, name: o.name, buy: o.buy };
    if ((o.time || 0) < since) cur.before = Math.max(cur.before, o.qty);
    if (!cur.last || o.qty > cur.last.qty || (o.qty === cur.last.qty && (o.time || 0) > (cur.last.time || 0))) cur.last = o;
    byUuid.set(o.uuid, cur);
  }
  const out = [];
  const nextSeen = { ...seen };
  for (const [uuid, x] of byUuid) {
    const o = x.last;
    const prev = seen[uuid] || { q: x.before, gp: x.before * netPrice(o) };
    if (o.qty <= prev.q) { if (!seen[uuid]) nextSeen[uuid] = { q: prev.q, gp: prev.gp, t: o.time || Date.now() }; continue; }
    const total = o.qty * netPrice(o);
    const dq = o.qty - prev.q;
    const dgp = total - prev.gp;
    nextSeen[uuid] = { q: o.qty, gp: total, t: o.time || Date.now() };
    out.push({ uuid, itemId: o.itemId, name: o.name, buy: o.buy, qty: dq, gp: Math.round(dgp), price: o.price, time: o.time || Date.now() });
  }
  // Oude, afgeronde offers opruimen
  for (const [k, v] of Object.entries(nextSeen)) if ((v.t || 0) < Date.now() - 30 * DAY) delete nextSeen[k];
  return { fills: out, seen: nextSeen };
}

// Van verhandelde stukken naar cash-wijzigingen en wijzigingen in je bezittingen
export function toAdjustments(fills, holdings, names) {
  const hold = new Map((holdings || []).map((h) => [h.id, h.qty]));
  const adj = [];
  for (const f of fills) {
    const name = f.name || names?.[f.itemId] || `Item ${f.itemId}`;
    let hd = 0;
    if (hold.has(f.itemId)) {
      const have = hold.get(f.itemId);
      hd = f.buy ? f.qty : -Math.min(have, f.qty);
      hold.set(f.itemId, have + hd);
    }
    adj.push({
      id: 'ge:' + crypto.createHash('sha1').update(`${f.uuid}:${f.qty}:${f.gp}:${f.time}`).digest('hex').slice(0, 12),
      t: f.time,
      at: Date.now(),
      src: 'ge',
      side: f.buy ? 'buy' : 'sell',
      itemId: f.itemId,
      name,
      qty: f.qty,
      amt: f.buy ? -Math.abs(f.gp) : Math.abs(f.gp),
      ...(hd ? { hold: hd } : {}),
    });
  }
  return adj;
}

// Een cash-wijziging toepassen op één account (ook in de app gebruikt, via dezelfde vorm)
export function applyAdj(w, list) {
  const have = new Set((w.adj || []).map((a) => a.id));
  const fresh = list.filter((a) => !have.has(a.id));
  if (!fresh.length) return null;
  let holdings = [...(w.holdings || [])];
  for (const a of fresh) {
    if (!a.hold) continue;
    holdings = holdings.map((h) => (h.id === a.itemId ? { ...h, qty: Math.max(0, h.qty + a.hold) } : h)).filter((h) => h.qty > 0);
  }
  return { ...w, holdings, adj: [...(w.adj || []), ...fresh].slice(-500) };
}

export function setupGeSync({ app, storeRead, storeMutate, emit, dataDir, mapping }) {
  const DIR = process.env.TICK_FU_DIR || path.join(os.homedir(), '.runelite', 'flipping');
  const STATE = path.join(dataDir, 'gesync.json');
  const fileCache = new Map(); // bestand → { mtime, offers }
  const status = {}; // acctKey → { file, last, error, added }
  let running = false;

  const readState = async () => { try { return JSON.parse(await fs.readFile(STATE, 'utf8')); } catch { return {}; } };
  const writeState = async (s) => {
    await fs.mkdir(dataDir, { recursive: true });
    await fs.writeFile(STATE + '.tmp', JSON.stringify(s), 'utf8');
    await fs.rename(STATE + '.tmp', STATE);
  };

  async function listFiles() {
    try {
      const names = (await fs.readdir(DIR)).filter((f) => f.toLowerCase().endsWith('.json'));
      const out = [];
      for (const f of names) {
        try { const st = await fs.stat(path.join(DIR, f)); if (st.isFile()) out.push({ file: f, mtime: st.mtimeMs, size: st.size }); } catch { /* weg */ }
      }
      return out;
    } catch { return null; }
  }

  async function offersOf(f) {
    const c = fileCache.get(f.file);
    if (c && c.mtime === f.mtime) return c.offers;
    if (f.size > 80e6) throw new Error('bestand te groot');
    const data = JSON.parse(await fs.readFile(path.join(DIR, f.file), 'utf8'));
    const offers = offersFromJson(data);
    fileCache.set(f.file, { mtime: f.mtime, offers });
    return offers;
  }

  // Welk bestand hoort bij welk account: op naam, of het enige bestand als er maar één is
  const fileFor = (files, name, override) => {
    if (override) return files.find((f) => f.file === override) || null;
    const n = norm(name);
    return files.find((f) => norm(f.file) === n) || null;
  };

  async function run() {
    if (running) return;
    running = true;
    try {
      const wealth = (await storeRead('wealth')) || {};
      const keys = Object.keys(wealth).filter((k) => k.startsWith('osrs:') && wealth[k]?.ge?.on && wealth[k]?.cash != null);
      if (!keys.length) return;
      const files = await listFiles();
      const state = await readState();
      let names = null;
      let dirty = false;
      for (const key of keys) {
        const w = wealth[key];
        const st = (status[key] = { ...(status[key] || {}), checked: Date.now() });
        if (!files) { st.error = 'Map van Flipping Utilities niet gevonden'; st.file = null; continue; }
        const f = fileFor(files, key.slice(5), w.ge.file);
        if (!f) { st.error = 'Geen bestand voor deze naam'; st.file = null; continue; }
        st.file = f.file;
        st.error = null;
        const s = state[key] || {};
        if (s.file === f.file && s.mtime === f.mtime && s.since === w.ge.since) continue;
        let offers;
        try { offers = await offersOf(f); } catch (e) { st.error = `Onleesbaar: ${e.message}`; continue; }
        const since = w.ge.since || Date.now();
        const { fills, seen } = progress(offers, s.since === since ? s.seen || {} : {}, since);
        state[key] = { file: f.file, mtime: f.mtime, since, seen };
        dirty = true;
        if (!fills.length) continue;
        if (!names) { try { names = Object.fromEntries(((await mapping()) || []).map((m) => [m.id, m.name])); } catch { names = {}; } }
        let added = [];
        await storeMutate('wealth', (all) => {
          const cur = all?.[key];
          if (!cur?.ge?.on) return undefined;
          added = toAdjustments(fills, cur.holdings, names);
          const next = applyAdj(cur, added);
          return next ? { ...all, [key]: next } : undefined;
        });
        if (added.length) {
          st.last = Date.now();
          st.added = (st.added || 0) + added.length;
          emit({ type: 'ge', key, adj: added });
        }
      }
      if (dirty) await writeState(state);
    } catch (e) {
      console.warn('[ge-sync]', e.message);
    } finally {
      running = false;
    }
  }

  const timer = setInterval(run, TICK_MS);
  timer.unref?.();
  setTimeout(run, 4000).unref?.();

  app.get('/api/gesync/status', async (req, res) => {
    const files = await listFiles();
    res.set('Cache-Control', 'no-store').json({ dir: DIR, found: !!files, files: (files || []).map((f) => ({ file: f.file, mtime: f.mtime, name: f.file.replace(/\.json$/i, '') })), accounts: status });
  });
  app.post('/api/gesync/run', async (req, res) => { await run(); res.json({ ok: true, accounts: status }); });
  return { run };
}
