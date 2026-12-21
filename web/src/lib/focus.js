// Waar draait het nu om? Bepaalt de kop én het beeld van het Overzicht, zodat die altijd bij elkaar passen.
import { goalTargetXp } from './xptrack.js';

// Laatste dag waarop je speelde: XP opgeteld, plus de grootste levelsprong
export function lastDay(hist, now = Date.now()) {
  if (!hist.length) return null;
  const last = hist.reduce((a, h) => (h.start > a.start ? h : a), hist[0]);
  const key = new Date(last.start).toDateString();
  const list = hist.filter((h) => new Date(h.start).toDateString() === key);
  const sk = {};
  for (const h of list) for (const s of h.skills || []) { const k = (sk[s.skill] ||= { skill: s.skill, xp: 0, from: s.from, to: s.to }); k.xp += s.xp || 0; k.from = Math.min(k.from, s.from); k.to = Math.max(k.to, s.to); }
  const all = Object.values(sk).sort((a, b) => b.xp - a.xp);
  const diff = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(last.start).setHours(0, 0, 0, 0)) / 864e5);
  return { label: diff === 0 ? 'Vandaag' : diff === 1 ? 'Gisteren' : `Je speelde ${diff} dagen geleden`, xp: list.reduce((a, h) => a + (h.xp || 0), 0), top: all[0], jump: all.find((s) => s.to > s.from) };
}

// Volgorde: je skill-doel dat het verst is, de skill waar je het laatst de meeste XP in haalde,
// de skill die het dichtst bij een level is, en anders je sterkste. views: skillView per skill.
export function focusSkill({ game, goals = [], hist = [], views = {} }) {
  const open = (n) => views[n]?.toNext > 0;
  const goal = goals.filter((g) => g.game === game).slice(0, 4).filter((g) => g.type === 'skill' && views[g.skill]?.xp != null)
    .map((g) => { const start = g.startXp ?? 0; return { s: g.skill, p: (views[g.skill].xp - start) / Math.max(1, goalTargetXp(g) - start) }; })
    .filter((x) => x.p < 1).sort((a, b) => b.p - a.p)[0];
  if (goal) return goal.s;
  const day = lastDay(hist);
  const recent = day?.top?.xp > 0 ? day.top.skill : null;
  if (open(recent)) return recent;
  const list = Object.values(views).filter((v) => v.xp != null);
  const close = list.filter((v) => open(v.name) && v.xp > 0).sort((a, b) => b.prog - a.prog)[0];
  return close?.name || recent || list.sort((a, b) => b.xp - a.xp)[0]?.name || null;
}
