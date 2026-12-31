// Quest-route: welke quests je nu kunt doen en in welke volgorde, op basis van je levels, quests en quest points.
// De route wordt gesimuleerd: XP en quest points van een quest tellen mee voor de volgende, dus er spelen quests vrij.
import { levelFor, xpFor } from './xp.js';
import { skillMax, curGame } from './games.js';
import { RS3_BOSSES } from '../../../server/shared/rs3bosses.js';

const HOURS = [[/very, very/i, 6], [/long to very long/i, 2.5], [/very long/i, 3.5], [/medium to long/i, 1.25], [/long/i, 1.75], [/short to medium/i, 0.6], [/medium/i, 0.9], [/very short/i, 0.2], [/short/i, 0.35]];
export const questHours = (len) => HOURS.find(([re]) => re.test(len || ''))?.[1] ?? 1;
const LEN_NL = [[/very, very/i, 'Enorm lang'], [/long to very long|very long/i, 'Zeer lang'], [/medium to long/i, 'Vrij lang'], [/long/i, 'Lang'], [/short to medium/i, 'Vrij kort'], [/medium/i, 'Middellang'], [/very short/i, 'Heel kort'], [/short/i, 'Kort']];
export const lengthNl = (len) => LEN_NL.find(([re]) => re.test(len || ''))?.[1] || '';

// XP in een lage skill is meer waard: daar train je langzaam en spelen levels het meeste vrij
const weight = (lv) => (lv < 30 ? 3 : lv < 50 ? 0.8 : 0.1);

export function startState({ skills = [], qp = 0 }) {
  const xp = {}, lv = {};
  for (const s of skills) { lv[s.name] = s.level || 1; xp[s.name] = Math.max(s.xp ?? 0, s.xp == null ? xpFor(s.level || 1, s.name) : 0); }
  return { xp, lv, qp: qp || 0 };
}

// Wat er nog mist voor een quest: { levels: [[skill, nodig, nu]], quests: [naam], qp }
export function missingFor(q, st, statusOf) {
  const levels = Object.entries(q.lv || {}).filter(([s, l]) => (st.lv[s] ?? 1) < l).map(([s, l]) => [s, l, st.lv[s] ?? 1]);
  const quests = (q.q || []).filter((r) => { const v = statusOf(r.n); return !(v === 'done' || (r.part && v === 'started')); }).map((r) => r.n);
  return { levels, quests, qp: q.rqp > st.qp ? q.rqp : 0 };
}
export const isReady = (m) => !m.levels.length && !m.quests.length && !m.qp;

const value = (q, st) => Object.entries(q.xp || {}).reduce((a, [s, x]) => a + x * weight(st.lv[s] ?? 1), 0) + (q.ch || []).reduce((a, [, x]) => a + x * 0.8, 0);
// Wat een quest opent: alle quests die (via via) op hem wachten, en de bosses waar je hem voor nodig hebt
export function opensOf(quests, statusOf) {
  const by = new Map(), open = new Set(quests.filter((q) => !q.se && statusOf(q.n) !== 'done').map((q) => q.n));
  for (const q of quests) if (open.has(q.n)) for (const r of q.q || []) if (open.has(r.n)) { if (!by.has(r.n)) by.set(r.n, []); by.get(r.n).push(q.n); }
  const out = new Map();
  for (const n of open) {
    const seen = new Set([n]), todo = [n];
    while (todo.length) for (const x of by.get(todo.pop()) || []) if (!seen.has(x)) { seen.add(x); todo.push(x); }
    seen.delete(n);
    const asks = (b) => [...(b.quests || []), ...(b.part || [])], all = (curGame() === 'rs3' ? RS3_BOSSES : []).filter((b) => !b.team && asks(b).some((x) => x === n || seen.has(x)));
    const direct = all.filter((b) => asks(b).includes(n)), list = [...direct, ...all.filter((b) => !direct.includes(b))];
    if (seen.size || list.length) out.set(n, { opens: seen.size, on: list, gates: list.map((b) => b.s || b.n), direct: direct.length });
  }
  return out;
}
const SCORE = {
  // Beste voor jou: XP in lage skills, plus wat de quest opent, en wat je goals nodig hebben
  slim: (q, st, o, want) => ((value(q, st) + 1200 * Math.min(12, o?.opens || 0) + 14000 * Math.min(2, o?.direct || 0) + 2000 * Math.min(3, o ? o.gates.length - o.direct : 0) + 1000 * (q.qp || 0)) * (want?.has(q.n) ? 2.5 : 1) / questHours(q.len) ** 0.8) * (q.m?.length ? 0.6 : 1),
  zwak: (q, st) => (value(q, st) / questHours(q.len)) * (q.m?.length ? 0.6 : 1), // eisen die tick. niet kan nagaan: iets lager
  kort: (q, st) => 1e9 - questHours(q.len) * 1e8 + Math.min(9e6, value(q, st)),
  qp: (q, st) => (q.qp || 0) / questHours(q.len) * 1e6 + Math.min(9e5, value(q, st)),
};

// Voert een quest uit in de simulatie; geeft de levelsprongen terug (grootste eerst)
function apply(q, st) {
  const jumps = [];
  for (const [s, x] of Object.entries(q.xp || {})) {
    const from = st.lv[s] ?? 1;
    st.xp[s] = (st.xp[s] || 0) + x;
    st.lv[s] = Math.max(from, levelFor(st.xp[s], s, skillMax(curGame(), s)));
    jumps.push({ skill: s, xp: x, from, to: st.lv[s] });
  }
  st.qp += q.qp || 0;
  return jumps.sort((a, b) => (b.to - b.from) - (a.to - a.from) || b.xp - a.xp);
}

// hours: hoeveel tijd je hebt. Alleen quests die daar nog in passen doen dan mee (de tijden zijn een schatting).
export function planRoute(quests, { skills, qp, statusOf, mode = 'slim', count = 10, hours = Infinity, want = null }) {
  let left = hours;
  const st = startState({ skills, qp });
  const begin = { ...st.lv }, qp0 = st.qp;
  const open = quests.filter((q) => !q.se && statusOf(q.n) !== 'done');
  const done = new Set();
  const status = (n) => (done.has(n) ? 'done' : statusOf(n));
  const readyNow = open.filter((q) => !q.nr && isReady(missingFor(q, st, status)));
  // Per open quest wat er nu nog mist (null = de wiki houdt de eisen niet bij)
  const missing = Object.fromEntries(open.map((q) => [q.n, q.nr ? null : missingFor(q, st, status)]));
  const route = [], opens = opensOf(open, statusOf);
  // Een boss telt pas mee als je er qua level bij in de buurt komt: een beginner heeft niets aan "nodig voor Rasial"
  const fight = Math.max(st.lv.Necromancy ?? 1, st.lv.Ranged ?? 1, st.lv.Magic ?? 1, Math.min(st.lv.Attack ?? 1, st.lv.Strength ?? 1));
  for (const o of opens.values()) { const near = o.on.map((b, i) => [b, i < o.direct]).filter(([b]) => fight >= [40, 60, 75, 90][b.t ?? 0] - 5); o.gates = near.map(([b]) => b.s || b.n); o.direct = near.filter(([, d]) => d).length; }
  while (route.length < count) {
    let best = null, top = 0;
    for (const q of open) {
      if (done.has(q.n) || q.nr || (!Object.keys(q.xp || {}).length && !q.ch && mode === 'zwak') || questHours(q.len) > left) continue;
      if (!isReady(missingFor(q, st, status))) continue;
      const v = SCORE[mode](q, st, opens.get(q.n), want);
      if (v > top) { top = v; best = q; }
    }
    if (!best) break;
    left -= questHours(best.len);
    const now = readyNow.includes(best);
    route.push({ ...best, jumps: apply(best, st), now, opens: opens.get(best.n)?.opens || 0, gates: opens.get(best.n)?.gates || [] });
    done.add(best.n);
  }
  const gains = Object.entries(st.lv).map(([skill, to]) => ({ skill, from: begin[skill] ?? 1, to })).filter((g) => g.to > g.from).sort((a, b) => (b.to - b.from) - (a.to - a.from));
  return { route, missing, gains, hours: route.reduce((a, q) => a + questHours(q.len), 0), levels: gains.reduce((a, g) => a + g.to - g.from, 0), xp: route.reduce((a, q) => a + Object.values(q.xp).reduce((x, y) => x + y, 0), 0), qp: [qp0, st.qp], ready: readyNow.length, open: open.length };
}

// Wat meetelt als losse quest. Elke pagina die telt gebruikt dit, dan zien ze allemaal hetzelfde getal.
export const countsAsQuest = (q) => !q.se && !q.n.includes('/');
