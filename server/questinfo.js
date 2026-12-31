// Quest helper: per wiki-pagina uit een quest guide de plek, het plaatje, het soort (NPC, item, monster, plek) en bij monsters hun kracht.
//  /api/rs3/questinfo?pages=A|B en /api/osrs/questinfo   (hooguit 50 pagina's per keer)
import fs from 'node:fs/promises';
import path from 'node:path';
import { compactMonster } from './rs3wiki.js';

const TTL = 14 * 864e5, MAX = 12000;
const KINDS = [['infobox_monster', 'mon'], ['infobox_npc', 'npc'], ['infobox_item', 'item'], ['infobox_scenery', 'obj'], ['infobox_location', 'loc']];
const MON = "'page_name','version_anchor','combat_level','attack_style_text','melee_max_hit','magic_max_hit','ranged_max_hit','special_max_hit','weakness_text','susceptible_to'";
const esc = (s) => String(s).replace(/\\/g, '').replace(/'/g, "\\'");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const n1 = (v) => { const x = Number(Array.isArray(v) ? v[0] : v); return Number.isFinite(x) ? x : null; };

// Dichte punten samen (een NPC die heen en weer loopt is één plek); hooguit 24 plekken
export function spots(rows) {
  const out = [];
  for (const r of rows) {
    const p = [n1(r.x), n1(r.y), n1(r.plane) || 0, r.mapid == null ? -1 : n1(r.mapid)];
    if (p[0] == null || p[1] == null) continue;
    if (!out.some((q) => q[3] === p[3] && q[2] === p[2] && Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])) <= 12)) out.push(p);
    if (out.length >= 24) break;
  }
  return out;
}

// De OSRS-wiki heeft geen lijst met coördinaten. Daar staan de plekken en de kracht van monsters in de wikitekst van de pagina zelf.
const field = (box, name) => [...box.matchAll(new RegExp(`\\|\\s*${name}\\d*\\s*=([^\\n]*)`, 'gi'))].map((m) => m[1].trim()).filter(Boolean);
const nums = (l) => l.flatMap((s) => [...s.replace(/\[\[|\]\]/g, '').matchAll(/\d[\d,]*/g)].map((m) => Number(m[0].replace(/,/g, ''))));
export function readOsrsPage(title, text) {
  const w = String(text || ''), kind = w.match(/\{\{\s*Infobox (Monster|NPC|Item|Scenery|Location)\b/i)?.[1].toLowerCase() || null, rows = [];
  for (const m of w.matchAll(/\{\{\s*(?:Map|ObjectLocLine|LocLine|NPCLocLine|Maplink)\b([\s\S]*?)\}\}/gi)) {
    const b = m[1], g = (n) => b.match(new RegExp(`\\b${n}\\s*[=:]\\s*(-?\\d+)`, 'i'))?.[1], plane = g('plane') || 0, mapid = g('mapID') ?? -1, many = [...b.matchAll(/\bx\s*[:=]\s*(\d+)\s*[|,]\s*y\s*[:=]\s*(\d+)/gi)];
    if (many.length) { for (const [, x, y] of many) rows.push({ x, y, plane, mapid }); continue; }
    if (g('x') && g('y')) { rows.push({ x: g('x'), y: g('y'), plane, mapid }); continue; }
    // Een omtrek (polygon): het midden ervan
    const poly = [...b.matchAll(/\b(\d{4})\s*[:,]\s*(\d{4,5})\b/g)].map((q) => [Number(q[1]), Number(q[2])]);
    if (poly.length) { const mid = (i) => Math.round((Math.min(...poly.map((q) => q[i])) + Math.max(...poly.map((q) => q[i]))) / 2); rows.push({ x: mid(0), y: mid(1), plane, mapid }); }
  }
  const k = { monster: 'mon', npc: 'npc', item: 'item', scenery: 'obj', location: 'loc' }[kind] || null, out = { n: title, k, at: k === 'item' ? [] : spots(rows) }, box = k === 'mon' || /\{\{\s*Infobox Monster\b/i.test(w) ? w.slice(w.search(/\{\{\s*Infobox Monster\b/i)) : '';
  if (box) {
    const b = box.slice(0, box.search(/\n\}\}/) + 1 || 3000), st = field(b, 'attack style').join(' ').toLowerCase(), at = [/melee|stab|slash|crush/.test(st) && 'melee', /rang/.test(st) && 'ranged', /magic/.test(st) && 'magic'].filter(Boolean), hit = Math.max(0, ...nums(field(b, 'max hit'))), weak = [...new Set(field(b, 'elementalweaknesstype').map((x) => x.replace(/\W/g, '').toLowerCase()).filter((x) => x && x !== 'none'))];
    out.m = { lv: [...new Set(nums(field(b, 'combat')).filter(Boolean))].sort((x, y) => x - y), ...(at.length ? { at } : {}), ...(hit ? { hit } : {}), ...(weak.length ? { weak } : {}) };
  }
  return out;
}

export function setupQuestInfo({ app, wrap, UpstreamError, fetchCached, api, dataDir, game = 'rs3' }) {
  const file = path.join(dataDir, 'wikicache', `${game}-questinfo.json`);
  let mem = null, timer = null;
  const load = async () => {
    if (mem) return mem;
    let m; try { m = new Map(Object.entries(JSON.parse(await fs.readFile(file, 'utf8')))); } catch { m = new Map(); }
    return (mem ||= m);
  };
  const save = () => { clearTimeout(timer); timer = setTimeout(async () => {
    while (mem.size > MAX) mem.delete(mem.keys().next().value);
    try { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, JSON.stringify(Object.fromEntries(mem))); } catch { /* alleen in het geheugen */ }
  }, 1500); timer.unref?.(); };
  const get = (q) => fetchCached(`${api}?${new URLSearchParams({ format: 'json', formatversion: '2', ...q })}`, 6 * 3600e3);
  const bucket = async (name, sel, titles) => {
    const or = titles.length > 1 ? `bucket.Or(${titles.map((t) => `{'page_name','${esc(t)}'}`).join(',')})` : `'page_name','${esc(titles[0])}'`;
    const j = await get({ action: 'bucket', query: `bucket('${name}').select(${sel}).where(${or}).limit(5000).run()` });
    if (j?.error || !Array.isArray(j?.bucket)) throw new UpstreamError(502, 'De wiki gaf geen gegevens over deze quest');
    return j.bucket;
  };

  async function fresh(names) {
    const q = await get({ action: 'query', titles: names.join('|'), redirects: '1', prop: game === 'rs3' ? 'pageimages' : 'pageimages|revisions', piprop: 'original|name', pilimit: '50', ...(game === 'rs3' ? {} : { rvprop: 'content', rvslots: 'main' }) });
    const step = new Map([...(q?.query?.normalized || []), ...(q?.query?.redirects || [])].map((r) => [r.from, r.to]));
    const real = (t) => { let x = t; for (let i = 0; i < 4 && step.has(x); i++) x = step.get(x); return x; };
    const page = new Map((q?.query?.pages || []).filter((p) => !p.missing && !p.invalid).map((p) => [p.title, p]));
    const titles = [...page.keys()], out = {};
    if (game !== 'rs3') {
      const img = (p) => { const f = p.pageimage?.replace(/_/g, ' '); return !f || / chathead\./i.test(f) ? { im: `${p.title}.png` } : { im: f, w: p.original?.width, h: p.original?.height }; };
      for (const t of titles) { const p = page.get(t); out[t] = { ...readOsrsPage(t, p.revisions?.[0]?.slots?.main?.content), ...(p.pageimage ? img(p) : {}) }; }
    } else if (titles.length) {
      const heads = titles.filter((t) => /_chathead\.\w+$/i.test(page.get(t).pageimage || ''));
      const [pts, full, ...kinds] = await Promise.all([
        bucket('coordinates', "'page_name','x','y','plane','mapid'", titles),
        heads.length ? get({ action: 'query', titles: heads.map((t) => `File:${t}.png`).join('|'), prop: 'imageinfo', iiprop: 'size' }) : null,
        ...KINDS.map(([b, k]) => bucket(b, k === 'mon' ? MON : "'page_name'", titles)),
      ]);
      const big = new Map((full?.query?.pages || []).filter((p) => p.imageinfo?.[0]).map((p) => [p.title.slice(5, -4), p.imageinfo[0]]));
      for (const t of titles) {
        const p = page.get(t), i = KINDS.findIndex((_, j) => kinds[j].some((r) => r.page_name === t)), b = big.get(t);
        const mon = kinds[0].filter((r) => r.page_name === t);
        out[t] = {
          n: t, k: i < 0 ? null : KINDS[i][1], at: spots(pts.filter((r) => r.page_name === t)),
          ...(b ? { im: `${t}.png`, w: b.width, h: b.height } : p.pageimage ? { im: p.pageimage.replace(/_/g, ' '), w: p.original?.width, h: p.original?.height } : {}),
          ...(mon.length ? { m: { lv: [...new Set(mon.map((r) => n1(r.combat_level)).filter(Boolean))].sort((x, y) => x - y), ...compactMonster(mon) } } : {}),
        };
      }
    }
    const now = Date.now();
    for (const n of names) mem.set(n, { t: now, d: out[real(n)] || out[real(cap(n))] || null });
    save();
  }

  app.get(`/api/${game}/questinfo`, wrap(async (req, res) => {
    const names = [...new Set(String(req.query.pages || '').split('|').map((s) => cap(s.trim())).filter((s) => s && s.length <= 160 && !/[<>[\]{}#\n]/.test(s)))].slice(0, 50);
    if (!names.length) throw new UpstreamError(400, 'Geen pagina\'s');
    const m = await load(), now = Date.now();
    const need = names.filter((n) => !m.has(n) || now - m.get(n).t > TTL);
    if (need.length) { try { await fresh(need); } catch (e) { if (need.every((n) => !m.has(n))) throw e; } }
    res.json({ pages: Object.fromEntries(names.filter((n) => m.get(n)?.d).map((n) => [n, m.get(n).d])) });
  }));
}
