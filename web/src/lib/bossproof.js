// Wat je achievements (via WikiSync) over je bosses vertellen. Jagex' log toont alleen je laatste events;
// je achievements weten ook wat je jaren geleden al versloeg. Puur rekenwerk.
import { RS3_BOSSES } from '../../../server/shared/rs3bosses.js';
import { BOSS_PREP } from '../../../server/shared/bossprep.js';
import { collId } from './bossprep.js';

const EXTRA = { furies: ['Avaryss and Nymora'], vindicta: ['Vindicta and Gorvek'], rots: ['empowered Barrows Brothers'], aod: ['Nex, the Angel of Death'], astellarn: ['Astellarn the First Celestial'], rexm: ['Rex Matriarchs'], araxxor: ['Araxxi', 'Araxxor and Araxxi'], kril: ["K'ril"], legio: ['Legiones'] };
const KINGS = ['rex', 'prime', 'supreme'];
const low = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/^the /, '').trim();
const NAMES = [
  ...RS3_BOSSES.flatMap((b) => [b.n, b.s, b.page, b.n.split(',')[0], ...(b.al || []), ...(EXTRA[b.key] || [])].filter(Boolean).map((n) => [low(n), [b.key]])),
  ['dagannoth kings', KINGS],
].sort((a, b) => b[0].length - a[0].length);
const START = /^(?:defeat|beat|kill)\s+(?:(?:any|each|all)\s+(?:of\s+)?)?(?:the\s+)?(?:(?:six|three|original|ascension|exiled)\s+)*/i;
// "Defeat Solak. (X/50)": een echte kill count, zonder extra voorwaarde
const COUNT = /^(?: solo| in hard mode|,? if you think you're hard enough| and loot their chest)*\.?\s*\(x\/([\d,]+)\)$/;
// Reaper Crew: alle bosses op Jagex' lijst minstens één keer. De mimic staat er niet op; bij de Rex Matriarchs of Osseous volstaat één van de twee.
const REAPER = 'reaper crew', NOT_REAPER = new Set(['mimic', 'rexm', 'osseous']);
const TOTAL = /^kill a total number of bosses\.?\s*\(x\/([\d,]+)\)$/;
const num = (s) => Number(String(s).replace(/,/g, ''));

export function readFeat(a) {
  const d = low(a.d).replace(/\s+/g, ' '), t = d.match(TOTAL);
  if (t) return { total: num(t[1]) };
  if (low(a.n) === REAPER) return { keys: RS3_BOSSES.map((b) => b.key).filter((k) => !NOT_REAPER.has(k)) };
  const s = d.match(START);
  if (!s) return null;
  const rest = d.slice(s[0].length), hit = NAMES.find(([n]) => rest.startsWith(n) && !/[a-z]/.test(rest[n.length] || ''));
  if (!hit) return null;
  const c = rest.slice(hit[0].length).match(COUNT), n = c ? num(c[1]) : 0;
  // "Any of the Dagannoth Kings": pas bij tien of meer ga je ervan uit dat alle drie erbij zaten
  if (hit[1].length > 1) return n >= 10 || /^defeat the dagannoth kings/.test(d) ? { keys: hit[1] } : null;
  return { keys: hit[1], ...(n ? { min: n } : {}) };
}

// Welke boss hoort bij een zin als "Unlock the Tess pet from Telos in the Heart of Gielinor"?
export const bossOf = (text) => { const t = ` ${low(text).replace(/'s\b/g, '').replace(/[^a-z0-9' ]+/g, ' ')} `; return NAMES.find(([n]) => n.length > 2 && t.includes(` ${n.replace(/[^a-z0-9' ]+/g, ' ').replace(/ +/g, ' ').trim()} `))?.[1][0] || null; };

const memo = new WeakMap();
const feats = (list) => { if (!memo.has(list)) memo.set(list, list.map((a) => [a, a.id != null ? readFeat(a) : null]).filter(([, f]) => f)); return memo.get(list); };
// "Obtain a collection of unique drops from X": je collection log van X is vol
const PLACES = [['barrows brothers: rise of the six', 'rots'], ['temple of aminishi', 'seiryu'], ['dragonkin laboratory', 'bsd'], ['shadow reef', 'ambassador'], ['sanctum of rebirth', 'nakatra'], ['liberation of mazcab', 'durzag']];
export function readLog(a) {
  const m = low(a.d).match(/^obtain a collection of (all )?unique drops from (?:the )?(.+)/);
  if (!m) return null;
  const k = PLACES.find(([n]) => m[2].startsWith(n))?.[1] || NAMES.find(([n]) => m[2].startsWith(n) && !/[a-z]/.test(m[2][n.length] || ''))?.[1][0] || null;
  return k === 'aod' && !m[1] ? null : k; // bij Angel of Death is er een aparte achievement voor álle drops
}

// list: alle achievements van de wiki · ids: wat WikiSync als gehaald doorgeeft
// → { proof: Set(boss), min: { boss: minstens zoveel kills }, total: minstens zoveel kills bij elkaar }
export function bossFacts(list, ids) {
  const out = { proof: new Set(), min: {}, total: 0 };
  if (!list?.length || !ids?.length) return out;
  const has = new Set(ids);
  for (const [a, f] of feats(list)) {
    if (!has.has(a.id)) continue;
    if (f.total) out.total = Math.max(out.total, f.total);
    for (const k of f.keys || []) { out.proof.add(k); if (f.min) out.min[k] = Math.max(out.min[k] || 0, f.min); }
  }
  return out;
}

// Pets en volle collection logs die je achievements bewijzen → Set van collId
export function collFacts(list, ids, prep) {
  const out = new Set();
  if (!list?.length || !ids?.length || !prep) return out;
  const has = new Set(ids), pet = new Set();
  for (const a of list) {
    if (!has.has(a.id)) continue;
    const m = String(a.d || '').match(/^Unlock the (.+?)(?: pet)?(?: from .*)?\.?$/i);
    if (m && a.c2 === 'Boss Pets') { pet.add(low(a.n)); pet.add(low(m[1])); }
    const k = readLog(a);
    if (k) for (const [n, via] of prep[k]?.log || []) if (!via && !/\(pet\)$/.test(n)) out.add(collId(k, n));
  }
  for (const [k, p] of Object.entries(prep)) for (const [n] of p?.log || []) if (pet.has(low(n.replace(/ \(pet\)$/, '')))) out.add(collId(k, n));
  return out;
}

// Titles die je achievements bewijzen. Alleen wat er letterlijk staat: een genoemde title, "Soul Reaper (Reaper Crew)" of een volle boss log.
export function titleFacts(titles, list, ids) {
  const out = new Set();
  if (!titles?.length || !list?.length || !ids?.length) return out;
  const has = new Set(ids), done = new Set(), named = new Set(), logs = new Set();
  for (const a of list) {
    if (!has.has(a.id)) continue;
    done.add(low(a.n));
    for (const m of String(a.d || '').matchAll(/\btitle '([^']+)'/gi)) named.add(low(m[1]));
    const k = readLog(a);
    if (k && BOSS_PREP[k]?.log) logs.add(low(BOSS_PREP[k].log));
  }
  // Bestaat een title in meer uitvoeringen, dan weten we niet welke je hebt
  const count = new Map(); for (const t of titles) count.set(low(t.n), (count.get(low(t.n)) || 0) + 1);
  for (const t of titles) {
    const n = low(t.n), via = String(t.how || '').match(/\(([^)]+)\)$/)?.[1];
    if ((named.has(n) && count.get(n) === 1) || (via && done.has(low(via)) && /^Soul Reaper/.test(t.how)) || (/boss collection log/i.test(t.how || '') && logs.has(n))) out.add(`${t.n}|${t.how}`);
  }
  return out;
}
