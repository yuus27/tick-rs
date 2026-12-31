// Game-art voor het nieuwe ontwerp: een vaste lijst plaatjes van de RuneScape Wiki, één keer opgehaald en daarna van schijf.
//   GET /api/art/<sleutel>?w=480|960|1600   (alleen sleutels uit deze lijst; nooit een vrije bestandsnaam)
// De wiki geeft PNG's van vaak 2 tot 5 MB. Wij bewaren daar drie kleinere WebP's naast; lukt dat niet, dan gaat de PNG mee.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import { CLIPS } from './shared/actionbars.js';
import { SKILL_PLACES, OSRS_SKILL_PLACES } from './shared/skillplaces.js';
import { RS3_BOSSES } from './shared/rs3bosses.js';
import { OSRS_BOSSES } from './shared/osrsbosses.js';
import { BOSS_PLACES } from './shared/bossplaces.js';

const RS3 = 'https://runescape.wiki/images/', OSRS = 'https://oldschool.runescape.wiki/images/';
export const ART = {
  // Zonder account of levels: Lumbridge, waar iedereen begint. Anders de plek van je skill.
  'rs3-vandaag-start': [RS3, 'Lumbridge.png'], 'rs3-geld': [RS3, 'Grand_Exchange_(Varrock).png'], 'rs3-avontuur': [RS3, "War's_Retreat.png"], 'rs3-skills': [RS3, 'Max_Guild.png'],
  'osrs-vandaag': [OSRS, 'Prifddinas.png'], 'osrs-geld': [OSRS, 'Grand_Exchange.png'], 'osrs-avontuur': [OSRS, 'Darkmeyer.png'], 'osrs-skills': [OSRS, 'Farming_Guild.png'],
  'rs3-huis': [RS3, 'The_homestead_centre.png'],
  'osrs-held': [OSRS, 'TzKal-Zuk.png'],
  ...Object.fromEntries(RS3_BOSSES.map((b) => [`rs3-boss-${b.key}`, [RS3, b.img]])),
  ...Object.fromEntries(Object.entries(BOSS_PLACES).map(([k, [img]]) => [`rs3-bossplek-${k}`, [RS3, img]])),
  ...Object.fromEntries(OSRS_BOSSES.flatMap((b) => [[`osrs-boss-${b.key}`, [OSRS, b.img]], [`osrs-bossplek-${b.key}`, [OSRS, b.place[0]]]])),
  ...Object.fromEntries(Object.entries(OSRS_SKILL_PLACES).flatMap(([s, p]) => [[`osrs-skill-${s.toLowerCase()}`, [OSRS, p.img]], ...(p.fig ? [[`osrs-figuur-${s.toLowerCase()}`, [OSRS, p.fig]]] : [])])),
  ...Object.fromEntries(Object.entries(SKILL_PLACES).flatMap(([s, p]) => [[`rs3-skill-${s.toLowerCase()}`, [RS3, p.img]], ...(p.fig ? [[`rs3-figuur-${s.toLowerCase()}`, [RS3, p.fig]]] : [])])),
};
const MAX = 12 * 1024 * 1024;
const isPng = (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

export const WIDTHS = [480, 960, 1600];
const MAX_PIXELS = 40e6; // groter past niet netjes in het geheugen van de omzetter
const pixels = (b) => (b.length > 24 ? b.readUInt32BE(16) * b.readUInt32BE(20) : 0);
const PATIENCE = 2500; // zo lang mag een plaatje op het verkleinen wachten; daarna gaat de PNG alvast

// Op een pc met genoeg kernen werken er een paar tegelijk; elk plaatje gaat naar wie het minst te doen heeft
export function makeShrinker(size = Math.min(3, Math.max(1, Math.floor(os.cpus().length / 2))), file) {
  const pool = Array.from({ length: size }, () => ({ busy: 0, run: oneShrinker(file) }));
  return (buf, opt) => { const p = pool.reduce((a, b) => (b.busy < a.busy ? b : a)); p.busy++; return p.run(buf, opt).finally(() => { p.busy--; }); };
}

// Eén werker, om de beurt. Na een minuut niets te doen gaat hij weer uit het geheugen.
function oneShrinker(file = new URL('./artworker.js', import.meta.url)) {
  let worker = null, idle = null, n = 0;
  const open = new Map();
  const fail = (e) => { for (const j of open.values()) j.no(e); open.clear(); worker = null; };
  const start = () => {
    const w = new Worker(file);
    w.on('message', (m) => { const j = open.get(m.id); open.delete(m.id); if (m.error) j?.no(new Error(m.error)); else j?.ok(m.out); if (!open.size) { w.unref(); idle = setTimeout(() => { if (worker === w) { worker = null; w.terminate(); } }, 60e3); idle.unref(); } });
    w.on('error', (e) => { if (worker === w) fail(e); });
    w.on('exit', () => { if (worker === w) fail(new Error('omzetter gestopt')); });
    return w;
  };
  return (buf, opt = {}) => new Promise((ok, no) => { clearTimeout(idle); worker ||= start(); const id = ++n; open.set(id, { ok, no }); worker.ref(); worker.postMessage({ id, buf, widths: WIDTHS, ...opt }); });
}

export function setupArt({ app, wrap, UpstreamError, dataDir, userAgent, fetchImpl = fetch, shrink = makeShrinker(), patience = PATIENCE, warm = 20e3 }) {
  const dir = path.join(dataDir, 'art');
  const busy = new Map();
  const load = async (key) => {
    const file = path.join(dir, `${key}.png`);
    try { const b = await fs.readFile(file); if (isPng(b)) return b; } catch { /* nog niet bewaard */ }
    const [base, name] = ART[key];
    let res;
    try { res = await fetchImpl(base + encodeURIComponent(name.replace(/ /g, '_')), { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(30000) }); } catch { throw new UpstreamError(502, 'De wiki is niet bereikbaar'); }
    if (!res.ok) throw new UpstreamError(502, `Wiki gaf ${res.status}`);
    const b = Buffer.from(await res.arrayBuffer());
    if (!isPng(b) || b.length > MAX) throw new UpstreamError(502, 'Geen bruikbaar plaatje');
    try { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(`${file}.tmp`, b); await fs.rename(`${file}.tmp`, file); } catch { /* dan volgende keer opnieuw */ }
    return b;
  };
  const small = (key, w) => path.join(dir, `${key}-${w}.webp`);
  const shrinking = new Map(), hopeless = new Set();
  const makeSmall = async (key, png) => {
    const px = pixels(png);
    if (!px || px > MAX_PIXELS) throw new Error('niet te verkleinen');
    const out = await shrink(png);
    for (const w of WIDTHS) { const f = small(key, w); await fs.writeFile(`${f}.tmp`, out[w]); await fs.rename(`${f}.tmp`, f); }
    return out;
  };
  const once = (map, key, fn) => { if (!map.has(key)) map.set(key, fn().finally(() => map.delete(key))); return map.get(key); };
  const later = (ms) => new Promise((r) => { setTimeout(r, ms).unref?.(); });

  // Beelden die al op schijf staan alvast verkleinen, één voor één en pas als tick. rustig draait
  const catchUp = async () => {
    let files = [];
    try { files = await fs.readdir(dir); } catch { return; }
    const have = new Set(files);
    for (const key of Object.keys(ART)) {
      if (!have.has(`${key}.png`) || WIDTHS.every((w) => have.has(`${key}-${w}.webp`)) || hopeless.has(key)) continue;
      try { const png = await load(key); await once(shrinking, key, () => makeSmall(key, png)); } catch { hopeless.add(key); }
    }
  };
  if (warm) setTimeout(() => catchUp().catch(() => {}), warm).unref?.();

  // Opnames van abilities voor de pagina Action bars: GET /api/clip/<naam>. Eén keer ophalen en klein maken, daarna van schijf.
  const clips = new Map(), noClip = new Map();
  const clipFile = (slug) => path.join(dir, `clip-${slug}.webp`);
  const makeClip = async (slug) => {
    let res;
    try { res = await fetchImpl(`${RS3}${encodeURIComponent(CLIPS[slug].replace(/:/g, '-').replace(/ /g, '_'))}.gif`, { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(60000) }); } catch { throw new UpstreamError(502, 'De wiki is niet bereikbaar'); }
    if (!res.ok) throw new UpstreamError(502, `Wiki gaf ${res.status}`);
    const b = Buffer.from(await res.arrayBuffer());
    if (b.length > 20 * 1024 * 1024 || b.subarray(0, 3).toString() !== 'GIF') throw new UpstreamError(502, 'Geen bruikbare opname');
    let out;
    try { out = Buffer.from((await shrink(b, { clip: true })).clip); } catch { throw new UpstreamError(502, 'Opname niet leesbaar'); }
    try { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(`${clipFile(slug)}.tmp`, out); await fs.rename(`${clipFile(slug)}.tmp`, clipFile(slug)); } catch { /* dan volgende keer opnieuw */ }
    return out;
  };
  app.get('/api/clip/:slug', wrap(async (req, res) => {
    const { slug } = req.params;
    if (!Object.hasOwn(CLIPS, slug)) throw new UpstreamError(404, 'Onbekende opname');
    const send = (b) => res.set({ 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=604800', 'X-Content-Type-Options': 'nosniff' }).send(b);
    try { return send(await fs.readFile(clipFile(slug))); } catch { /* nog niet gemaakt */ }
    if (noClip.get(slug) > Date.now()) throw new UpstreamError(502, 'Opname is er even niet');
    try { return send(await once(clips, slug, () => makeClip(slug))); } catch (e) { noClip.set(slug, Date.now() + 10 * 60e3); throw e; }
  }));

  app.get('/api/art/:key', wrap(async (req, res) => {
    const key = req.params.key, w = req.query?.w === undefined ? WIDTHS.at(-1) : Number(req.query.w);
    if (!Object.hasOwn(ART, key)) throw new UpstreamError(404, 'Onbekend plaatje');
    if (!WIDTHS.includes(w)) throw new UpstreamError(400, 'Onbekende breedte');
    const send = (type, body, cache = 'private, max-age=604800') => res.set({ 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' }).send(body);
    try { return send('image/webp', await fs.readFile(small(key, w))); } catch { /* nog niet verkleind */ }
    const png = await once(busy, key, () => load(key));
    if (hopeless.has(key)) return send('image/png', png);
    const job = once(shrinking, key, () => makeSmall(key, png)).catch(() => { hopeless.add(key); return null; });
    const out = await Promise.race([job, later(patience)]);
    if (out) return send('image/webp', Buffer.from(out[w]));
    // Duurt het te lang, dan niet laten bewaren: de volgende keer staat de kleine versie klaar
    return send('image/png', png, hopeless.has(key) ? undefined : 'no-store');
  }));
}
