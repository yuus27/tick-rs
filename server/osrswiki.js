// OSRS-datasets van de Old School RuneScape Wiki, in dezelfde vorm als die van RS3 (rs3wiki.js), zodat dezelfde pagina's ermee werken:
//   /api/osrs/data/quests    quests met XP-beloning, eisen, vereiste quests, quest points en plaatje
//   /api/osrs/data/recipes   recepten (skill, level, XP, grondstoffen, product)
//   /api/osrs/data/updates   de laatste game-updates
// tick. bewaart ze op schijf en ververst ze op de achtergrond (na 3 dagen).
import fs from 'node:fs/promises';
import path from 'node:path';
import { compactUpdate } from './rs3wiki.js';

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

export function setupOsrsWiki({ app, wrap, UpstreamError, api, dataDir, userAgent, fetchImpl = fetch }) {
  const dir = path.join(dataDir, 'wikicache'), mem = new Map(), file = (n) => path.join(dir, `osrs-${n}-v1.json`);
  const getJson = async (url) => {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 30000);
    try { const r = await fetchImpl(url, { headers: { 'User-Agent': userAgent, Accept: 'application/json' }, signal: ctrl.signal }); if (!r.ok) throw new UpstreamError(r.status, `Wiki gaf ${r.status}`); return await r.json(); } catch (e) { throw e instanceof UpstreamError ? e : new UpstreamError(502, 'De wiki is niet bereikbaar'); } finally { clearTimeout(t); }
  };
  const bucket = async (q) => { const j = await getJson(`${api}?action=bucket&format=json&query=${encodeURIComponent(q)}`); if (j?.error) throw new UpstreamError(502, `Wiki-bucket: ${String(typeof j.error === 'string' ? j.error : JSON.stringify(j.error)).slice(0, 140)}`); return arr(j?.bucket); };
  const all = async (q) => { const rows = []; for (let off = 0; off < 400000; off += PAGE) { const b = await bucket(`${q}.limit(${PAGE}).offset(${off}).run()`); rows.push(...b); if (b.length < PAGE) break; } return rows; };
  const query = (extra) => getJson(`${api}?action=query&format=json&formatversion=2&${extra}`), html = async (p) => (await getJson(`${api}?action=parse&format=json&formatversion=2&prop=text&redirects=1&page=${encodeURIComponent(p)}`))?.parse?.text || '';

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
