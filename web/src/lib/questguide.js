// Quest helper: gids ophalen, en per stap uitzoeken wie of wat je nodig hebt en waar dat is.
import { curGame } from './games.js';
import { getJSON } from './api.js';
import { parsePage, resolveTitle, toDoc } from './wiki.js';
import { readSteps, allSteps, stepText } from './queststeps.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const memo = new Map();
// { title, g, steps } of null als de wiki geen quick guide met stappen heeft
export function loadGuide(title, game = curGame()) {
  const key = `${game}|${title}`;
  if (memo.has(key)) return memo.get(key);
  const p = (async () => {
    const hit = await resolveTitle(game, [`${title}/Quick guide`]);
    if (!hit) return null;
    const page = await parsePage(game, hit.title);
    const g = readSteps(toDoc(game, page.text));
    if (!g.total && !g.parts.some((t) => t.startsWith(`${title}: `))) return null;
    return { title: hit.title.replace(/\/Quick guide$/, ''), g, steps: allSteps(g) };
  })();
  memo.set(key, p);
  p.catch(() => memo.delete(key));
  if (memo.size > 30) memo.delete(memo.keys().next().value);
  return p;
}

const linksIn = (tok) => (tok || []).filter((x) => typeof x !== 'string').map((x) => x.to);
export function pagesOf({ g, steps }) {
  const d = g.details, tok = [...d.enemies, ...d.items].flatMap((x) => [x.tok, ...x.subs]);
  return [...new Set([...steps.flatMap((s) => s.links), ...linksIn(d.start), ...g.sections.flatMap((s) => s.need.flatMap((n) => linksIn(n.tok))), ...tok.flatMap(linksIn)])]
    .filter((t) => t && !/^(?:File|Category|Update|Transcript|Money making guide|Calculator):|\/Quick guide$/.test(t)).map((t) => cap(t.split('#')[0]));
}
export async function loadInfo(pages) {
  const parts = []; for (let i = 0; i < pages.length; i += 40) parts.push(pages.slice(i, i + 40));
  const out = {}; let bad = 0;
  await Promise.all(parts.map(async (c) => { try { Object.assign(out, (await getJSON(`/api/${curGame()}/questinfo?pages=${encodeURIComponent(c.join('|'))}`, 6 * 3600e3)).pages); } catch { bad++; } }));
  if (bad && bad === parts.length) throw new Error('De plekken en plaatjes konden niet worden geladen');
  return out;
}

const surf = (m) => (m == null || m === -1 || m === 28 || m === 0 ? 28 : m);
const dist = (a, b) => (surf(a.mapId) === surf(b.mapId) ? Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) : Infinity);
const pt = (a) => ({ x: a[0], y: a[1], plane: a[2], mapId: a[3] });
// Eén plek op de wiki: die is het. Meer plekken: alleen als er een vlak bij de vorige plek of de kaart van dit deel ligt.
export function spotOf(info, near) {
  const l = (info?.at || []).map(pt);
  if (l.length === 1) return l[0];
  let best = null;
  for (const n of near.filter(Boolean)) { for (const p of l) { const d = dist(p, n); if (d <= 90 && (!best || d < best.d)) best = { d, p }; } if (best) return best.p; }
  return null;
}
const TITLES = 'the|king|queen|captain|lord|lady|sir|prince|princess|general|chief|brother|father|master|doctor|dr\\.?|professor|elder|high priest|commander';
const GENERIC = new Set('the guard ghost spirit man woman monk knight soldier wizard witch druid goblin gnome dwarf troll ogre elf vampyre zombie skeleton demon dragon trader merchant villager citizen child old young black white red green blue mysterious wounded injured captain lord lady sir prince princess general chief brother father master doctor professor elder high priest commander'.split(' '));
// Na zo'n stap ben je ergens anders; na de tweede soort weten we niet precies waar
const AWAY = /\b(?:teleports?|glider|fly|sail|charter|boat|ship|ferry|canoe|to get to|travel to|lodestone|fairy ring)\b/i;
const INSIDE = /\b(?:enter|exit|leave|escape|cave|dungeon|trapdoor|tunnel|portal|cutscene|climb down|jump down)\b/i;
const GO = /^(?:then\s+)?(?:go|head|travel|return|make your way|run|walk|continue|move)\b/i;
const FAR = 3;
const low = (x) => x.n.replace(/\s*\(.*?\)/g, '').toLowerCase();
const re = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Per stap: w (wie of wat, met plaatje), p (plek), at (hoe zeker: 'op', 'bij' of 'laatst'), items, foe
export function enrich(steps, info, g) {
  const of = (t) => info[cap(String(t).split('#')[0])] || null;
  // Namen die later zonder link terugkomen: "Talk to the King" hoort bij King Narnode Shareen
  const cast = new Map(), mons = new Map(), taken = new Set();
  for (const s of steps) for (const t of s.links) { const x = of(t); if (x?.k === 'npc') cast.set(x.n, x); else if (x?.k === 'mon') mons.set(x.n, x); else if (x) for (const w of low(x).split(/[^a-z]+/)) taken.add(w); }
  for (const t of linksIn(g.details?.start)) { const x = of(t); if (x?.k === 'npc') cast.set(x.n, x); }
  const names = new Map();
  for (const x of cast.values()) {
    names.set(low(x), x);
    for (const w of low(x).match(/[a-z-]{4,}/g) || []) if (!GENERIC.has(w) && !taken.has(w)) names.set(w, names.has(w) && names.get(w) !== x ? null : x);
  }
  for (const [k, x] of [...names]) if (!x || k.length < 3) names.delete(k);
  const alt = [...names.keys()].sort((a, b) => b.length - a.length).map(re).join('|');
  const TO = alt && new RegExp(`\\b(?:to|with|tell|ask|show|give|confront|convince|find)\\s+(?:(?:${TITLES})\\s+){0,2}(${alt})\\b(?!'s|’s)`, 'i');
  const HOME = alt && new RegExp(`\\b(${alt})(?:'s|’s)\\s+(?:[a-z-]+\\s+)?(?:house|hut|home|tent|room|shop|office|cell|camp|island|cupboard|chest|desk|bed)\\b`, 'i');
  const hit = (r, text) => { const m = r && text.match(r); return m ? names.get(m[1].toLowerCase()) || null : null; };
  // "north of the Agility course": dan is dat een herkenningspunt en niet de plek zelf
  const beside = (s, x) => s.t.some((t, i) => typeof t !== 'string' && of(t.to) === x && typeof s.t[i - 1] === 'string' && /\b(?:(?:north|south|east|west)[a-z-]*(?:\s+corner)?\s+(?:of|from)|near|outside|next to|close to|behind)\s+(?:the\s+)?$/i.test(s.t[i - 1]));
  let last = null, age = 0, foe0 = null;
  return steps.map((s) => {
    const sec = g.sections[s.sec], text = stepText(s.t), all = [text, ...s.notes.map((n) => stepText(n.tok)), ...s.chat.map((c) => c.t)].join(' ');
    const near = [last?.p, ...(sec?.maps || [])];
    const main = [...new Set(s.main.map(of).filter(Boolean))], rest = [...new Set(s.links.map(of).filter((x) => x && !main.includes(x)))];
    let foe = s.fight ? main.find((x) => x.k === 'mon') || rest.find((x) => x.k === 'mon') || null : null;
    if (s.fight && !foe) foe = [foe0, ...mons.values()].filter(Boolean).find((x) => low(x).split(' ').some((w) => w.length > 3 && !['black', 'white', 'green', 'blue', 'elite', 'giant'].includes(w) && new RegExp(`\\b${re(w)}s?\\b`, 'i').test(text))) || null;
    if (foe) foe0 = foe;
    const who = foe || main.find((x) => x.k === 'npc' || x.k === 'mon') || hit(TO, text) || null;
    const home = who ? null : hit(HOME, text);
    const thing = main.find((x) => x.k === 'obj' || x.k === 'loc' || (!x.k && x.at.length)) || null;
    const items = [...main, ...rest].filter((x) => x.k === 'item').slice(0, 8);
    let p = s.at[0] || null, place = '', sure = p ? 'op' : null;
    // Een lodestone in de stap is de reis en niet het doel, tenzij er niets anders staat
    const cands = [who, home, thing, ...main.filter((x) => x !== who && x !== thing && x.k !== 'item')].filter(Boolean).sort((a, b) => /lodestone/i.test(a.n) - /lodestone/i.test(b.n));
    // "In Draynor Village, talk to X" terwijl X op de wiki ergens anders staat: dan geldt de plaats uit de stap
    const town = main.find((x) => x.k === 'loc' && x.at.length === 1 && !beside(s, x)), him = who && spotOf(who, near);
    if (!p && him && town && dist(him, pt(town.at[0])) > 200 && dist(him, pt(town.at[0])) < Infinity) { p = pt(town.at[0]); place = town.n.replace(/\s*\(.*\)$/, ''); sure = 'bij'; }
    if (!p) for (const c of cands) { const q = spotOf(c, near); if (q) { p = q; place = c === home ? `Bij ${c.n}` : c.n.replace(/\s*\(.*\)$/, ''); sure = beside(s, c) || /lodestone/i.test(c.n) ? 'bij' : 'op'; break; } }
    if (p) { last = { p, place }; age = 0; }
    else if (last && ++age <= FAR && (foe || !cands.length) && !AWAY.test(text) && !INSIDE.test(text) && !GO.test(text)) { p = last.p; place = last.place; sure = 'laatst'; }
    else { last = null; if (sec?.maps?.length === 1) { p = sec.maps[0]; place = sec.name; sure = 'bij'; } }
    if (AWAY.test(all) && sure !== 'op') last = null;
    if (/\b(?:to get to|take me to|fly|sail|glider)\b/i.test(all)) last = null;
    const fig = [who, thing, ...main.filter((x) => x.k !== 'item')].find((x) => x?.im && !/icon|map\b/i.test(x.im)) || null;
    return { ...s, p, place, sure, w: fig, foe, items };
  });
}
export const isPortrait = (x) => !!(x?.w && x.h > x.w * 0.95);

// "Laat even zien wat klaar is": eerste open stap
export const firstOpen = (steps, done) => steps.find((s) => !done.has(s.id)) || null;
