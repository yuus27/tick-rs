// PvM en Quests in het nieuwe ontwerp (RS3). Puur rekenwerk.
import { questHours } from './questroute.js';
import { onRoute } from './bosses.js';

// Wie staat er in de zaal, hoe groot, en wie is de volgende?
export function hallOf(plan, max = 6) {
  const done = plan.list.filter((x) => x.status === 'done').sort((a, b) => b.kills - a.kills);
  const top = Math.max(1, done[0]?.kills || 1);
  const stand = done.slice(0, max).map((x) => ({ ...x, size: Math.round(46 + 54 * Math.sqrt((x.kills || 0) / top)) }));
  const next = plan.next || [...plan.list].filter((x) => x.status === 'locked' && !x.immune && onRoute(x.b)).sort((a, b) => a.miss.length - b.miss.length)[0] || null;
  return { stand, more: done.length - stand.length, kills: Math.max(plan.total || 0, done.reduce((a, x) => a + x.kills, 0)), least: !!plan.total || done.some((x) => x.least), next };
}
// next = je volgende boss mét het oordeel over je gear en Prayer, dan zegt deze regel hetzelfde als Overview
export function missingLine(x, next = null) {
  const l = x.skills.filter((s) => !s.ok).map((s) => `${s.s} ${s.l}, je hebt ${s.have}`), q = x.quests.filter((r) => r.ok === false).map((r) => r.q);
  if (l.length) return `Je mist ${l[0]}.`;
  if (q.length) return `Doe eerst ${q[0]}.`;
  if (next?.a) return next.a.verdict === 'ready' ? 'Je kunt hem nu aan.' : next.a.verdict === 'almost' ? 'Het kan, maar het wordt krap.' : next.a.no.length ? 'Je mag naar binnen, maar je bent nog niet sterk genoeg.' : 'Je levels kloppen.';
  return 'Je voldoet aan de eisen.';
}
// Je laatste reeks kills: tot er meer dan drie uur tussen zit
export function lastRun(events, maxBars = 14) {
  const k = events.filter((e) => e.boss).sort((a, b) => b.t - a.t);
  if (!k.length) return null;
  const run = [k[0]];
  for (const e of k.slice(1)) { if (run[run.length - 1].t - e.t > 3 * 36e5) break; run.push(e); }
  run.reverse();
  return { n: run.reduce((a, e) => a + e.n, 0), start: run[0].t, end: run[run.length - 1].t, names: [...new Set(run.map((e) => e.name))], bars: run.slice(-maxBars).map((e) => ({ t: e.t, n: e.n, name: e.name })) };
}

// ---------- quests ----------
export function questTime(len) {
  const h = questHours(len);
  return h <= 0.2 ? 'Een kwartiertje' : h <= 0.35 ? 'Ongeveer 20 minuten' : h <= 0.6 ? 'Ruim een half uur' : h <= 0.9 ? 'Bijna een uur' : h <= 1.25 ? 'Ruim een uur' : h <= 1.75 ? 'Bijna 2 uur' : h <= 2.5 ? 'Ongeveer 2,5 uur' : h <= 3.5 ? 'Ongeveer 3,5 uur' : 'Een hele dag';
}
export function questGain(q) {
  const j = q.jumps?.[0];
  if (j?.to > j?.from) return `${j.skill} ${j.from} naar ${j.to}`;
  if (j) return `${j.xp >= 1e4 ? `${Math.round(j.xp / 1e3)}K` : j.xp.toLocaleString('nl-NL')} ${j.skill}-XP`;
  if (q.ch?.length) return 'XP naar keuze';
  return q.qp ? `${q.qp} ${q.qp === 1 ? 'quest point' : 'quest points'}` : 'Quest';
}
// Quests die je dichter bij een boss brengen: de vereiste quests zelf (met wat daarvoor moet), en quests met XP in een skill die je mist
export function questsForBoss(x, quests, missing) {
  if (!x) return [];
  const by = new Map(quests.map((q) => [q.n, q])), out = [], seen = new Set();
  const add = (n, depth) => { const q = by.get(n); if (!q || seen.has(n) || !(n in missing) || depth > 6) return; seen.add(n); for (const p of missing[n]?.quests || []) add(p, depth + 1); out.push(q); };
  for (const r of x.quests) if (r.ok === false) add(r.q, 0);
  const sk = new Set(x.skills.filter((s) => !s.ok).map((s) => s.s));
  const free = (q) => { const m = missing[q.n]; return m && !m.levels.length && !m.quests.length && !m.qp; };
  const gain = (q) => Object.entries(q.xp || {}).reduce((a, [s, v]) => a + (sk.has(s) ? v : 0), 0);
  for (const q of quests.filter((y) => !seen.has(y.n) && !y.se && free(y) && gain(y) > 0).sort((a, b) => gain(b) - gain(a))) out.push(q);
  return out;
}
// Vorm van een tegel in het mozaïek: de eerste groot, daarna af en toe een brede
export const tileOf = (i, n) => (i === 0 ? 'a' : n > 5 && (i === 3 || i === 6) ? 'w' : '');
// Een quest die je hebt gedaan, met alles wat je daarvoor af moest hebben (quests waar je alleen aan begonnen hoefde te zijn niet)
export function doneWith(title, quests) {
  const by = new Map(quests.map((q) => [q.n, q])), out = new Set(), todo = [title];
  while (todo.length) { const n = todo.pop(); if (out.has(n) || !by.has(n)) continue; out.add(n); for (const r of by.get(n).q || []) if (!r.part) todo.push(r.n); }
  return [...out];
}
