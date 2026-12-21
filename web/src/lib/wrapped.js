// Wrapped: jaaroverzicht uit je opgeslagen tick.-sessies.
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmt = (d, o) => d.toLocaleDateString('nl-NL', o);

export const wrappedYears = (hist) => [...new Set(hist.map((h) => new Date(h.start).getFullYear()))].sort((a, b) => b - a);

// Staven: per dag (tot 14 dagen), anders per week, anders per maand; lege perioden ertussen blijven zichtbaar
function bars(list) {
  const first = new Date(list[0].start); first.setHours(0, 0, 0, 0);
  const last = new Date(list[list.length - 1].start); last.setHours(0, 0, 0, 0);
  const span = Math.round((last - first) / 864e5) + 1;
  const unit = span <= 14 ? 'day' : span <= 98 ? 'week' : 'month';
  const cur = new Date(first);
  if (unit === 'week') cur.setDate(cur.getDate() - ((cur.getDay() + 6) % 7));
  if (unit === 'month') cur.setDate(1);
  const out = [];
  while (cur <= last) {
    const from = cur.getTime();
    const label = unit === 'day' ? fmt(cur, { weekday: 'short', day: 'numeric' }) : unit === 'week' ? fmt(cur, { day: 'numeric', month: 'short' }) : fmt(cur, { month: 'short' });
    if (unit === 'day') cur.setDate(cur.getDate() + 1); else if (unit === 'week') cur.setDate(cur.getDate() + 7); else cur.setMonth(cur.getMonth() + 1);
    out.push({ label, xp: list.filter((h) => h.start >= from && h.start < cur.getTime()).reduce((a, h) => a + (h.xp || 0), 0) });
  }
  return { unit, bars: out };
}

export function wrapped(hist, year) {
  const list = hist.filter((h) => new Date(h.start).getFullYear() === year).sort((a, b) => a.start - b.start);
  if (!list.length) return null;
  const sum = (f) => list.reduce((a, h) => a + (f(h) || 0), 0);
  const skills = {}, days = {};
  for (const h of list) {
    const d = (days[dayKey(new Date(h.start))] ||= { at: h.start, xp: 0, sk: {} });
    d.xp += h.xp || 0;
    for (const s of h.skills || []) {
      skills[s.skill] = (skills[s.skill] || 0) + (s.xp || 0);
      const k = (d.sk[s.skill] ||= { skill: s.skill, from: s.from, to: s.to, xp: 0 });
      k.from = Math.min(k.from, s.from); k.to = Math.max(k.to, s.to); k.xp += s.xp || 0;
    }
  }
  const all = Object.values(days);
  const bd = all.reduce((a, d) => (d.xp > a.xp ? d : a), all[0]);
  // Het hoogtepunt van die dag: de skill met de meeste XP die ook echt een level steeg
  const jump = Object.values(bd.sk).filter((s) => s.to > s.from).sort((a, b) => b.xp - a.xp)[0] || null;
  const longest = list.reduce((a, h) => (h.end - h.start > a.end - a.start ? h : a), list[0]);
  return {
    year, ...bars(list), xp: sum((h) => h.xp), levels: sum((h) => h.levels), ms: sum((h) => h.end - h.start), quests: sum((h) => h.quests?.length), gp: sum((h) => h.gp),
    sessions: list.length, days: all.filter((d) => d.xp > 0).length, since: list[0].start,
    top: Object.entries(skills).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([skill, xp]) => ({ skill, xp })),
    best: bd.xp ? { at: bd.at, xp: bd.xp, jump } : null, longest: { at: longest.start, ms: longest.end - longest.start },
  };
}

export function bigXp(n) {
  const f = (v, d) => v.toLocaleString('nl-NL', { maximumFractionDigits: d });
  if (n >= 1e9) return `${f(n / 1e9, 1)} miljard XP`;
  if (n >= 1e6) return `${f(n / 1e6, 1)} miljoen XP`;
  return `${f(n, 0)} XP`;
}
export function wrappedText(w) {
  const h = Math.round(w.ms / 36e5);
  const a = `in ${w.days} ${w.days === 1 ? 'dag' : 'dagen'} en ${h < 1 ? 'minder dan een uur' : `${h} uur`} spelen.`;
  if (!w.best) return a;
  const d = fmt(new Date(w.best.at), { weekday: 'long', day: 'numeric', month: 'long' });
  return w.best.jump ? `${a} Op ${d} ging ${w.best.jump.skill} van ${w.best.jump.from} naar ${w.best.jump.to}.` : `${a} Je beste dag was ${d}.`;
}
