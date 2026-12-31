// Combat Achievements (OSRS): punten, je volgende beloning, wat je nu kunt pakken en wat er per boss nog openstaat. Puur rekenwerk.
import { OSRS_BOSSES } from '../../../server/shared/osrsbosses.js';

export const CA_TIERS = ['Easy', 'Medium', 'Hard', 'Elite', 'Master', 'Grandmaster'];
export const caPoints = (d) => CA_TIERS.indexOf(d) + 1;
const low = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/^the /, '').trim();
const EXTRA = { barrows: ['barrows'], jad: ["tzhaar-ket-rak's challenges"], sol: ['fortis colosseum'], moons: ['moons of peril'], titans: ['royal titans'] };
const BY = new Map(OSRS_BOSSES.flatMap((b) => [b.n, b.s, b.hs, b.page, ...(b.al || []), ...(EXTRA[b.key] || [])].filter(Boolean).map((n) => [low(n), b])));
// "Theatre of Blood: Hard Mode" hoort bij de Theatre of Blood
export const caBoss = (name) => BY.get(low(name)) || BY.get(low(String(name || '').split(':')[0])) || null;
// "Kill the Abyssal Sire 20 times." = 20
const WORD = { once: 1, twice: 2 };
export function killsFor(t) { if (t.k !== 'Kill Count') return null; const m = /([\d,]+)\s+times/.exec(t.t); if (m) return Number(m[1].replace(/,/g, '')); const w = /\b(once|twice)\b/i.exec(t.t); return w ? WORD[w[1].toLowerCase()] : 1; }

// status = Map(bosskey → { group: now|tight|later|locked|done, kills }). have = Set van taak-id's
export function combatPlan({ tasks, have = new Set(), status = new Map() }) {
  const list = (tasks || []).map((t) => { const b = caBoss(t.b), s = b ? status.get(b.key) : null, want = killsFor(t), left = want != null && s && /^[^:]*$/.test(t.b || '') ? Math.max(0, want - (s.kills || 0)) : null; return { ...t, boss: b, done: have.has(t.id), p: caPoints(t.d), can: s ? s.group === 'done' || s.group === 'now' : null, tight: s?.group === 'tight', want, left }; });
  const points = list.reduce((a, t) => a + (t.done ? t.p : 0), 0), total = list.reduce((a, t) => a + t.p, 0);
  let sum = 0; const tiers = CA_TIERS.map((d, i) => { const l = list.filter((t) => t.d === d); sum += l.length * (i + 1); return { d, n: i + 1, done: l.filter((t) => t.done).length, total: l.length, need: sum, got: points >= sum && sum > 0 }; });
  const next = tiers.find((t) => !t.got) || null, from = next && next.n > 1 ? tiers[next.n - 2].need : 0;
  const open = list.filter((t) => !t.done);
  // Volgorde: wat bijna vanzelf gaat (nog een paar kills), dan de makkelijkste tier bij bosses die je al versloeg. Speed en Perfection zijn het lastigst.
  const HARD = { 'Kill Count': 0, Mechanical: 1, Stamina: 2, Restriction: 2, Perfection: 4, Speed: 4 };
  const score = (t) => t.p * 10 + (HARD[t.k] ?? 3) * 4 + (t.left != null ? Math.min(30, t.left / 3) : 0) - (status.get(t.boss?.key)?.group === 'done' ? 6 : 0);
  const now = open.filter((t) => (t.boss ? t.can : t.p <= 2)).sort((a, b) => score(a) - score(b));
  const near = open.filter((t) => t.left > 0 && t.can && status.get(t.boss.key).kills > 0).sort((a, b) => a.left - b.left || a.p - b.p).filter((t, i, l) => l.findIndex((x) => x.boss === t.boss) === i);
  const groups = new Map(); for (const t of list) { const k = t.boss?.key || 'other'; if (!groups.has(k)) groups.set(k, { key: k, boss: t.boss, list: [], done: 0 }); const g = groups.get(k); g.list.push(t); if (t.done) g.done++; }
  const bosses = [...groups.values()].map((g) => ({ ...g, group: status.get(g.key)?.group || null, list: g.list.sort((a, b) => a.done - b.done || a.p - b.p) }));
  return { list, points, total, tiers, next, from, now, near, bosses, done: list.filter((t) => t.done).length };
}
