// OSRS-datasets van de Old School RuneScape Wiki, in dezelfde vorm als die van RS3 (rs3wiki.js), zodat dezelfde pagina's ermee werken:
//   /api/osrs/data/quests    quests met XP-beloning, eisen, vereiste quests, quest points en plaatje
//   /api/osrs/data/recipes   recepten (skill, level, XP, grondstoffen, product)
//   /api/osrs/data/updates   de laatste game-updates
//   /api/osrs/data/bosses    drops per boss met kans en hoeveelheid
//   /api/osrs/data/prep      kracht, aangeraden gear en collection log per boss, en de levels die je voor die gear nodig hebt
//   /api/osrs/data/combat    alle Combat Achievements
// tick. bewaart ze op schijf en ververst ze op de achtergrond (na 3 dagen).
import fs from 'node:fs/promises';
import path from 'node:path';
import { compactUpdate } from './rs3wiki.js';
import { linksOf, parseReqs as itemReqs } from './gear.js';
import { compactOldClue, hotSpots } from './shared/osrsclues.js';
import { OSRS_BOSSES, osrsLog } from './shared/osrsbosses.js';

const TTL = 3 * 24 * 3600e3, PAGE = 5000;
const num = (v) => { const n = Number(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
const parse = (s) => { try { return typeof s === 'string' ? JSON.parse(s) : s || null; } catch { return null; } };
const arr = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);
const plain = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&#\d+;|&\w+;/g, ' ').replace(/\s+/g, ' ').trim();
const cap = (s) => { const t = String(s || '').trim(); return t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : ''; };

// ---------- tabellen uit de wiki-pagina ----------
// Alle rijen met hun kopje: { h: kop, id: data-rowid of eerste link, c: [cellen als tekst], head: [koppen] }
export function rowsOf(html) {
  const out = []; let h = '', head = [];
  for (const m of String(html || '').matchAll(/<h([23])[^>]*>([\s\S]*?)<\/h\1>|<tr([^>]*)>([\s\S]*?)<\/tr>/g)) {
    if (m[1]) { h = plain(m[2]).replace(/\[.*$/, '').trim(); head = []; continue; }
    const cells = [...m[4].matchAll(/<t([hd])[^>]*>([\s\S]*?)<\/t\1>/g)];
    if (!cells.length) continue;
    if (cells.every((c) => c[1] === 'h')) { head = cells.map((c) => plain(c[2]).toLowerCase()); continue; }
    const id = m[3].match(/data-rowid="([^"]+)"/)?.[1] || m[4].match(/<a [^>]*title="([^"]+)"/)?.[1] || '';
    out.push({ h, id: plain(id), c: cells.map((c) => plain(c[2])), head });
  }
  return out;
}

// Vereiste quests en skills uit Module:Questreq/data
export function parseReqs(lua) {
  const out = {}, un = (s) => s.replace(/\\(['"])/g, '$1');
  for (const block of String(lua || '').split(/\n\s{4}\[(?=['"])/).slice(1)) {
    const name = block.match(/^(['"])((?:\\.|(?!\1).)+)\1\]/)?.[2]; if (!name) continue;
    const q = [], lv = {}, qs = block.match(/\[['"]quests['"]\]\s*=\s*\{([\s\S]*?)\}/)?.[1] || ''; let rqp = 0;
    for (const [, , v] of qs.matchAll(/(['"])((?:\\.|(?!\1).)+)\1/g)) { const part = /^(Started|Partial):/.test(v), n = un(v).replace(/^(Started|Partial|Full):/, ''); if (!q.some((x) => x.n === n)) q.push({ n, ...(part ? { part: 1 } : {}) }); }
    for (const [, , s, l] of block.matchAll(/\{\s*(['"])((?:\\.|(?!\1).)+)\1\s*,\s*(\d+)/g)) { if (/^quest points?$/i.test(s)) rqp = +l; else if (/^[A-Z][a-z]+$/.test(s) && !/^(Kudos|Combat)$/.test(s)) lv[s] = +l; }
    out[un(name)] = { q, lv, rqp };
  }
  return out;
}
// Nieuwe quests staan nog niet in die module: dan uit de eisen op hun eigen pagina
export function reqsFromText(text, names) {
  const q = [], lv = {}; let rqp = 0;
  for (const [, s, l] of String(text || '').matchAll(/data-skill=\\?"([^"\\]+)\\?"\s+data-level=\\?"(\d+)/g)) { if (/quest points?/i.test(s)) rqp = Math.max(rqp, +l); else if (!/^combat/i.test(s)) lv[cap(s)] = Math.max(lv[cap(s)] || 0, +l); }
  for (const [, t] of String(text || '').matchAll(/\[\[([^\]|#]+)/g)) { const n = t.replace(/_/g, ' ').trim(); if (names.has(n) && !q.some((x) => x.n === n)) q.push({ n }); }
  return { q, lv, rqp };
}
const SKILLS = 'Attack|Strength|Defence|Hitpoints|Ranged|Prayer|Magic|Cooking|Woodcutting|Fletching|Fishing|Firemaking|Crafting|Smithing|Mining|Herblore|Agility|Thieving|Slayer|Farming|Runecraft|Hunter|Construction|Sailing'.split('|');
export function compactQuests({ rows, listHtml, xpHtml, reqs, images = {} }) {
  const by = new Map(); for (const r of rows) if (r.page_name && !by.has(r.page_name)) by.set(r.page_name, r);
  const list = rowsOf(listHtml).filter((r) => r.head.some((h) => /difficulty/.test(h))), names = new Set(list.map((r) => r.id)), xp = {}, ch = {};
  for (const r of rowsOf(xpHtml)) {
    const xi = r.head.findIndex((h) => /reward/.test(h) && /experience/.test(h)); if (xi < 0) continue; const v = Math.floor(num(r.c[xi]?.match(/[\d,.]+/)?.[0]) || 0); if (!v) continue;
    if (SKILLS.includes(r.h)) (xp[r.id] ||= {})[r.h] = Math.max(xp[r.id]?.[r.h] || 0, v); else if (/skill choice/i.test(r.h)) (ch[r.id] ||= []).push(['vrij', v]);
  }
  const out = [], seen = new Set();
  for (const r of list) {
    const n = r.id; if (!n || seen.has(n)) continue; seen.add(n);
    // Recipe for Disaster bestaat uit losse delen; het geheel telt niet nog eens mee
    if ([...names].some((x) => x.startsWith(`${n}/`))) continue;
    const at = (re) => { const i = r.head.findIndex((h) => re.test(h)); return i < 0 ? '' : r.c[i] || ''; }, b = by.get(n), R = reqs[n] || reqsFromText(b?.requirements, names);
    // Een kolom zonder kop is die met quest points; miniquests hebben er geen
    const qi = r.head.findIndex((h, i) => h === '' && i > 1), qp = qi < 0 ? 0 : num(r.c[qi]?.match(/\d+/)?.[0]) || 0;
    out.push({ n, len: at(/length/) || b?.official_length || '', df: at(/difficulty/), qp, xp: xp[n] || {}, lv: R.lv, ...(ch[n] ? { ch: ch[n] } : {}), ...(R.rqp ? { rqp: R.rqp } : {}), ...(R.q.length ? { q: R.q.filter((x) => x.n !== n && names.has(x.n)) } : {}), ...(images[n] ? { im: images[n] } : {}) });
  }
  return out;
}

export function compactRecipe(row) {
  const p = parse(row.production_json), o = p?.output?.name || (typeof p?.output === 'string' ? p.output : '') || row.page_name; if (!p || !o) return null;
  const sk = arr(p.skills).map((s) => [cap(s.name), num(s.level) || 1, num(s.experience) || 0]).filter((s) => s[0]), m = arr(p.materials).map((x) => [x.name, num(x.quantity) || 1]).filter((x) => x[0]), t = num(p.ticks);
  if (!sk.length && !m.length) return null;
  return { o, oq: num(p.output?.quantity) || 1, sk, m, ...(t ? { t } : {}), ...(p.facilities ? { f: plain(p.facilities) } : {}), ...(p.members ? { mem: 1 } : {}) };
}

// ---------- bosses ----------
// "1/5,000", "2 × 1/128", "~1/300", "Always" → kans per kill
export function chanceOf(r, rolls = 1) {
  const t = String(r || '').replace(/,/g, '').trim(); if (/^always$/i.test(t)) return 1;
  const m = t.match(/(?:(\d+)\s*[×x]\s*)?~?([\d.]+)\s*\/\s*([\d.]+)/); if (!m || !Number(m[3])) return null;
  return Math.min(1, (Number(m[1]) || 1) * (Number(m[2]) / Number(m[3])) * (rolls || 1));
}
const OTHER = /quest|awakened|deadman|league|beta|entry|hard mode|challenge|christmas/i;
// Een boss kan meer versies hebben (in de quest, awakened). De gewone versie met de meeste drops telt.
export function compactDrops(rows) {
  const by = new Map(); let unknown = 0;
  for (const r of rows) { const d = parse(r.drop_json); if (!d) continue; const v = String(d['Dropped from'] || r.page_name_sub || '').split('#')[1] || ''; if (!by.has(v)) by.set(v, []); by.get(v).push(d); }
  const vs = [...by].sort((a, b) => (OTHER.test(a[0]) && !/post-quest/i.test(a[0])) - (OTHER.test(b[0]) && !/post-quest/i.test(b[0])) || b[1].length - a[1].length), out = [];
  for (const d of vs[0]?.[1] || []) {
    const p = chanceOf(d.Rarity, num(d.Rolls) || 1), lo = num(d['Quantity Low']) || 1, hi = num(d['Quantity High']) || lo; if (p == null) { unknown++; continue; }
    const n = plain(d['Dropped item']).replace(/#.*$/, ''); if (n && !out.some((x) => x.n === n && x.p === p && x.lo === lo)) out.push({ n, p, q: (lo + hi) / 2, lo, hi });
  }
  return { drops: out, ...(unknown ? { unknown } : {}) };
}
// Stats uit de monster-infobox: soorten aanval, de gewone klap en de zwaarste bijzondere aanval
export function compactFoe(rows) {
  const r = [...rows].sort((a, b) => (OTHER.test(a.version_anchor || '') && !/post-quest/i.test(a.version_anchor)) - (OTHER.test(b.version_anchor || '') && !/post-quest/i.test(b.version_anchor)) || (b.combat_level || 0) - (a.combat_level || 0))[0]; if (!r) return null;
  const st = arr(r.attack_style).join(' ').toLowerCase(), at = [/melee|stab|slash|crush/.test(st) && 'melee', /rang/.test(st) && 'ranged', /magic/.test(st) && 'magic', /dragonfire/.test(st) && 'dragonfire'].filter(Boolean); let hit = 0, sp = 0;
  for (const h of arr(r.max_hit)) { const t = plain(h).replace(/'"`UNIQ.*$/, ''), v = Math.max(0, ...[...t.replace(/x\d+/g, '').matchAll(/\d+/g)].map((m) => Number(m[0])).filter((x) => x < 400)); if (/special|bomb|explosion|dragonfire|rockfall|shockwave|gaze|stomp|dash|smash|siphon|screech|blast|sacrifice|charge|meteor|whirl|knock|icicle|empowered/i.test(t)) sp = Math.max(sp, v); else hit = Math.max(hit, v); }
  return { at, ...(hit ? { hit } : {}), ...(sp > hit ? { sp } : {}), ...(arr(r.attribute).length ? { attr: arr(r.attribute) } : {}) };
}
// De collection log zoals hij in de game staat: { hoofdstuk: [items] }
export function logSections(html) {
  const out = {}; let cur = null;
  for (const m of String(html || '').matchAll(/<h([234])[^>]*>([\s\S]*?)<\/h\1>|<td[^>]*>([\s\S]*?)<\/td>/g)) {
    if (m[1]) { cur = plain(m[2]).replace(/\[.*$/, '').trim(); out[cur] = []; continue; }
    const t = cur && m[3].match(/title="([^"]+)"/)?.[1]; if (t && !out[cur].includes(plain(t))) out[cur].push(plain(t));
  }
  return out;
}
const styleOf = (s) => (/melee|dharok|stab|slash|crush/i.test(s) ? 'Melee' : /rang|crossbow|bowfa|chinchompa/i.test(s) ? 'Ranged' : /mag/i.test(s) ? 'Magic' : null);
// Een strategiepagina heeft vaak meer lijsten per stijl. De gewone gaat voor; een goedkope of lage lijst komt erachter als extra keuze.
const LOW = /low|budget|entry|learner|free|early|standard/i, ODD = /switch|tail|flinch|smuggle|special|diary|tank|phase 2|swarm|spiderling|clone|vanguard|nyloc|stat drain|weapon$|solo cooking|mining|punish|larva|flare/i;
export function compactSetups(rows) {
  const by = {};
  for (const r of rows) {
    const j = parse(r.json); if (!j) continue; const slots = {}, name = String(j.style || '');
    for (const [slot, tiers] of Object.entries(j['Recommended Equipment'] || {})) { const l = arr(tiers).map(linksOf).filter((t) => t.length); if (l.length) slots[slot === '2h' ? 'weapon' : slot] ||= l; }
    if (Object.keys(slots).length > 3) (by[styleOf(name) || 'Alle'] ||= []).push({ slots, o: (ODD.test(name) ? 2 : 0) + (LOW.test(name) ? 1 : 0) });
  }
  const out = {};
  for (const [s, l] of Object.entries(by)) {
    l.sort((a, b) => a.o - b.o); const first = l[0].slots, low = l.find((x) => x.o === 1)?.slots || {}, m = {};
    for (const k of new Set([...Object.keys(first), ...Object.keys(low)])) { const have = new Set((first[k] || []).flat()); m[k] = [...(first[k] || []), ...(low[k] || []).map((t) => t.filter((n) => !have.has(n))).filter((t) => t.length)]; }
    out[s] = m;
  }
  return out;
}

export function setupOsrsWiki({ app, wrap, UpstreamError, api, dataDir, userAgent, fetchImpl = fetch }) {
  const dir = path.join(dataDir, 'wikicache'), mem = new Map(), file = (n) => path.join(dir, `osrs-${n}-v1.json`);
  const getJson = async (url) => {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 30000);
    try { const r = await fetchImpl(url, { headers: { 'User-Agent': userAgent, Accept: 'application/json' }, signal: ctrl.signal }); if (!r.ok) throw new UpstreamError(r.status, `Wiki gaf ${r.status}`); return await r.json(); } catch (e) { throw e instanceof UpstreamError ? e : new UpstreamError(502, 'De wiki is niet bereikbaar'); } finally { clearTimeout(t); }
  };
  const bucket = async (q) => { const j = await getJson(`${api}?action=bucket&format=json&query=${encodeURIComponent(q)}`); if (j?.error) throw new UpstreamError(502, `Wiki-bucket: ${String(typeof j.error === 'string' ? j.error : JSON.stringify(j.error)).slice(0, 140)}`); return arr(j?.bucket); };
  const all = async (q) => { const rows = []; for (let off = 0; off < 400000; off += PAGE) { const b = await bucket(`${q}.limit(${PAGE}).offset(${off}).run()`); rows.push(...b); if (b.length < PAGE) break; } return rows; };
  const query = (extra) => getJson(`${api}?action=query&format=json&formatversion=2&${extra}`), html = async (p) => (await getJson(`${api}?action=parse&format=json&formatversion=2&prop=text&redirects=1&page=${encodeURIComponent(p)}`))?.parse?.text || '';

  const orOf = (l) => { const e = (t) => `{'page_name','${String(t).replace(/'/g, "\\'")}'}`; return l.length > 1 ? `bucket.Or(${l.map(e).join(',')})` : e(l[0]).slice(1, -1); };

  const builders = {
    quests: async () => {
      const [rows, listHtml, xpHtml, mod] = await Promise.all([all("bucket('quest').select('page_name','requirements','official_length')"), html('Quests/List'), html('Quest experience rewards'), query(`prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent('Module:Questreq/data')}`)]);
      const reqs = parseReqs(mod?.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content);
      // Zonder de vereiste quests zou de route dingen aanraden die je nog niet kunt doen
      if (Object.keys(reqs).length < 50) throw new UpstreamError(502, 'De vereiste quests konden niet worden gelezen');
      const names = [...new Set(rowsOf(listHtml).map((r) => r.id).filter(Boolean))], images = {};
      for (let i = 0; i < names.length; i += 50) for (const p of (await query(`prop=pageimages&piprop=name&pilimit=50&titles=${encodeURIComponent(names.slice(i, i + 50).join('|'))}`))?.query?.pages || []) if (p.pageimage) images[p.title] = p.pageimage;
      const quests = compactQuests({ rows, listHtml, xpHtml, reqs, images }); if (quests.length < 100) throw new UpstreamError(502, 'De questlijst kon niet worden gelezen');
      return { quests, gone: [] };
    },
    bosses: async () => {
      const pages = [...new Set(OSRS_BOSSES.map((b) => b.page.split('#')[0]))], rows = [];
      for (let i = 0; i < pages.length; i += 10) rows.push(...await all(`bucket('dropsline').select('page_name','page_name_sub','drop_json').where(${orOf(pages.slice(i, i + 10))})`));
      return { bosses: Object.fromEntries(OSRS_BOSSES.map((b) => [b.key, compactDrops(rows.filter((r) => r.page_name === b.page.split('#')[0]))])) };
    },
    prep: async () => {
      const mon = [...new Set(OSRS_BOSSES.flatMap((b) => [b.n, b.page]))].filter((p) => !p.includes('#')), foes = [], gear = [], strat = (b) => `${b.strat || b.n}/Strategies`;
      for (let i = 0; i < mon.length; i += 20) foes.push(...await all(`bucket('infobox_monster').select('page_name','version_anchor','combat_level','max_hit','attack_style','attribute').where(${orOf(mon.slice(i, i + 20))})`));
      const sp = [...new Set(OSRS_BOSSES.map(strat))];
      for (let i = 0; i < sp.length; i += 20) gear.push(...await all(`bucket('recommended_equipment').select('page_name','json').where(${orOf(sp.slice(i, i + 20))})`));
      const [src, page] = await Promise.all([all("bucket('collection_log_source').select('item_id','item_name')"), html('Collection log')]), ids = new Map(src.map((r) => [r.item_name, r.item_id])), log = logSections(page), pets = new Set(log['All Pets'] || []);
      const bosses = Object.fromEntries(OSRS_BOSSES.map((b) => [b.key, { mon: compactFoe(foes.filter((r) => r.page_name === b.n || r.page_name === b.page)), setups: compactSetups(gear.filter((r) => r.page_name === strat(b))), log: (log[osrsLog(b)] || []).map((n) => [n, b.raid ? 'de kist' : null, ids.get(n) || null, pets.has(n) ? 1 : 0]) }]));
      // Welke levels heb je nodig om het te dragen? Dat staat in de eerste zinnen van elke itempagina.
      const items = [...new Set(Object.values(bosses).flatMap((x) => Object.values(x.setups)).flatMap((x) => Object.values(x)).flat(2))], reqs = {};
      for (let i = 0; i < items.length; i += 40) {
        const c = await query(`redirects=1&prop=revisions&rvprop=content&rvslots=main&rvsection=0&titles=${encodeURIComponent(items.slice(i, i + 40).join('|'))}`), step = new Map([...(c?.query?.normalized || []), ...(c?.query?.redirects || [])].map((r) => [r.from, r.to])), text = new Map((c?.query?.pages || []).map((p) => [p.title, p.revisions?.[0]?.slots?.main?.content]));
        for (const n of items.slice(i, i + 40)) { let t = n; for (let k = 0; k < 4 && step.has(t); k++) t = step.get(t); const r = itemReqs(text.get(t)); if (Object.keys(r).length) reqs[n] = r; }
      }
      return { bosses, reqs };
    },
    clues: async () => {
      const titles = [], out = [];
      for (let next = '', i = 0; i < 12; i++) { const j = await query(`list=allpages&aplimit=500&apfilterredir=nonredirects&apprefix=${encodeURIComponent('Clue scroll (')}${next ? `&apcontinue=${encodeURIComponent(next)}` : ''}`); titles.push(...(j?.query?.allpages || []).map((p) => p.title)); next = j?.continue?.apcontinue; if (!next) break; }
      const list = titles.filter((t) => t.includes(') - '));
      for (let i = 0; i < list.length; i += 50) for (const p of (await query(`prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(list.slice(i, i + 50).join('|'))}`))?.query?.pages || []) { const c = compactOldClue(p.title, p.revisions?.[0]?.slots?.main?.content); if (c) out.push(c); }
      if (out.length < 300) throw new UpstreamError(502, 'De clues konden niet worden gelezen');
      const hot = await query(`prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent('Treasure Trails/Guide/Hot Cold/Beginner')}`);
      return { clues: [...out, ...hotSpots(hot?.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content)] };
    },
    combat: async () => ({ tasks: (await all("bucket('combat_achievement').select('id','name','monster','task','tier','type')")).filter((r) => r.name).map((r) => ({ id: r.id, n: plain(r.name), b: plain(r.monster) || null, t: plain(String(r.task || '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')), d: r.tier, k: r.type })) }),
    recipes: async () => ({ recipes: (await all("bucket('recipe').select('page_name','production_json')")).map(compactRecipe).filter(Boolean) }),
    updates: async () => {
      const rows = (await bucket("bucket('update').select('page_name','date').where('type','Game updates').orderBy('date','desc').limit(8).run()")).filter((r) => r.page_name); if (!rows.length) throw new UpstreamError(502, 'De game-updates konden niet worden gelezen');
      const c = await query(`prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(rows.map((r) => r.page_name).join('|'))}`), text = new Map((c?.query?.pages || []).map((p) => [p.title, p.revisions?.[0]?.slots?.main?.content]));
      return { updates: rows.map((r) => compactUpdate(r.page_name, r.date, text.get(r.page_name))) };
    },
  };
  const FRESH = { updates: 3 * 3600e3 };
  const refresh = (n) => {
    const cur = mem.get(n); if (cur?.pending) return cur.pending;
    const pending = builders[n]().then(async (data) => { const e = { savedAt: Date.now(), data }; mem.set(n, e); try { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(file(n), JSON.stringify(e)); } catch { /* alleen in het geheugen */ } return e; }).finally(() => { const e = mem.get(n); if (e?.pending === pending) delete e.pending; });
    mem.set(n, { ...(cur || {}), pending }); return pending;
  };
  async function dataset(n) {
    let e = mem.get(n);
    if (!e?.data) { try { const d = JSON.parse(await fs.readFile(file(n), 'utf8')); if (d?.data) { e = { ...(mem.get(n) || {}), ...d }; mem.set(n, e); } } catch { /* nog niet bewaard */ } }
    if (e?.data && FRESH[n] && Date.now() - e.savedAt > FRESH[n]) { try { return (await refresh(n)).data; } catch { return e.data; } }
    if (e?.data) { if (Date.now() - e.savedAt > TTL) refresh(n).catch(() => {}); return e.data; }
    return (await refresh(n)).data;
  }
  app.get('/api/osrs/data/:name', wrap(async (req, res) => {
    const n = req.params.name; if (!Object.hasOwn(builders, n)) throw new UpstreamError(404, 'Onbekende dataset');
    const data = await dataset(n); res.set('Cache-Control', 'no-store').json({ ...data, savedAt: mem.get(n)?.savedAt || null, source: 'Old School RuneScape Wiki' });
  }));
  return { dataset };
}
