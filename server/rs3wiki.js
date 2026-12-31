// RS3-datasets uit de gestructureerde data (Bucket) van de RuneScape Wiki:
//   /api/rs3/data/recipes      recepten (skill, level, XP, grondstoffen, product) voor kosten per XP
//   /api/rs3/data/gear         uitrusting met stats én herkomst (GE, zelf maken, drops, winkels, quests) en kosten per uur
//   /api/rs3/data/disassembly  wat items opleveren bij ontmantelen (Invention)
//   /api/rs3/data/arch         Archaeology: hotspots, artefacten en collecties
//   /api/rs3/data/clues        clue-stappen met oplossing en plek op de kaart
//   /api/rs3/data/ach          achievements met categorie, RuneScore en eisen
//   /api/rs3/data/quests       quests met XP-beloning, eisen, vereiste quests en plaatje (voor de quest-route)
//   /api/rs3/data/bosses       droptabel per boss van de ladder (kans, hoeveelheid)
//   /api/rs3/data/prep         per boss: hardste klappen, zwakte, advies van de wiki en de collection log
//   /api/rs3/data/updates      de laatste game-updates met datum, kopafbeelding en tekst
//   /api/rs3/data/titles       alle titles met kleur, plek voor of na je naam en waar ze vandaan komen
//   /api/rs3/data/spots        waar je grondstoffen vindt, per skill en soort, in groepjes
//   /api/rs3/slayer/<master>   de takenlijst van een Slayer master (gewicht, aantal, XP, eisen)
// De datasets zijn groot, dus tick. bewaart ze op schijf en ververst ze op de achtergrond (na 3 dagen).
import fs from 'node:fs/promises';
import path from 'node:path';
import { RS3_BOSSES } from './shared/rs3bosses.js';
import { BOSS_PREP } from './shared/bossprep.js';
import { SKILL_SPOTS } from './shared/skillspots.js';
import { SLAYER_MASTERS, parseSlayerTable } from './shared/rs3slayer.js';

const TTL = 3 * 24 * 3600e3;
const PAGE = 5000;
const esc = (s) => String(s).replace(/\\/g, '').replace(/'/g, "\\'");
const num = (v) => { const n = Number(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
const has = (v) => v !== undefined && v !== null; // bucket-boolean: aanwezig = waar
const parse = (s) => { try { return typeof s === 'string' ? JSON.parse(s) : s || null; } catch { return null; } };
const arr = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);
// Een bronnoot van de wiki ([<span class="fact-text"…) hoort niet in de tekst, en kan halverwege zijn afgekapt
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const entities = (s) => s.replace(/&(?:#(\d{2,6})|#x([0-9a-f]{2,5})|(amp|lt|gt|quot|apos|nbsp));/gi, (_, d, h, n) => n ? ENT[n.toLowerCase()] : String.fromCodePoint(Math.min(0x10ffff, d ? +d : parseInt(h, 16))));
export const linkText = (s) => entities(String(s || '').replace(/(&#91;|\[)<span[^>]*fact-text[\s\S]*$/, '').replace(/<[^>]*$/, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/<[^>]+>/g, ' ').replace(/'''?/g, '')).replace(/\s*\[\s*sic\s*\]/gi, '').replace(/\s+/g, ' ').trim();

// ---------- compacte vormen (los te testen) ----------

// Recept → { o: product, oq, sk: [[skill, level, xp]], t: ticks, m: [[grondstof, aantal]], f: werkplek, mem }
export function compactRecipe(row) {
  const p = parse(row.production_json);
  if (!p) return null;
  const outs = arr(p.outputs);
  const main = outs[0];
  const o = main?.name || main?.page || row.page_name;
  if (!o) return null;
  const sk = arr(p.skills).map((s) => [cap(s.name), num(s.level) || 1, num(s.experience) || 0]).filter((s) => s[0]);
  const m = arr(p.materials).map((x) => [x.name || x.page, num(x.quantity) || 1]).filter((x) => x[0]);
  const r = { o, oq: num(main?.quantity) || 1, sk, m };
  const t = num(p.ticks);
  if (t) r.t = t;
  if (p.facility) r.f = String(p.facility);
  if (String(p.members).toLowerCase() === 'yes') r.mem = 1;
  if (p.quest) r.q = linkText(p.quest);
  return r;
}
const cap = (s) => { const t = String(s || '').trim(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };

const SLOT = { head: 'head', torso: 'torso', legs: 'legs', hands: 'hands', feet: 'feet', back: 'back', ring: 'ring', ammo: 'ammo', neck: 'neck', pocket: 'pocket', sigil: 'sigil', 'main hand weapon': 'mh', 'off-hand weapon': 'ohw', '2h weapon': '2h', 'off-hand': 'oh' };
// Sieraden, boeken en sigils hebben op de wiki geen tier: daar tellen de bonussen
const NO_TIER = new Set(['neck', 'ring', 'pocket', 'sigil']);
const BAD_VERSION = /broken|degraded|inactive|uncharged|damaged|0%|\(deg\)|historical|beta/i;

// Draag-eisen uit de infobox: <span class="skillreq" data-skill="Ranged" data-level="70">, plus links naar quests
export function reqsOf(json) {
  const j = parse(json);
  const t = String(j?.requirements || '');
  if (!t) return {};
  const r = [...t.matchAll(/data-skill="([^"]+)"\s+data-level="(\d+)"/g)].map((m) => [m[1], Number(m[2])]);
  const all = r.find(([s]) => s === 'skills');
  let rest = t.replace(/<span class="skillreq"[\s\S]*?<\/span>/g, '');
  // Capes schrijven hun eis als "99" met een plaatje van de skill erachter (soms meer skills bij één getal)
  rest = rest.replace(/(\d+)((?:\s*,?\s*\[\[File:[^\]]*?-icon\.png[^\]]*\]\])+)/g, (m, l, icons) => { for (const i of icons.matchAll(/File:([^\]|]+?)-icon\.png/g)) r.push([i[1].trim(), Number(l)]); return ''; });
  // Wat tick. niet kan nagaan, hoort er eerlijk bij te staan
  const x = all ? `alle skills op ${all[1]}` : /all quests/i.test(rest) ? 'alle quests' : /click for details|see below|respective skill/i.test(rest) ? 'een lijst met eisen op de wiki' : null;
  const q = [...rest.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()).filter((x) => !/^(File|Category):/i.test(x) && !/cape/i.test(x) && !x.startsWith('#'));
  const own = r.filter(([s]) => s !== 'skills');
  return { ...(own.length ? { r: own } : {}), ...(q.length ? { q } : {}), ...(x ? { x } : {}) };
}

// Ability damage en bereik staan alleen in het losse json-veld. Ability damage is voor elke stijl te vergelijken, ook waar de damage van je spell of ammo komt.
function combatOf(json) { const j = parse(json) || {}, ad = num(j.ability_damage), rg = num(j.attack_range); return { ...(ad ? { ad } : {}), ...(rg ? { rg } : {}) }; }

// Uitrusting: één rij per item (de bruikbare versie), met stats
export function compactGear(rows) {
  const byName = new Map();
  for (const r of rows) {
    const slot = SLOT[r.equipment_slot];
    const tier = num(r.equipment_tier);
    if (!slot || (!tier && !NO_TIER.has(slot)) || r.is_cosmetic_recolour != null) continue;
    const cls = r.combat_class || 'none';
    const sub = String(r.page_name_sub || '');
    const bad = BAD_VERSION.test(sub.split('#')[1] || '');
    const cur = byName.get(r.page_name);
    // Dezelfde pagina komt vaker terug; is één versie te verhandelen, dan geldt dat voor het item
    if (cur && has(r['infobox_item.tradeable'])) cur.it.tr = 1;
    if (cur && (!cur.bad || bad)) continue;
    let type = r.equipment_type;
    if (type && typeof type === 'object') type = Object.values(type)[0];
    byName.set(r.page_name, {
      bad,
      it: {
        n: r.page_name, s: slot, c: cls, t: tier || 0, ty: type || '',
        d: num(r.weapon_damage) || 0, a: num(r.weapon_accuracy) || 0, ar: num(r.equipment_armour) || 0, lp: num(r.equipment_life_points) || 0,
        b: [num(r.strength_bonus) || 0, num(r.ranged_bonus) || 0, num(r.magic_bonus) || 0, num(r.necromancy_bonus) || 0, num(r.prayer_bonus) || 0],
        sp: num(r.weapon_attack_speed) || 0,
        ...combatOf(r.json),
        tr: has(r['infobox_item.tradeable']) ? 1 : 0,
        ...(r.degradation_charges ? { dg: String(r.degradation_charges) } : {}),
        ...reqsOf(r.json),
      },
    });
  }
  return [...byName.values()].map((x) => x.it);
}

// Drops per item: [{ m: monster, r: rarity }] (de zeldzaamste notatie zoals de wiki hem geeft)
export function compactDrops(rows, names) {
  const out = {};
  for (const r of rows) {
    if (!names.has(r.item_name)) continue;
    const j = parse(r.drop_json) || {};
    const m = String(j['Dropped from'] || r.page_name || '').split('#')[0];
    if (!m) continue;
    const list = (out[r.item_name] ||= []);
    if (list.some((x) => x.m === m)) continue;
    list.push({ m, r: String(j.Rarity || '').replace(/;.*$/, '').trim() });
  }
  for (const k of Object.keys(out)) out[k] = out[k].slice(0, 8);
  return out;
}

// Winkels per item: [{ w: winkel, p: prijs, c: munt }]
export function compactShops(rows, names) {
  const out = {};
  for (const r of rows) {
    if (!names.has(r.sold_item) || has(r.is_historical)) continue;
    const p = num(r.store_buy_price);
    if (p == null) continue;
    const c = arr(r.store_currency)[0] || 'coins';
    const list = (out[r.sold_item] ||= []);
    if (!list.some((x) => x.w === r.page_name)) list.push({ w: r.page_name, p, c: String(c) });
  }
  return out;
}

// Quest-beloningen: welke uitrusting in de beloningstekst van een quest staat (als link)
export function compactQuestRewards(rows, names) {
  const out = {};
  for (const r of rows) {
    for (const m of String(r.rewards || '').matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)) {
      const t = m[1].trim();
      if (!names.has(t)) continue;
      const list = (out[t] ||= []);
      if (!list.includes(r.page_name)) list.push(r.page_name);
    }
  }
  return out;
}

// Gebruikskosten (Module:UsageCost van de wiki): wat de onderdelen kosten en hoe snel het opraakt
export function compactUsage(rows) {
  const out = {};
  for (const r of rows) {
    const j = parse(r.json);
    if (!j?.type) continue;
    const u = { k: j.type };
    if (j.type === 'DivineCharge') { u.tier = num(j.tier) || num(j.effective_tier) || 70; u.slot = String(j.slot || 'main hand').toLowerCase(); }
    else {
      if (j.charges) u.ch = num(j.charges);
      u.m = arr(j.methods).map((m) => ({ h: num(m.duration) || 0, i: arr(m.iqprs).map((x) => [x.item, num(x.qty) || 0, num(x.price) || 0]) })).filter((m) => m.i.length);
      if (!u.m.length) continue;
    }
    out[r.page_name] = u;
  }
  return out;
}

// Ontmantelen: { n, l: level, c: categorie, q: onderdelen per keer, iq: items per keer, x: xp, w: {onderdeel: gewicht}, sp: [speciale], j: junk% basis }
export function compactDisassembly(row) {
  const j = parse(row.json);
  if (!j?.materials) return null;
  const w = {};
  for (const [k, v] of Object.entries(j.materials)) { const n = num(v); if (n) w[k] = n; }
  const sp = arr(row.special_materials).filter(Boolean);
  return {
    n: row.name || row.page_name, p: row.page_name, l: num(row.level) || num(j.level) || 1, c: row.category || j.category || '',
    q: num(j.mat_quantity) || 1, iq: num(j.item_quantity) || 1, x: num(j.xp) || 0, w, ...(sp.length ? { sp } : {}),
    j: Array.isArray(j.junk) ? num(j.junk[0]) ?? 0 : 0,
  };
}

// Achievements met categorie, RuneScore, omschrijving en eisen (skills, quests, andere achievements)
export function compactAchievements(rows, reqRows) {
  const reqs = {};
  // Eisen kunnen genest zijn: { type: 'and' | 'or', units: [...] }. 'and' plat maken, 'or' als één keuze-eis bewaren.
  const flat = (x) => {
    if (!x?.type) return [];
    if (x.type === 'and') return arr(x.units).flatMap(flat);
    if (x.type === 'or') { const alts = arr(x.units).flatMap(flat); return alts.length ? [['o', alts]] : []; }
    if (x.type === 'skill' && x.name) return [['s', cap(x.name), num(x.level) || 1]];
    if (x.type === 'quest' && x.name) return [['q', x.name, x.partial ? 1 : 0]];
    if (x.type === 'achievement' && x.name) return [['a', x.name]];
    return []; // 'intangible' (iets wat niet te controleren is) laten we weg
  };
  for (const r of reqRows || []) {
    const list = arr(parse(r.regular)).flatMap(flat);
    if (list.length) (reqs[r.page_name] ||= []).push(...list);
  }
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    const n = r.name || r.page_name;
    if (!n || seen.has(n)) continue;
    seen.add(n);
    const j = parse(r.json) || {};
    if (j.active === false) continue; // uit de game gehaald: niet meer te halen
    out.push({
      n, p: r.page_name, id: num(r.id) ?? num(j.id), c1: r.maincategory || j.maincategory || 'Overig', c2: r.subcategory || j.subcategory || '', c3: r.subsubcategory || '',
      rs: num(r.runescore) ?? num(j.score) ?? 0, d: linkText(j.description || ''), ...(has(r.is_members_only) ? { mem: 1 } : {}),
      ...(j.comp ? { cc: 1 } : {}), ...(j.trimmed ? { ct: 1 } : {}), // telt mee voor de (trimmed) completionist cape
      ...(reqs[r.page_name]?.length ? { rq: reqs[r.page_name] } : {}),
    });
  }
  return out;
}

export function compactClue(row) {
  const xs = arr(row.x_coordinate), ys = arr(row.y_coordinate);
  return {
    d: row.difficulty || '', ty: row.clue_type || '', ti: linkText(row.title), c: linkText(row.clue), so: linkText(row.solution),
    ...(row.page_name ? { pg: row.page_name } : {}), ...(row.image ? { im: String(row.image).replace(/^File:/, '') } : {}),
    rq: linkText(row.requirements), lt: linkText(row.location_title), lo: linkText(row.location), tv: linkText(row.travel),
    ...(xs.length && ys.length ? { x: num(xs[0]), y: num(ys[0]), m: num(row.map_id) ?? -1, p: num(row.plane) || 0 } : {}),
  };
}

// Vereiste quests (Module:Questreq/data): { quest: [{ n, part }], ... } en eisen die tick. niet kan controleren
export function parseQuestReqs(lua) {
  const out = {};
  for (const m of String(lua || '').matchAll(/\["([^"]+)"\]\s*=\s*\{([^}]*)\}/g)) {
    if (m[1].startsWith('Full:')) continue; // alleen nodig voor de volledige versie van het verhaal
    const o = (out[m[1].replace(/^Follows:/, '')] ||= { q: [], m: [] });
    for (const [, v] of m[2].matchAll(/"([^"]+)"/g)) {
      if (v.startsWith('Misc:')) { o.m.push(linkText(v.slice(5))); continue; }
      const part = /^(Partial|Started):/.test(v);
      const n = v.replace(/^(Partial|Started|Full|Follows):/, '');
      if (!o.q.some((x) => x.n === n)) o.q.push({ n, ...(part ? { part: 1 } : {}) });
    }
  }
  return out;
}

// Namen die in de game anders heten dan op de wiki
const RS3_QUEST_FIX = {
  'Finale': 'Once Upon a Time in Gielinor: Finale',
  'Flashback': 'Once Upon a Time in Gielinor: Flashback',
  'Foreshadowing': 'Once Upon a Time in Gielinor: Foreshadowing',
  'Fortunes': 'Once Upon a Time in Gielinor: Fortunes',
  'Father and Son': 'Father and Son (miniquest)',
  'Helping Laniakea': 'Helping Laniakea (miniquest)',
  'My One and Only Lute': 'That Old Black Magic: My One and Only Lute',
  'Skelly By Everlight': 'That Old Black Magic: Skelly By Everlight',
  'Flesh and Bone': 'That Old Black Magic: Flesh and Bone',
  'Hermy and Bass': 'That Old Black Magic: Hermy and Bass',
};

// Eén lijst uit WikiSync ({ titel: 0|1|2 }) en de Adventurer's Log ({ id: { title, status } }): per quest telt de verste stand
export function mergeQuests(sync, log) {
  const out = {}, rank = { none: 0, started: 1, done: 2 };
  const put = (t, st) => { const k = RS3_QUEST_FIX[t] || t; if (!(k in out) || rank[st] > rank[out[k]]) out[k] = st; };
  for (const [t, st] of Object.entries(sync || {})) put(t, st === 2 ? 'done' : st === 1 ? 'started' : 'none');
  for (const q of Object.values(log || {})) if (q?.title) put(q.title, q.status === 'COMPLETED' ? 'done' : q.status === 'STARTED' ? 'started' : 'none');
  return out;
}

// Quest: { n, len, qp, xp: { skill: xp }, ch: [[soort, xp]] (keuze-lamp), lv: { skill: level }, rqp, q, m, im, se }
// gone: quests die Jagex uit de game heeft gehaald (de wiki houdt hun pagina's, dus de bucket ook)
export function compactQuests(rows, rewards, reqs, seasonal, images, gone = new Set()) {
  const names = [...new Set(rows.map((r) => r.page_name))];
  const rw = new Map();
  for (const r of rewards) if (!rw.has(r.page_name)) rw.set(r.page_name, r);
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    const n = r.page_name;
    // Een quest die uit deelquests bestaat, telt niet nog eens als geheel mee
    if (!n || seen.has(n) || gone.has(n) || names.some((x) => x.startsWith(n + ': '))) continue;
    seen.add(n);
    const xp = {}, ch = [], lv = {};
    let rqp = 0;
    for (const [, sk, x, bonus] of String(rw.get(n)?.rewards || '').matchAll(/data-skill="([^"]+)"\s+data-xp="([^"]+)"\s+data-bonus="([^"]+)"/g)) {
      const v = Math.floor(num(x) || 0);
      if (!v || bonus === 'true') continue;
      if (/^(Combat|Skill|Any)$/i.test(sk)) ch.push([sk === 'Combat' ? 'combat' : 'vrij', v]); else xp[sk] = (xp[sk] || 0) + v;
    }
    for (const s of arr(r.requirement_skill_level)) {
      const i = String(s).lastIndexOf(':');
      const k = String(s).slice(0, i), v = num(String(s).slice(i + 1));
      if (i < 1 || !v) continue;
      if (/quest points/i.test(k)) rqp = Math.max(rqp, v); else lv[k] = Math.max(lv[k] || 0, v);
    }
    const q = reqs[n];
    out.push({
      n, len: r.official_length || '', qp: num(rw.get(n)?.quest_points) || 0, xp, lv,
      ...(ch.length ? { ch } : {}), ...(rqp ? { rqp } : {}), ...(q?.q.length ? { q: q.q } : {}), ...(q?.m.length ? { m: q.m } : {}),
      ...(q ? {} : { nr: 1 }), ...(images[n] ? { im: images[n] } : {}), ...(seasonal.has(n) ? { se: 1 } : {}),
    });
  }
  return out;
}

// Kans uit de wiki-notatie: "1/128", "2 × 1/500", "Always". Onbekend ("Varies") = null.
export function dropChance(r) {
  const t = String(r ?? '').replace(/,/g, '').replace(/<[^>]*>/g, ' ');
  if (/always/i.test(t)) return 1;
  const m = t.match(/([\d.]+)\s*\/\s*([\d.]+)/);
  if (!m || !Number(m[2])) return null;
  return Math.min(1, Number(m[1]) / Number(m[2]));
}
// Droptabel van één boss: [{ n: item, p: kans per rol, q: gemiddelde hoeveelheid × rollen, lo, hi }] hoeveel rijen geen kans hebben, en hoe die items heten (vary)
export function compactBossDrops(rows, groups) {
  const by = new Map(), vary = new Set();
  let unknown = 0;
  for (const r of rows) {
    const d = parse(r.drop_json);
    const n = d?.['Dropped item'] || r.item_name;
    if (!d || !n || n === 'undefined') continue;
    if (!groups.includes(String(d['Dropped from'] || '').split('#')[1] || '')) continue;
    const p = dropChance(d.Rarity);
    if (p == null) { unknown++; vary.add(n); continue; }
    const lo = num(d['Quantity Low']) || 1, hi = num(d['Quantity High']) || lo, rolls = num(d.Rolls) || 1;
    const k = `${n}|${p}`;
    const cur = by.get(k);
    if (cur) { cur.q += ((lo + hi) / 2) * rolls; cur.lo = Math.min(cur.lo, lo); cur.hi = Math.max(cur.hi, hi); } else by.set(k, { n, p, q: ((lo + hi) / 2) * rolls, lo, hi });
  }
  return { drops: [...by.values()], unknown, vary: [...vary] };
}

// Sommige pagina's hebben meer adviesblokken in tabbladen (Story mode, Duo, Solo, Hard mode). tick. gaat uit van jou alleen in de gewone modus.
const TAB_BAD = /story|hard|challenge|trash|enrage|entry|free|f2p|afk/i;
export function pickPvm(wikitext) {
  const t = String(wikitext || '').replace(/<!--[\s\S]*?-->/g, ''), all = [];
  for (const m of t.matchAll(/\{\{\s*PvM recommendations/gi)) {
    const tab = /(?:^|\n)\s*([^\n={}|]{1,60}?)\s*=\s*$/.exec(t.slice(Math.max(0, m.index - 160), m.index));
    all.push({ at: m.index, tab: tab ? tab[1].trim() : '' });
  }
  if (all.length < 2 || !all[0].tab) return t.slice(all[0]?.at ?? t.length);
  const ok = all.filter((x) => !TAB_BAD.test(x.tab)), l = ok.length ? ok : all;
  return t.slice((l.find((x) => /solo/i.test(x.tab)) || l.find((x) => /normal|regular|standard/i.test(x.tab)) || l[0]).at);
}

// Het adviesblok {{PvM recommendations}} van een strategy-pagina → { combat, weapon, armour, prayer, protect, ... }
// combat is het level van je aanvalsstijl (tot 99), dus niet je combat level.
export function parsePvm(wikitext) {
  const t = pickPvm(wikitext);
  const start = t.search(/\{\{\s*PvM recommendations/i);
  if (start < 0) return null;
  const parts = [];
  let cur = '', braces = 0, links = 0;
  for (let i = start; i < t.length; i++) {
    const two = t.slice(i, i + 2);
    if (two === '{{' || two === '}}') { braces += two === '{{' ? 1 : -1; i++; if (!braces) break; cur += two; continue; }
    if (two === '[[' || two === ']]') { links += two === '[[' ? 1 : -1; i++; cur += two; continue; }
    if (t[i] === '|' && braces === 1 && links <= 0) { parts.push(cur); cur = ''; continue; }
    cur += t[i];
  }
  parts.push(cur);
  const raw = Object.fromEntries(parts.slice(1).map((x) => [x.slice(0, x.indexOf('=')).trim(), x.slice(x.indexOf('=') + 1).trim()]).filter(([k]) => k));
  const out = {};
  for (const k of ['combat', 'weapon', 'armour', 'prayer']) { const n = num(raw[k]); if (n) out[k] = n; }
  const protect = String(raw.protect || '').toLowerCase();
  if (['melee', 'ranged', 'magic', 'necromancy', 'all'].includes(protect)) out.protect = protect;
  if (/overload/i.test(raw.potion || '')) out.overload = 1;
  for (const [k, to] of [['protection_prayer_disabled', 'protOff'], ['antifire', 'antifire'], ['antipoison', 'antipoison']]) if (raw[k] === '1') out[to] = 1;
  const lv = {};
  for (const s of ['attack', 'strength', 'defence', 'ranged', 'magic', 'constitution', 'agility', 'slayer', 'summoning', 'necromancy']) { const n = num(raw[`${s}_level`] ?? (s === 'defence' ? raw.defence : null)); if (n) lv[cap(s)] = n; }
  if (Object.keys(lv).length) out.levels = lv;
  return Object.keys(out).length ? out : null;
}

// Monsterdata: de gewone versie van de boss, met per stijl de hardste klap. INSTANT en hoger is geen echte schade maar "altijd dood".
export const INSTANT = 20000;
const NORMAL_VER = ['Normal', 'Normal mode', 'Normal Mode', 'Boss', 'Standard', 'During fight', 'Solak', 'Second form', ''];
export function compactMonster(all, ver = null) {
  const own = ver ? all.filter((r) => new RegExp(ver, 'i').test(r.version_anchor || '')) : [];
  const rows = own.length ? own : all;
  const rank = (x) => { const n = NORMAL_VER.indexOf(x.version_anchor || ''); return n < 0 ? 99 : n; };
  const r = [...rows].sort((a, b) => rank(a) - rank(b))[0];
  if (!r) return null;
  // Alleen vormen die elkaar afwisselen (Kalphite King): dan is er niet één zwakte
  if (rank(r) === 99 && rows.length > 1) return { ...mergeMonsters(rows.map((x) => compactMonster([x]))), weak: [] };
  const hit = Math.max(0, ...['melee_max_hit', 'magic_max_hit', 'ranged_max_hit'].map((k) => num(r[k]) || 0));
  const sp = num(r.special_max_hit) || 0;
  const list = (v) => [...new Set(arr(v).map((x) => String(x).toLowerCase()).filter((x) => x && x !== 'none' && x !== 'nothing' && x !== 'na'))];
  return { at: list(r.attack_style_text), ...(hit ? { hit } : {}), ...(sp > hit && sp < INSTANT ? { sp } : {}), weak: list(r.weakness_text), sus: list(r.susceptible_to) };
}
// Meer monsters in één gevecht (Twin Furies, Araxxor en Araxxi): de zwaarste klap telt
export function mergeMonsters(list) {
  const l = list.filter(Boolean);
  if (l.length < 2) return l[0] || null;
  const u = (k) => [...new Set(l.flatMap((x) => x[k]))];
  const hit = Math.max(0, ...l.map((x) => x.hit || 0)), sp = Math.max(0, ...l.map((x) => x.sp || 0));
  return { at: u('at'), ...(hit ? { hit } : {}), ...(sp > hit ? { sp } : {}), weak: u('weak'), sus: u('sus') };
}
// Collection log → [[item, drop waar je het mee krijgt]]
export function compactLog(json) {
  const j = parse(json) || {};
  return Object.keys(j).filter((k) => /^item\d+$/.test(k)).sort((a, b) => a.slice(4) - b.slice(4)).map((k) => { const d = j[`drop${k.slice(4)}`]; return d ? [String(j[k]), String(d)] : [String(j[k])]; });
}

// Update-pagina: kopafbeelding en leesbare tekst (om jouw items in terug te vinden)
export function compactUpdate(title, date, wikitext) {
  const t = String(wikitext || '');
  const im = t.match(/\[\[File:([^\]|]+ update header\.\w+)/i)?.[1];
  const text = linkText(t.replace(/\[\[(?:File|Category):[^\]]*\]\]/gi, ' ').replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, '$1').replace(/[{}|=]/g, ' '));
  return { n: title.replace(/^Update:/, ''), t: (num(date) || 0) * 1000, ...(im ? { im } : {}), text: text.slice(0, 60000) };
}

// Losse rocks en bomen samenvoegen tot plekken: [[x, y, aantal]], grootste eerst. Alleen de oppervlakte; under = hoeveel ondergronds.
export function clusterSpots(rows, R = 32) {
  const out = [];
  let under = 0;
  for (const r of rows) {
    const [x, y, plane, mid] = [r.x, r.y, r.plane, r.mapid].map((v) => num(arr(v)[0]));
    if (x == null || y == null) continue;
    if ((mid != null && mid !== -1 && mid !== 28) || y > 4600 || x < 1856) { under++; continue; }
    if (plane) continue;
    const c = out.find((o) => Math.max(Math.abs(o.sx / o.n - x), Math.abs(o.sy / o.n - y)) <= R);
    if (c) { c.sx += x; c.sy += y; c.n++; } else out.push({ sx: x, sy: y, n: 1 });
  }
  return { spots: out.map((o) => [Math.round(o.sx / o.n), Math.round(o.sy / o.n), o.n]).sort((a, b) => b[2] - a[2]), under };
}

// Title: { n, pre (vóór je naam), c: kleur, q: quest, src, cat, how }
export function compactTitle(json, quests) {
  const j = parse(json);
  if (!j?.name) return null;
  const links = [...String(j.notes || '').matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim());
  const q = j.source === 'Quest' ? links.find((l) => quests.has(l)) : null;
  const c = String(j.title || '').match(/color:\s*(#[0-9a-f]{6}|#[0-9a-f]{3})\b/i)?.[1];
  return {
    n: linkText(j.name), ...(j.position === 'Prefix' ? { pre: 1 } : {}), ...(c ? { c } : {}), ...(/\],/.test(String(j.title || '').replace(/<[^>]*>/g, '')) ? { co: 1 } : {}), ...(q ? { q } : {}),
    src: linkText(j.source), cat: linkText(j.category), how: linkText(j.notes),
  };
}

// ---------- ophalen met schijf-cache ----------

export function setupRs3Wiki({ app, wrap, UpstreamError, api, dataDir, root = null, userAgent, fetchImpl = fetch }) {
  const dir = path.join(dataDir, 'wikicache');
  const mem = new Map();
  const getJson = async (url) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 30000);
    try {
      const res = await fetchImpl(url, { headers: { 'User-Agent': userAgent, Accept: 'application/json' }, signal: ctrl.signal });
      if (!res.ok) throw new UpstreamError(res.status, `Wiki gaf ${res.status}`);
      return await res.json();
    } catch (e) {
      throw e instanceof UpstreamError ? e : new UpstreamError(502, 'De wiki is niet bereikbaar');
    } finally { clearTimeout(t); }
  };
  // Alle rijen van een bucket-query (pagina's van 5000)
  const all = async (q) => {
    const rows = [];
    for (let off = 0; off < 400000; off += PAGE) {
      const j = await getJson(`${api}?action=bucket&format=json&query=${encodeURIComponent(`${q}.limit(${PAGE}).offset(${off}).run()`)}`);
      if (j?.error) throw new UpstreamError(502, 'Wiki-bucket: ' + String(typeof j.error === 'string' ? j.error : JSON.stringify(j.error)).slice(0, 140));
      const b = Array.isArray(j?.bucket) ? j.bucket : [];
      rows.push(...b);
      if (b.length < PAGE) break;
    }
    return rows;
  };

  const builders = {
    recipes: async () => {
      const rows = await all("bucket('recipe').select('page_name','production_json')");
      return { recipes: rows.map(compactRecipe).filter(Boolean) };
    },
    gear: async () => {
      const wear = (p) => `where(bucket.Or({'${p}equipment_tier','>=',1},${[...NO_TIER].map((s) => `{'${p}equipment_slot','${s}'}`).join(',')}))`;
      const tierOk = wear('infobox_bonuses.');
      const [bon, drops, shops, quests, usage, rec] = await Promise.all([
        all(`bucket('infobox_bonuses').join('infobox_item','page_name','infobox_item.page_name').select('page_name','page_name_sub','equipment_slot','equipment_type','combat_class','equipment_tier','weapon_damage','weapon_accuracy','equipment_armour','equipment_life_points','weapon_attack_speed','strength_bonus','ranged_bonus','magic_bonus','necromancy_bonus','prayer_bonus','degradation_charges','is_cosmetic_recolour','json','infobox_item.tradeable').${wear('')}`),
        all(`bucket('dropsline').join('infobox_bonuses','item_name','infobox_bonuses.page_name').select('page_name','item_name','drop_json').${tierOk}`),
        all(`bucket('storeline').join('infobox_bonuses','sold_item','infobox_bonuses.page_name').select('page_name','sold_item','store_buy_price','store_currency','is_historical').${tierOk}`),
        all("bucket('quest_rewards').select('page_name','rewards')"),
        all("bucket('usage_cost').select('page_name','json')"),
        dataset('recipes'),
      ]);
      const items = compactGear(bon);
      const names = new Set(items.map((i) => i.n));
      const make = {};
      for (const r of rec.recipes) if (names.has(r.o)) (make[r.o] ||= []).push({ sk: r.sk, m: r.m, oq: r.oq, ...(r.f ? { f: r.f } : {}), ...(r.q ? { q: r.q } : {}) });
      const usageAll = compactUsage(usage);
      const use = {};
      for (const n of names) if (usageAll[n]) use[n] = usageAll[n];
      return { items, drops: compactDrops(drops, names), shops: compactShops(shops, names), quests: compactQuestRewards(quests, names), make, usage: use };
    },
    disassembly: async () => {
      const rows = await all("bucket('disassembly').select('page_name','name','category','level','special_materials','json')");
      const seen = new Set();
      const items = [];
      for (const r of rows) { const d = compactDisassembly(r); if (d && !seen.has(d.n)) { seen.add(d.n); items.push(d); } }
      return { items };
    },
    arch: async () => {
      const [hot, art, col, ca] = await Promise.all([
        all("bucket('infobox_excavation_hotspot').select('page_name','level','experience','excavationsite','dig_site','materials','artefacts')"),
        all("bucket('infobox_artefact').select('page_name','culture','dig_site','excavation_hotspot','chronotes')"),
        all("bucket('infobox_collection').select('page_name','name','level','collector','chronotes','first','first_quantity','artefacts')"),
        all("bucket('infobox_collection_artefacts').select('collection','artefact','index')"),
      ]);
      const hotspots = hot.map((h) => ({ n: h.page_name, l: num(h.level) || 1, x: num(h.experience) || 0, s: linkText(h.excavationsite), d: arr(h.dig_site).map(linkText)[0] || '', mat: arr(h.materials), art: arr(h.artefacts) }));
      const artefacts = art.map((a) => ({ n: a.page_name, cu: a.culture || '', d: linkText(a.dig_site), h: linkText(a.excavation_hotspot), ch: num(a.chronotes) || 0 }));
      const members = {};
      for (const r of ca) (members[r.collection] ||= []).push([num(r.index) || 0, r.artefact]);
      const collections = col.map((c) => ({ n: c.name || c.page_name, p: c.page_name, l: num(c.level) || 1, by: linkText(c.collector), ch: num(c.chronotes) || 0, rw: arr(c.first).map(linkText).filter(Boolean), a: (members[c.name || c.page_name] || members[c.page_name] || []).sort((x, y) => x[0] - y[0]).map((x) => x[1]) }));
      return { hotspots, artefacts, collections };
    },
    ach: async () => {
      const [ach, req] = await Promise.all([
        all("bucket('achievement').select('page_name','name','id','maincategory','subcategory','subsubcategory','runescore','is_members_only','json')"),
        all("bucket('achievement_requirement').select('page_name','regular')"),
      ]);
      return { achievements: compactAchievements(ach, req) };
    },
    quests: async () => {
      const pages = (extra) => getJson(`${api}?action=query&format=json&formatversion=2&${extra}`);
      const [rows, rewards, mod, cat] = await Promise.all([
        all("bucket('quest').select('page_name','requirement_skill_level','official_length')"),
        all("bucket('quest_rewards').select('page_name','quest_points','rewards')"),
        pages('prop=revisions&rvprop=content&rvslots=main&titles=' + encodeURIComponent('Module:Questreq/data')),
        pages('list=categorymembers&cmlimit=500&cmtitle=' + encodeURIComponent('Category:Seasonal quests')),
      ]);
      const reqs = parseQuestReqs(mod?.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content);
      // Zonder de vereiste quests zou de route dingen aanraden die je nog niet kunt doen
      if (!Object.keys(reqs).length) throw new UpstreamError(502, 'De vereiste quests konden niet worden gelezen');
      const seasonal = new Set((cat?.query?.categorymembers || []).map((x) => x.title));
      const names = [...new Set(rows.map((r) => r.page_name).filter(Boolean))];
      const images = {}, gone = new Set();
      for (let i = 0; i < names.length; i += 50) {
        const j = await pages('prop=pageimages|categories&piprop=name&pilimit=50&cllimit=500&clcategories=' + encodeURIComponent('Category:Removed content') + '&titles=' + encodeURIComponent(names.slice(i, i + 50).join('|')));
        for (const p of j?.query?.pages || []) { if (p.pageimage) images[p.title] = p.pageimage; if (p.categories?.length) gone.add(p.title); }
      }
      return { quests: compactQuests(rows, rewards, reqs, seasonal, images, gone), gone: [...gone] };
    },
    bosses: async () => {
      const out = {};
      const todo = [...RS3_BOSSES];
      // Een paar tegelijk, zodat de wiki geen dertig verzoeken in één keer krijgt
      await Promise.all(Array.from({ length: 5 }, async () => {
        for (let b = todo.shift(); b; b = todo.shift()) out[b.key] = compactBossDrops(await all(`bucket('dropsline').select('item_name','drop_json').where('page_name','${esc(b.page)}')`), b.grp);
      }));
      if (!Object.values(out).some((x) => x.drops.length)) throw new UpstreamError(502, 'De droptabellen konden niet worden gelezen');
      return { bosses: out };
    },
    prep: async () => {
      const F = "'page_name','version_anchor','attack_style_text','melee_max_hit','magic_max_hit','ranged_max_hit','special_max_hit','weakness_text','susceptible_to'";
      const mons = {};
      const todo = [...new Set(Object.values(BOSS_PREP).flatMap((x) => x.mon))];
      await Promise.all(Array.from({ length: 5 }, async () => {
        for (let m = todo.shift(); m; m = todo.shift()) mons[m] = await all(`bucket('infobox_monster').select(${F}).where('page_name','${esc(m)}')`);
      }));
      const logs = new Map((await all("bucket('boss_collection_log').select('id','json')")).map((r) => [r.id, compactLog(r.json)]));
      const strat = [...new Set(Object.values(BOSS_PREP).map((x) => x.strat))];
      const text = new Map();
      // Het advies mag ontbreken: dan rekent tick. met de eisen en stats alleen
      for (let i = 0; i < strat.length; i += 20) {
        try {
          const j = await getJson(`${api}?action=query&format=json&formatversion=2&redirects=1&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(strat.slice(i, i + 20).join('|'))}`);
          const from = new Map([...(j?.query?.normalized || []), ...(j?.query?.redirects || [])].map((r) => [r.to, r.from]));
          for (const pg of j?.query?.pages || []) { const c = pg.revisions?.[0]?.slots?.main?.content; if (c) { text.set(pg.title, c); if (from.has(pg.title)) text.set(from.get(pg.title), c); } }
        } catch { /* volgende ronde beter */ }
      }
      const out = {};
      for (const [key, b] of Object.entries(BOSS_PREP)) out[key] = { mon: mergeMonsters(b.mon.map((m) => compactMonster(mons[m] || [], b.ver))), rec: parsePvm(text.get(b.strat)), log: logs.get(b.log) || [] };
      if (!Object.values(out).some((x) => x.log.length)) throw new UpstreamError(502, 'De collection logs konden niet worden gelezen');
      return { bosses: out };
    },
    spots: async () => {
      const out = {};
      const todo = Object.entries(SKILL_SPOTS).flatMap(([sk, l]) => l.map((r) => [sk, r]));
      await Promise.all(Array.from({ length: 5 }, async () => {
        for (let t = todo.shift(); t; t = todo.shift()) {
          const [sk, [page]] = t;
          (out[sk] ||= {})[page] = clusterSpots(await all(`bucket('coordinates').select('x','y','plane','mapid').where('page_name','${esc(page)}')`), sk === 'Archaeology' || sk === 'Hunter' ? 200 : 32);
        }
      }));
      if (!Object.values(out).some((o) => Object.values(o).some((x) => x.spots.length))) throw new UpstreamError(502, 'De plekken konden niet worden gelezen');
      return { skills: out };
    },
    updates: async () => {
      const j = await getJson(`${api}?action=bucket&format=json&query=${encodeURIComponent("bucket('update').select('page_name','date').where('type','Game update').orderBy('date','desc').limit(8).run()")}`);
      const rows = arr(j?.bucket).filter((r) => r.page_name);
      if (!rows.length) throw new UpstreamError(502, 'De game-updates konden niet worden gelezen');
      const c = await getJson(`${api}?action=query&format=json&formatversion=2&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(rows.map((r) => r.page_name).join('|'))}`);
      const text = new Map((c?.query?.pages || []).map((p) => [p.title, p.revisions?.[0]?.slots?.main?.content]));
      return { updates: rows.map((r) => compactUpdate(r.page_name, r.date, text.get(r.page_name))) };
    },
    titles: async () => {
      const [rows, qs] = await Promise.all([all("bucket('infobox_title').select('page_name','json')"), all("bucket('quest').select('page_name')")]);
      const quests = new Set(qs.map((r) => r.page_name));
      const seen = new Set();
      const titles = [];
      for (const r of rows) { const t = compactTitle(r.json, quests); const k = t && `${t.n}|${t.how}`; if (t && !seen.has(k)) { seen.add(k); titles.push(t); } }
      return { titles };
    },
    clues: async () => {
      const rows = await all("bucket('clue').select('page_name','difficulty','clue_type','title','clue','solution','requirements','location_title','location','travel','x_coordinate','y_coordinate','map_id','plane','image')");
      return { clues: rows.map(compactClue) };
    },
  };

  // Versie per dataset: verandert de vorm, dan begint de cache opnieuw (clues v2: paginanaam en kaartplaatje erbij)
  const VERSION = { ach: 2, quests: 2, clues: 2, bosses: 3, prep: 3, gear: 3 };
  // Updates verouderen snel: na een uur eerst ophalen, en alleen bij een storing de oude tonen
  const FRESH = { updates: 3600e3 };
  const file = (name) => path.join(dir, `rs3-${name}${VERSION[name] ? `-v${VERSION[name]}` : ''}.json`);
  const refresh = (name) => {
    const cur = mem.get(name);
    if (cur?.pending) return cur.pending;
    const pending = builders[name]().then(async (data) => {
      const entry = { savedAt: Date.now(), data };
      mem.set(name, entry);
      try { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(file(name), JSON.stringify(entry)); } catch { /* alleen in het geheugen */ }
      return entry;
    }).finally(() => { const e = mem.get(name); if (e?.pending === pending) delete e.pending; });
    mem.set(name, { ...(cur || {}), pending });
    return pending;
  };
  // Geeft de dataset; is hij oud, dan nu de oude teruggeven en op de achtergrond verversen
  async function dataset(name) {
    let e = mem.get(name);
    if (!e?.data) {
      try { const disk = JSON.parse(await fs.readFile(file(name), 'utf8')); if (disk?.data) { e = { ...(mem.get(name) || {}), ...disk }; mem.set(name, e); } } catch { /* nog niet bewaard */ }
    }
    if (e?.data && FRESH[name] && Date.now() - e.savedAt > FRESH[name]) {
      try { return (await (e.pending || refresh(name))).data; } catch { return e.data; }
    }
    if (e?.data) {
      if (Date.now() - e.savedAt > TTL && !e.pending) refresh(name).catch(() => {});
      return e.data;
    }
    return (await (mem.get(name)?.pending || refresh(name))).data;
  }

  // Slayer: de tabel van "Slayer assignment/<master>" (alleen bekende masters, nooit een vrije paginanaam).
  // Lukt de wiki niet, dan de laatste bewaarde versie, en anders het bestand dat met de app meekwam.
  const slayerMem = new Map();
  const bundled = async (m) => { if (!root) return null; try { const j = JSON.parse(await fs.readFile(path.join(root, 'data', 'slayer', `${m}.json`), 'utf8')); return j?.tasks?.length ? j : null; } catch { return null; } };
  async function slayer(m) {
    const f = path.join(dir, `rs3-slayer-${m}.json`);
    let e = slayerMem.get(m);
    if (!e) { try { e = JSON.parse(await fs.readFile(f, 'utf8')); if (e?.data?.tasks?.length) slayerMem.set(m, e); else e = null; } catch { e = null; } }
    if (e && Date.now() - e.savedAt < TTL) return { ...e.data, savedAt: e.savedAt, from: 'wiki' };
    try {
      const page = `Slayer assignment/${m}`;
      const j = await getJson(`${api}?action=parse&format=json&formatversion=2&prop=text&page=${encodeURIComponent(page)}`);
      const tasks = parseSlayerTable(j?.parse?.text);
      if (tasks.length < 3) throw new UpstreamError(502, `Geen takentabel gevonden op ${page}`);
      const data = { master: m, source: `https://runescape.wiki/w/${encodeURIComponent(page.replace(/ /g, '_'))}`, total: tasks.reduce((a, t) => a + t.w, 0), tasks };
      e = { savedAt: Date.now(), data };
      slayerMem.set(m, e);
      try { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(f, JSON.stringify(e)); } catch { /* alleen in het geheugen */ }
      return { ...data, savedAt: e.savedAt, from: 'wiki' };
    } catch (err) {
      if (e?.data) return { ...e.data, savedAt: e.savedAt, from: 'bewaard', stale: true };
      const b = await bundled(m);
      if (b) return { ...b, savedAt: null, from: 'meegeleverd', stale: true };
      throw err instanceof UpstreamError ? err : new UpstreamError(502, 'De wiki is niet bereikbaar');
    }
  }
  app.get('/api/rs3/slayer/:master', wrap(async (req, res) => {
    const m = SLAYER_MASTERS.find((x) => x.toLowerCase() === String(req.params.master || '').toLowerCase());
    if (!m) throw new UpstreamError(404, 'Onbekende Slayer master');
    res.set('Cache-Control', 'no-store').json({ ...(await slayer(m)), masters: SLAYER_MASTERS });
  }));

  app.get('/api/rs3/data/:name', wrap(async (req, res) => {
    const name = req.params.name;
    if (!builders[name]) throw new UpstreamError(404, 'Onbekende dataset');
    const data = await dataset(name);
    res.set('Cache-Control', 'no-store').json({ ...data, savedAt: mem.get(name)?.savedAt || null, source: 'RuneScape Wiki' });
  }));
  return { dataset, slayer };
}
