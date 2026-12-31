// Logboek (RS3): je sessies en je Adventurer's Log samen. Wat gebeurde er wanneer? Puur rekenwerk.
import { curGame } from './games.js';
import { bossName, bossOf } from './bosses.js';
import { skillScene, bossScene, placeScene } from './world.js';
import { kindOf, dropItem, dropFrom } from './advlog.js';

const H = 36e5, MARGIN = 2 * 60e3;
export const levelsOf = (s) => (s.skills || []).reduce((a, x) => a + Math.max(0, (x.to || 0) - (x.from || 0)), 0);
export { bossOf };

// Log-regel → { t, k, name, n, text }. k: level, quest, kill, drop of total (total level gehaald)
export function readLog(list) {
  const out = [];
  for (const e of list || []) {
    const t = Date.parse(e?.date), txt = String(e?.text || ''), more = String(e?.details || '');
    if (!t) continue;
    let m;
    if ((m = txt.match(/^([\d,.]+) Total levels gained/i))) out.push({ t, k: 'total', name: 'Total level', n: Number(m[1].replace(/\D/g, '')) });
    else if ((m = txt.match(/^Levelled up (?:all skills over )?([A-Z][a-z]+)\b/)) || (m = txt.match(/^I levelled (?:up )?(?:my )?([A-Z][a-z]+)/))) { const n = more.match(/now level (\d+)/i); if (n) out.push({ t, k: 'level', name: m[1], n: Number(n[1]) }); }
    else if ((m = txt.match(/^Quest complete:\s*(.+?)\s*$/i))) out.push({ t, k: 'quest', name: m[1] });
    else if (kindOf(e) === 'kill' && !/dungeons_boss/.test(e.type || '') && (m = txt.match(/^I (?:killed|defeated)\s+(?:(\d+)\s+)?(?:the\s+)?(.+?)\.?$/i))) { const b = bossOf(m[2]); out.push({ t, k: 'kill', name: b ? bossName(b) : m[2], n: Number(m[1]) || 1, ...(b ? { boss: b.key } : {}) }); }
    else if (kindOf(e) === 'drop' && dropItem(e)) { const b = bossOf(dropFrom(e) || ''); out.push({ t, k: 'drop', name: dropItem(e), ...(b ? { from: b.key } : {}) }); }
  }
  return out.map((e) => ({ ...e, text: e.k === 'kill' ? `${e.n}× ${e.name}` : e.n ? `${e.name} ${e.n}` : e.name })).sort((a, b) => a.t - b.t);
}

export const eventsIn = (s, ev) => ev.filter((e) => e.t >= s.start - MARGIN && e.t <= s.end + MARGIN);

const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}` : l[0]);
// Wat was het belangrijkste van deze sessie? Boss, dan je grootste sprong, dan quests.
export function sessionTitle(s, ev = []) {
  const bosses = [...new Set(ev.filter((e) => e.boss).map((e) => e.name))];
  if (bosses.length) return bosses.length > 2 ? `${bosses.length} bosses verslagen` : `${and(bosses)} verslagen`;
  const up = (s.skills || []).filter((x) => x.to > x.from).sort((a, b) => (b.to - b.from) * Math.sqrt(b.xp || 1) - (a.to - a.from) * Math.sqrt(a.xp || 1))[0];
  if (up && up.to - up.from > 1) return `${up.skill} van ${up.from} naar ${up.to}`;
  if (up) return `${up.skill} ${up.to} gehaald`;
  if (s.quests?.length) return `${s.quests[0]} uitgespeeld`;
  if (s.xp > 0 && s.skills?.[0]) return `${s.skills[0].skill} getraind`;
  return ev.length ? ev[ev.length - 1].text : 'Even rondgelopen';
}
export function sessionScene(s, ev = []) {
  const b = ev.find((e) => e.boss);
  if (b) return bossScene(b.boss);
  return skillScene(s.skills?.find((x) => x.xp > 0)?.skill) || placeScene(curGame(), s.quests?.length ? 'avontuur' : 'vandaag');
}

// Labels op de tijdlijn: het belangrijkste eerst, en nooit over elkaar heen. x en breedte in pixels.
export function placeEvents(s, ev, width, { rows = 3, char = 9.2, pad = 72 } = {}) {
  const rank = { total: 0, kill: 0, quest: 0, drop: 1, level: 2 }, lanes = Array.from({ length: rows }, () => []), out = [], span = Math.max(1, s.end - s.start);
  for (const e of [...ev].sort((a, b) => rank[a.k] - rank[b.k] || b.t - a.t)) {
    const x = 8 + Math.min(1, Math.max(0, (e.t - s.start) / span)) * (width - 16), w = e.text.length * char + pad;
    if (w > width) continue;
    const right = x + w > width, a = right ? x - w : x, b = right ? x : x + w;
    if (a < 0) continue;
    const lane = lanes.findIndex((l) => l.every(([p, q, dot]) => (b < p - 6 || a > q + 6) && Math.abs(dot - x) > 12));
    if (lane < 0) continue;
    // De lijn van een lager label loopt door de rijen erboven: die moeten daar vrij zijn
    if (lanes.slice(0, lane).some((l) => l.some(([p, q]) => x > p + 2 && x < q - 2))) continue;
    lanes[lane].push([a, b, x]);
    out.push({ ...e, x, lane, right });
  }
  return { items: out.sort((a, b) => a.t - b.t), rows: lanes.filter((l) => l.length).length };
}

// Per dag waarop je speelde: blokken van middernacht tot middernacht (een sessie over 12 uur 's nachts staat op beide dagen)
export function playDays(list) {
  const days = new Map();
  for (const s of list) {
    if (!(s.end > s.start)) continue;
    for (const d = new Date(s.start), i = d.setHours(0, 0, 0, 0); d.getTime() < s.end; d.setDate(d.getDate() + 1)) { // eslint-disable-line no-unused-vars
      const from = d.getTime(), next = new Date(from); next.setDate(next.getDate() + 1);
      const len = next.getTime() - from, a = Math.max(s.start, from), b = Math.min(s.end, next.getTime());
      if (b > a) days.set(from, [...(days.get(from) || []), { s, left: ((a - from) / len) * 100, width: ((b - a) / len) * 100 }]);
    }
  }
  return [...days].sort((a, b) => b[0] - a[0]).map(([at, blocks]) => ({ at, blocks }));
}

export function records(list) {
  const top = (f) => list.reduce((a, s) => (f(s) > (a ? f(a) : 0) ? s : a), null);
  const rate = (s) => (s.end - s.start >= 30 * 60e3 ? (s.xp || 0) / ((s.end - s.start) / H) : 0);
  return [['xp', 'Meeste XP', (s) => s.xp || 0], ['levels', 'Meeste levels', levelsOf], ['rate', 'Snelste XP', rate], ['long', 'Langste sessie', (s) => s.end - s.start]]
    .map(([id, label, f]) => { const s = top(f); return s ? { id, label, s, v: f(s) } : null; }).filter(Boolean);
}
