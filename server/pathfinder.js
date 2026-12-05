// Echte routeplanner voor OSRS: lopen over de botsingskaart van de game, plus deuren, trappen, agility-shortcuts,
// boten, mijnkarren, spirit trees, fairy rings en teleports, met hun eisen.
// Data: de RuneLite-plugin "Shortest Path" (github.com/Skretzo/shortest-path, BSD 2-Clause), in data/pathfinding.
//
// Kosten in halve game-ticks: één tegel rennen = 1 (je rent 2 tegels per tick), een verbinding = duur × 2.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const NETWORK = { 'fairy_rings.tsv': 'Fairy ring', 'gnome_gliders.tsv': 'Gnome glider', 'hot_air_balloons.tsv': 'Luchtballon', 'magic_mushtrees.tsv': 'Magic mushtree', 'quetzals.tsv': 'Quetzal', 'spirit_trees.tsv': 'Spirit tree' };
const TELEPORT_FILES = { 'teleportation_spells.tsv': 'spell', 'teleportation_spells_home.tsv': 'home', 'teleportation_items.tsv': 'item', 'teleportation_minigames.tsv': 'minigame', 'quetzal_whistle.tsv': 'item' };
const KIND = {
  'transports.tsv': 'door', 'agility_shortcuts.tsv': 'shortcut', 'boats.tsv': 'boat', 'canoes.tsv': 'canoe', 'charter_ships.tsv': 'boat', 'ships.tsv': 'boat',
  'magic_carpets.tsv': 'carpet', 'minecarts.tsv': 'minecart', 'teleportation_levers.tsv': 'lever', 'teleportation_portals.tsv': 'portal', 'wilderness_obelisks.tsv': 'obelisk',
};
const SPELLBOOK_VARBIT = 4070;
export const SPELLBOOKS = { standard: 0, ancient: 1, lunar: 2, arceuus: 3 };

// x < 16384, y < 16384, plane < 4
const pack = (x, y, z) => x + y * 16384 + z * 268435456;
const unpack = (n) => [n % 16384, Math.floor(n / 16384) % 16384, Math.floor(n / 268435456)];
const parsePoint = (s) => { const p = String(s || '').trim().split(/\s+/).map(Number); return p.length === 3 && p.every(Number.isFinite) ? p : null; };

// ---------- botsingskaart (zip met per regio een bitset: (z·4096 + y·64 + x)·4 + vlag) ----------
function readZip(buf) {
  const out = new Map();
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Geen geldige zip');
  const n = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let k = 0; k < n; k++) {
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), comLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const lName = buf.readUInt16LE(local + 26), lExtra = buf.readUInt16LE(local + 28);
    const data = buf.subarray(local + 30 + lName + lExtra, local + 30 + lName + lExtra + csize);
    out.set(name, method === 8 ? zlib.inflateRawSync(data) : Buffer.from(data));
    p += 46 + nameLen + extraLen + comLen;
  }
  return out;
}

class Collision {
  constructor(entries) {
    this.regions = new Map();
    for (const [name, data] of entries) {
      const [rx, ry] = name.split('_').map(Number);
      if (Number.isFinite(rx) && Number.isFinite(ry)) this.regions.set(rx * 1024 + ry, data);
    }
  }
  flag(x, y, z, f) {
    const r = this.regions.get((x >> 6) * 1024 + (y >> 6));
    if (!r) return false;
    const bit = ((z * 4096) + ((y & 63) * 64) + (x & 63)) * 4 + f;
    const byte = bit >> 3;
    return byte < r.length && ((r[byte] >> (bit & 7)) & 1) === 1;
  }
  n(x, y, z) { return this.flag(x, y, z, 0); }
  e(x, y, z) { return this.flag(x, y, z, 1); }
  s(x, y, z) { return this.n(x, y - 1, z); }
  w(x, y, z) { return this.e(x - 1, y, z); }
  blocked(x, y, z) { return !this.n(x, y, z) && !this.s(x, y, z) && !this.e(x, y, z) && !this.w(x, y, z); }
  // Buren te voet (8 richtingen; schuin alleen als beide rechte stappen ernaast ook kunnen)
  walk(x, y, z, push) {
    const N = this.n(x, y, z), E = this.e(x, y, z), S = this.s(x, y, z), W = this.w(x, y, z);
    if (N) push(x, y + 1, z);
    if (E) push(x + 1, y, z);
    if (S) push(x, y - 1, z);
    if (W) push(x - 1, y, z);
    if (N && E && this.e(x, y + 1, z) && this.n(x + 1, y, z)) push(x + 1, y + 1, z);
    if (N && W && this.w(x, y + 1, z) && this.n(x - 1, y, z)) push(x - 1, y + 1, z);
    if (S && E && this.e(x, y - 1, z) && this.s(x + 1, y, z)) push(x + 1, y - 1, z);
    if (S && W && this.w(x, y - 1, z) && this.s(x - 1, y, z)) push(x - 1, y - 1, z);
  }
}

// ---------- verbindingen ----------
function parseReq(cols, get) {
  const req = {};
  const sk = get('Skills');
  if (sk) req.skills = sk.split(';').map((s) => s.trim().match(/^(\d+)\s+(.+)$/)).filter(Boolean).map((m) => ({ level: +m[1], skill: m[2].trim() }));
  const q = get('Quests');
  if (q) req.quests = q.split(';').map((s) => s.trim()).filter(Boolean);
  const it = get('Items');
  if (it) req.items = it;
  const vb = get('Varbits');
  if (vb) {
    const parts = vb.split(';').map((x) => x.trim()).filter(Boolean);
    for (const part of parts) {
      const m = part.match(new RegExp(`^${SPELLBOOK_VARBIT}=(\\d)$`));
      if (m) req.spellbook = +m[1];
      else req.unknown = true; // voortgang die tick. niet kan zien (diary, ontgrendeld, quest-stap…)
    }
  }
  // VarPlayers bij home teleports zijn alleen de wachttijd; elders onbekende voortgang
  if (get('VarPlayers') && !cols.__home) req.unknown = true;
  return req;
}

function loadTransports(dir) {
  const edges = new Map(); // van-tegel → [{to, cost, name, kind, req}]
  const teleports = []; // [{to, cost, name, kind, req}]
  const add = (from, e) => { const k = pack(...from); (edges.get(k) || edges.set(k, []).get(k)).push(e); };
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.tsv') && !f.startsWith('dest_'))) {
    const lines = fs.readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/);
    const header = lines[0].replace(/^#\s*/, '').split('\t').map((h) => h.trim());
    const idx = Object.fromEntries(header.map((h, i) => [h, i]));
    const rows = [];
    for (const line of lines.slice(1)) {
      if (!line.trim() || line.startsWith('#')) continue;
      const c = line.split('\t');
      const get = (name) => (idx[name] != null ? String(c[idx[name]] || '').trim() : '');
      c.__home = file.startsWith('teleportation_spells_home');
      const req = parseReq(c, get);
      const dur = Math.max(1, Number(get('Duration')) || 1);
      const label = get('Display info') || get('menuOption menuTarget objectID').replace(/\s+\d+$/, '');
      rows.push({ from: parsePoint(get('Origin')), to: parsePoint(get('Destination')), dur, label, info: get('Display info').replace(/^\d+:\s*/, ''), req });
    }
    if (TELEPORT_FILES[file]) {
      for (const r of rows) if (r.to) teleports.push({ to: pack(...r.to), cost: r.dur * 2, name: r.label, kind: TELEPORT_FILES[file], req: r.req });
    } else if (NETWORK[file]) {
      // Netwerk: elke halte kan naar elke andere halte. Haltes = groepjes tegels dicht bij elkaar.
      const stations = [];
      for (const r of rows.filter((x) => x.from && !x.to)) {
        let st = stations.find((s) => s.p[2] === r.from[2] && Math.max(Math.abs(s.p[0] - r.from[0]), Math.abs(s.p[1] - r.from[1])) <= 7);
        if (!st) stations.push(st = { p: r.from, tiles: [], req: r.req, dur: r.dur, label: r.info });
        st.tiles.push(r.from);
      }
      for (const a of stations) for (const b of stations) {
        if (a === b) continue;
        for (const t of a.tiles) add(t, { to: pack(...b.p), cost: a.dur * 2, name: `${NETWORK[file]}${b.label ? `: ${b.label}` : ''}`, kind: 'network', req: { ...b.req } });
      }
      for (const r of rows.filter((x) => x.from && x.to)) add(r.from, { to: pack(...r.to), cost: r.dur * 2, name: r.label || NETWORK[file], kind: 'network', req: r.req });
    } else {
      for (const r of rows) if (r.from && r.to) add(r.from, { to: pack(...r.to), cost: r.dur * 2, name: r.label, kind: KIND[file] || 'door', req: r.req });
    }
  }
  return { edges, teleports };
}

function loadDest(dir, file) {
  try {
    return fs.readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'))
      .map((l) => { const c = l.split('\t'); const p = parsePoint(c[0]); return p ? { p, name: (c[1] || '').trim() } : null; }).filter(Boolean);
  } catch { return []; }
}

// ---------- eisen ----------
// ctx: { levels: {Magic: 55}, quests: Set(lowercase namen) | null (onbekend), spellbook: 0..3, items: true/false }
function allowed(e, ctx) {
  const r = e.req || {};
  for (const s of r.skills || []) { const have = ctx.levels[s.skill]; if (have != null && have < s.level) return false; }
  if (ctx.quests) for (const q of r.quests || []) if (!ctx.quests.has(q.toLowerCase())) return false;
  if (r.spellbook != null && r.spellbook !== ctx.spellbook) return false;
  if (r.unknown && !ctx.optimistic) return false;
  // Voorwerpen: teleport-voorwerpen alleen als je die meeneemt; munten (bv. een boot) mag altijd
  // (runen voor spells rekenen we als aanwezig)
  if (r.items && e.kind !== 'spell' && e.kind !== 'home' && !/^\s*COINS[=>]/.test(r.items) && !ctx.items) return false;
  if (e.kind === 'item' && !ctx.items) return false;
  return true;
}

// ---------- zoeken (Dijkstra met een binaire heap) ----------
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(cost, node) {
    const k = this.k, v = this.v;
    let i = k.length; k.push(cost); v.push(node);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= cost) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = cost; v[i] = node;
  }
  pop() {
    const k = this.k, v = this.v;
    const topK = k[0], topV = v[0];
    const lk = k.pop(), lv = v.pop();
    if (k.length) {
      let i = 0; const n = k.length;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= lk) break;
        k[i] = k[c]; v[i] = v[c]; i = c;
      }
      k[i] = lk; v[i] = lv;
    }
    return [topK, topV];
  }
}

export function createPathfinder(dir) {
  let state = null;
  const load = () => {
    if (state) return state;
    const t0 = Date.now();
    const coll = new Collision(readZip(fs.readFileSync(path.join(dir, 'collision-map.zip'))));
    const tr = loadTransports(dir);
    state = { coll, ...tr, dest: { bank: loadDest(dir, 'dest_bank.tsv'), altar: loadDest(dir, 'dest_altar.tsv') }, loadMs: Date.now() - t0 };
    return state;
  };

  // from: [x,y,z] of null · goals: lijst van [x,y,z] · ctx: zie allowed()
  function search({ from, goals, ctx, teleports = true, maxNodes = 2_500_000 }) {
    const { coll, edges, teleports: tps } = load();
    const goalSet = new Set();
    for (const g of goals) {
      const [x, y, z] = g;
      // Een doel op een geblokkeerde tegel (bv. een rots of een NPC-balie): de tegels eromheen tellen ook
      if (coll.blocked(x, y, z)) { for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) goalSet.add(pack(x + dx, y + dy, z)); }
      else goalSet.add(pack(x, y, z));
    }
    const dist = new Map();
    const prev = new Map(); // node → [vorige node of -1, verbinding of null]
    const heap = new Heap();
    const START = -1;
    const relax = (node, cost, from_, via) => {
      const d = dist.get(node);
      if (d != null && d <= cost) return;
      dist.set(node, cost); prev.set(node, [from_, via]); heap.push(cost, node);
    };
    if (from) relax(pack(...from), 0, START, null);
    if (teleports) for (const t of tps) if (allowed(t, ctx)) relax(t.to, t.cost, START, t);
    let found = null, visited = 0;
    while (heap.size) {
      const [cost, node] = heap.pop();
      if (cost > dist.get(node)) continue;
      if (goalSet.has(node)) { found = node; break; }
      if (++visited > maxNodes) break;
      const [x, y, z] = unpack(node);
      coll.walk(x, y, z, (nx, ny, nz) => relax(pack(nx, ny, nz), cost + 1, node, null));
      const out = edges.get(node);
      if (out) for (const e of out) if (allowed(e, ctx)) relax(e.to, cost + e.cost, node, e);
    }
    if (found == null) return null;
    // Pad terugvolgen en in stappen opdelen
    const chain = [];
    for (let n = found; n !== START;) { const [p, via] = prev.get(n); chain.push({ n, via }); n = p; }
    chain.reverse();
    const steps = [];
    let walk = null;
    for (const { n, via } of chain) {
      const p = unpack(n);
      if (via) {
        if (walk) { steps.push(walk); walk = null; }
        steps.push({ kind: via.kind, name: via.name, to: p, secs: Math.round(via.cost * 0.3), req: via.req, teleport: !!TELEPORT_KINDS.has(via.kind) && steps.length === 0 });
        walk = { kind: 'walk', tiles: [p], secs: 0 };
      } else {
        if (!walk) walk = { kind: 'walk', tiles: [], secs: 0 };
        walk.tiles.push(p);
      }
    }
    if (walk && walk.tiles.length > 1) steps.push(walk);
    for (const s of steps) if (s.kind === 'walk') { s.secs = Math.round((s.tiles.length - 1) * 0.3); s.length = s.tiles.length - 1; s.tiles = simplify(s.tiles); }
    const total = dist.get(found);
    return { secs: Math.round(total * 0.3), steps: steps.filter((s) => s.kind !== 'walk' || s.length > 0), visited, end: unpack(found) };
  }

  return {
    load,
    search,
    ready: () => !!state,
    stats: () => (state ? { regions: state.coll.regions.size, teleports: state.teleports.length, links: [...state.edges.values()].reduce((a, b) => a + b.length, 0), loadMs: state.loadMs } : null),
    nearest(kind) { return load().dest[kind] || []; },
  };
}
const TELEPORT_KINDS = new Set(['spell', 'home', 'item', 'minigame']);

// Alleen de knikpunten van een looppad bewaren (genoeg om te tekenen)
function simplify(tiles) {
  if (tiles.length <= 2) return tiles;
  const out = [tiles[0]];
  for (let i = 1; i < tiles.length - 1; i++) {
    const a = out[out.length - 1], b = tiles[i], c = tiles[i + 1];
    const d1 = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], d2 = [Math.sign(c[0] - b[0]), Math.sign(c[1] - b[1])];
    if (d1[0] !== d2[0] || d1[1] !== d2[1] || b[2] !== a[2]) out.push(b);
  }
  out.push(tiles[tiles.length - 1]);
  return out;
}
