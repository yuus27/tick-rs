// De volledige questlijst: in welk vak een quest valt, wat je eraan mist en wat hij je oplevert.
import { isReady, questHours, startState } from './questroute.js';
import { levelFor } from './xp.js';
import { skillMax } from './games.js';

export const GROUPS = ['now', 'near', 'late', 'done'];
const NEAR = 5; // zoveel levels mag je tekortkomen voor "nog één stap"
export const gapOf = (m) => (m ? m.levels.reduce((a, [, need, have]) => a + need - have, 0) : 99);

// Nog één stap: een paar levels, of precies één quest die je nu al kunt doen
export function groupOf(m, done, readyNow) {
  if (done) return 'done';
  if (!m) return 'late';
  if (isReady(m)) return 'now';
  if (m.qp) return 'late';
  if (!m.quests.length) return gapOf(m) <= NEAR ? 'near' : 'late';
  return !m.levels.length && m.quests.length === 1 && readyNow(m.quests[0]) ? 'near' : 'late';
}

// Levels die een quest je oplevert vanaf nu, grootste sprong eerst
export function jumpsOf(q, st, game) {
  return Object.entries(q.xp || {}).map(([s, x]) => { const from = st.lv[s] ?? 1; return [s, from, Math.max(from, levelFor((st.xp[s] || 0) + x, s, skillMax(game, s)))]; })
    .filter(([, a, b]) => b > a).sort((a, b) => (b[2] - b[1]) - (a[2] - a[1]));
}

// Alle quests als rij. plan = questPlanFor(…, count: alles), known = tick. kent je levels
export function questRows({ quests, plan, statusOf, skills, game }) {
  const list = quests.filter((q) => !q.se), known = !!(plan && skills?.length), st = startState({ skills: skills || [] });
  const ready = new Set(known ? list.filter((q) => plan.missing[q.n] && isReady(plan.missing[q.n])).map((q) => q.n) : []);
  const rank = new Map(known ? plan.route.map((q, i) => [q.n, i]) : []), next = new Map();
  for (const q of list) for (const r of q.q || []) { if (!next.has(r.n)) next.set(r.n, []); next.get(r.n).push(q.n); }
  return list.map((q) => {
    const s = statusOf(q.n), done = s === 'done', miss = known && !done ? plan.missing[q.n] ?? null : null;
    return { q, s, miss, h: questHours(q.len), g: known || done ? groupOf(miss, done, (n) => ready.has(n)) : 'late', rank: rank.get(q.n) ?? 9999, jumps: known && !done ? jumpsOf(q, st, game) : [], next: next.get(q.n) || [] };
  });
}

const byName = (a, b) => a.q.n.localeCompare(b.q.n);
const best = (a, b) => (b.s === 'started') - (a.s === 'started') || a.rank - b.rank || gapOf(a.miss) - gapOf(b.miss) || byName(a, b);
export const SORTS = {
  best, kort: (a, b) => a.h - b.h || best(a, b), qp: (a, b) => (b.q.qp || 0) - (a.q.qp || 0) || best(a, b),
  opent: (a, b) => (b.opens || 0) - (a.opens || 0) || best(a, b), wiki: (a, b) => (a.wiki ?? 9999) - (b.wiki ?? 9999) || best(a, b), naam: byName,
};

// f = { skill, hours, q, df, mem }; term zoekt in de naam en de serie
export function filterRows(rows, f) {
  const t = (f.q || '').trim().toLowerCase().replace(/[’`]/g, "'");
  return rows.filter((r) => (!f.skill || r.q.xp?.[f.skill]) && r.h <= (f.hours || 99) && (!f.df || r.q.df === f.df)
    && (!f.mem || (f.mem === 'f2p' ? r.mem === false : r.mem === true)) && (!t || r.q.n.toLowerCase().includes(t) || (r.series || '').toLowerCase().includes(t)));
}
