// De laatste dag waarop je iets deed, uit je Adventurer's Log. Voor Progress als er nog geen metingen zijn. Puur rekenwerk.
export function lastDay(events) {
  const l = (events || []).filter((e) => ['quest', 'kill', 'level', 'drop'].includes(e.k));
  if (!l.length) return null;
  const d = new Date(l.at(-1).t).toDateString(), on = l.filter((e) => new Date(e.t).toDateString() === d).reverse();
  const quests = [...new Set(on.filter((e) => e.k === 'quest').map((e) => e.name))], kills = new Map(), ups = new Map();
  for (const e of on.filter((x) => x.k === 'kill')) { const c = kills.get(e.name) || { name: e.name, boss: e.boss || null, n: 0 }; c.n += e.n || 1; kills.set(e.name, c); }
  for (const e of on.filter((x) => x.k === 'level')) ups.set(e.name, Math.max(ups.get(e.name) || 0, e.n));
  return { t: l.at(-1).t, quests, kills: [...kills.values()].sort((a, b) => !!b.boss - !!a.boss || b.n - a.n), drops: [...new Set(on.filter((e) => e.k === 'drop').map((e) => e.name))], ups: [...ups].sort((a, b) => b[1] - a[1]) };
}
