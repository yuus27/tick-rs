// Alle bosses in één oogopslag: wat kun je echt aan, wat is krap, waar ben je nog niet sterk genoeg voor en waar mag je nog niet in.
// Eén oordeel (assess in bossprep.js) voor de bossladder, het Overzicht en de AI-koppeling. Puur rekenwerk.
import { bossName, onRoute } from './bosses.js';
import { xpFor } from './xp.js';

// now = kan, tight = kan maar krap, later = binnen maar te zwak, locked = level of quest mist, done = verslagen
export function groupOf(x, a) {
  if (x.status === 'done') return 'done';
  if (a ? a.no.some((r) => r.hard) : x.status === 'locked') return 'locked';
  if (!a) return 'now';
  return a.verdict === 'no' ? 'later' : a.verdict === 'almost' ? 'tight' : 'now';
}
export function bossBoard(list, judge) {
  const out = { now: [], tight: [], later: [], locked: [], done: [] };
  for (const x of list || []) { const r = judge(x), a = r?.a || r || null; out[groupOf(x, a)].push({ x, r, a }); }
  return out;
}
// Wat mist er nog, als levels, quests en gear
export function needsOf({ x, a }) {
  const skills = new Map(), quests = [], gear = {};
  for (const r of a?.no || []) {
    if (r.quest) { quests.push(r.quest); continue; }
    if (r.gear && !r.skill) { gear[r.id] = r.need; continue; }
    if (r.skill && r.need) skills.set(r.skill, r.need > (skills.get(r.skill)?.level || 0) ? { level: r.need, have: r.have ?? null } : skills.get(r.skill));
    if (r.id === 'weapon' || r.id === 'armour') gear[r.id] = r.need;
  }
  if (!a) for (const q of x.quests) if (q.ok === false) quests.push(q.q);
  if (!a) for (const s of x.skills) if (!s.ok) skills.set(s.s, { level: s.l, have: s.have });
  return { skills: [...skills].map(([skill, v]) => ({ skill, ...v })), quests, gear };
}
const QUEST_XP = 250_000, GEAR_XP = 100_000; // zo zwaar tellen een quest en sterkere gear mee in de volgorde
// De kortste wegen naar een nieuwe boss. xpOf(skill) = je XP nu, anders de XP van je level. Bosses met dezelfde eisen horen bij elkaar.
export function nextSteps(board, xpOf = () => null, n = 3) {
  const by = new Map();
  for (const y of [...board.locked, ...board.later]) {
    if (!onRoute(y.x.b)) continue;
    const need = needsOf(y), xp = need.skills.reduce((s, r) => s + Math.max(0, xpFor(r.level, r.skill) - (xpOf(r.skill) ?? xpFor(r.have || 1, r.skill))), 0);
    if (!need.skills.length && !need.quests.length && !Object.keys(need.gear).length) continue;
    const key = JSON.stringify([need.skills.map((r) => `${r.skill}${r.level}`).sort(), [...need.quests].sort(), need.gear]);
    if (by.has(key)) by.get(key).list.push(y); else by.set(key, { key, ...need, xp, list: [y] });
  }
  const cost = (s) => s.xp + s.quests.length * QUEST_XP + Object.keys(s.gear).length * GEAR_XP;
  return [...by.values()].sort((p, q) => cost(p) - cost(q) || q.list.length - p.list.length).slice(0, n);
}
// Je volgende boss: de eerste die je aankunt, zwaarder dan wat je al versloeg. Is die er niet, dan de boss die het minst van je vraagt.
// Wilderness, teams en skilling bosses stelt tick. niet zelf voor. ok = je kunt er nu heen.
export function nextOf(list, board, xpOf) {
  const top = (list || []).reduce((a, x, i) => (x.status === 'done' && onRoute(x.b) ? i : a), -1); // een kill met een groep zegt niet wat je alleen kunt
  const can = (list || []).map((x, i) => ({ i, y: board.now.find((y) => y.x === x) || board.tight.find((y) => y.x === x) })).filter((r) => r.y && onRoute(r.y.x.b));
  // Eerst wat ruim kan, ook als het net onder je zwaarste kill staat, en dan pas wat krap is. Een boss die je alleen met jouw stijl kunt aanvallen (Hermod) mag een tier hoger zijn.
  const from = top < 0 ? 0 : list[top].b.t ?? 0; // niet alleen wat ná je laatste kill staat: ook een boss van dezelfde zwaarte die je nog mist
  const over = can.filter((r) => r.i > top), first = over.find((r) => board.now.includes(r.y)) || can.filter((r) => r.i < top && board.now.includes(r.y) && (r.y.x.b.t ?? 0) >= from).at(-1) || over[0];
  const up = first && (over.find((r) => r.y.x.b.only && r.y.x.b.only === r.y.r?.style && !board.tight.includes(r.y) && (r.y.x.b.t ?? 0) <= (first.y.x.b.t ?? 0) + 1) || first);
  if (up) return { ...up.y, ok: true };
  const step = nextSteps(board, xpOf, 1)[0];
  if (step) return { ...step.list[0], ok: false, step };
  return can.length ? { ...can[0].y, ok: true } : null;
}
export const stepName = (s) => { const l = s.list.map((y) => bossName(y.x.b)); return l.length < 3 ? l.join(' en ') : `${l[0]} en ${l.length - 1} andere bosses`; };
