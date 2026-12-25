// De weg naar de completionist cape: wat je nog mist, bosses waar je bijna bent, en je boss pets. Puur rekenwerk.
// Voor wie nog lang niet zover is, is de volgende stap een kleinere set die ervoor meetelt.
import { areaOf } from './unlocks.js';
import { readFeat, bossOf } from './bossproof.js';

const TIERS = ['Beginner', 'Easy', 'Medium', 'Hard', 'Elite'];
export const cleanText = (s) => String(s || '').replace(/&#39;/g, "'").replace(/ ?\(X\/[\d,]+\)/, '').trim();
const goalOf = (o) => { const done = o.items.filter((a) => a.isDone).length; return { ...o, done, total: o.items.length, left: o.items.filter((a) => !a.isDone).sort(byEase), ready: o.items.filter((a) => a.status === 'ready').length }; };
// Eerst wat nu kan, daarna wat het dichtst bij is
const byEase = (a, b) => (a.status === 'ready' ? 0 : 1) - (b.status === 'ready' ? 0 : 1) || a.gap - b.gap || a.rs - b.rs || a.n.localeCompare(b.n);

// judged: uitkomst van judgeAch · allQuests: heb je volgens je quests alles gedaan?
export function capeGoals(judged, { allQuests = false } = {}) {
  const list = allQuests ? judged.map((a) => (!a.isDone && a.n === 'Quest Cape' ? { ...a, isDone: true, status: 'done' } : a)) : judged;
  const byName = new Map(list.map((a) => [a.n, a]));
  const comp = goalOf({ id: 'comp', kind: 'cape', name: 'Completionist cape', items: list.filter((a) => a.cc) });
  const trim = goalOf({ id: 'trim', kind: 'cape', name: 'Trimmed completionist cape', items: list.filter((a) => a.ct) });
  const sets = [];
  for (const a of list) {
    const m = a.c1 === 'Area Tasks' && a.n.match(/^(.+) Set Tasks - (\w+)$/);
    if (!m) continue;
    const tier = TIERS.indexOf(m[2]), items = (a.rq || []).filter((r) => r.t === 'a').map((r) => byName.get(r.n)).filter(Boolean);
    if (tier < 0 || !items.length || a.isDone) continue;
    const g = goalOf({ id: `set:${m[1]}:${tier}`, kind: 'set', area: m[1], tier, name: `${m[1]} ${m[2]}`, items });
    if (g.left.length) sets.push(g);
  }
  // Wat je bijna af hebt eerst; bij gelijk werk de makkelijkste tier
  const ease = (g) => (g.done + g.ready * 0.8) / g.total - g.tier * 0.06 - (g.left.length - g.ready) * 0.02;
  sets.sort((a, b) => ease(b) - ease(a) || a.left.length - b.left.length);
  return { comp, trim, sets };
}
export function mainGoal({ comp, trim, sets }) {
  if (comp.total && !comp.left.length) return trim.left.length ? trim : null;
  if (comp.total && comp.done / comp.total >= 0.5) return comp;
  return sets[0] || (comp.total ? comp : null);
}

// Boss kills: de eerstvolgende trede van "Defeat X. (X/25)". kills = wat tick. aan kills kent per boss (minstens).
export function nearKills(judged, kills = {}, max = 4) {
  const m = new Map();
  for (const a of judged) {
    const n = a.c1 === 'Combat' && a.d?.match(/\(X\/([\d,]+)\)/);
    if (!n) continue;
    const f = readFeat(a);
    if (f?.keys?.length !== 1 || !f.min) continue;
    const solo = / solo\b/i.test(a.d), hard = /hard mode/i.test(a.d), id = `${f.keys[0]}|${solo}|${hard}`, g = m.get(id) || { key: f.keys[0], solo, hard, steps: [] };
    g.steps.push({ n: f.min, done: a.isDone, a: a.n }); m.set(id, g);
  }
  const out = [];
  for (const g of m.values()) {
    g.steps.sort((a, b) => a.n - b.n);
    const have = Math.max(0, ...g.steps.filter((s) => s.done).map((s) => s.n), g.solo || g.hard ? 0 : kills[g.key] || 0), next = g.steps.find((s) => !s.done && s.n > have);
    if (have && next) out.push({ key: g.key, solo: g.solo, hard: g.hard, have, to: next.n, left: next.n - have, ach: next.a });
  }
  const seen = new Set();
  return out.sort((a, b) => a.left - b.left || a.solo - b.solo || b.to - a.to).filter((x) => !seen.has(x.key) && seen.add(x.key)).slice(0, max);
}

const PET_BOSS = { 'Corporeal Puppy': 'corp', Neffie: 'nakatra' };
// Boss pets: welke heb je, en welke mist nog. have = namen die je zelf of via je collection log hebt.
export function petShelf(judged, kills = {}, have = new Set()) {
  const all = judged.filter((a) => a.c2 === 'Boss Pets').map((a) => ({ n: a.n, key: PET_BOSS[a.n] || bossOf(cleanText(a.d).replace(/^Unlock the .*? (?:pet|bobblehead)\b/i, '')), got: a.isDone || have.has(a.n.toLowerCase()) }));
  return { total: all.length, got: all.filter((p) => p.got).length, missing: all.filter((p) => !p.got).sort((a, b) => (kills[b.key] || 0) - (kills[a.key] || 0) || a.n.localeCompare(b.n)) };
}

// ---------- tijdens een quest ----------
const EASY = 2;
// Kleine klusjes in de plaats waar je voor je quest toch al staat
export function nearbyAch(judged, town, max = 3) {
  if (!town || !judged) return [];
  const re = new RegExp(`\\b${town.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`, 'i');
  return judged.filter((a) => {
    if (a.status !== 'ready' || a.rq.some((r) => r.ok !== true) || / Set Tasks - /.test(a.n) || /\(X\//.test(a.d)) return false;
    if (/Lodestones$/.test(a.c2)) return a.n === town;
    const x = areaOf(a);
    return !!x && x.tier <= EASY && re.test(a.d || '');
  }).map((a) => ({ ...a, tier: areaOf(a)?.tier ?? 0, stone: /Lodestones$/.test(a.c2) })).sort((a, b) => b.stone - a.stone || a.tier - b.tier || a.rq.length - b.rq.length || a.d.length - b.d.length).slice(0, max);
}
// Wat er door deze quest vrijkomt en wat je verder al kunt
export function openedBy(judged, quest, max = 4) {
  return (judged || []).filter((a) => a.status === 'ready' && a.c1 !== 'Completionist' && !/^(?:Quests|Miniquests)$/.test(a.c2) && a.rq.every((r) => r.ok === true) && a.rq.some((r) => r.t === 'q' && !r.partial && r.n === quest))
    .sort((a, b) => !!areaOf(b) - !!areaOf(a) || (areaOf(a)?.tier ?? 0) - (areaOf(b)?.tier ?? 0) || a.rq.length - b.rq.length || a.n.localeCompare(b.n)).slice(0, max);
}
