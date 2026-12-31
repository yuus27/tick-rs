// Unlocks (RS3): wat komt er vrij als je alleen déze skill traint? Quests, bosses en money-methodes. Puur rekenwerk.
import { xpFor } from './xp.js';
import { skillMax, curGame } from './games.js';
import { bossName } from './bosses.js';

export function unlockTracks({ quests = [], missing = {}, bosses = [], methods = [], levels = {}, xp = {} }) {
  const by = {};
  const add = (skill, level, item) => { if (skill in levels && level <= skillMax(curGame(), skill)) (by[skill] ||= []).push({ level, ...item }); };
  for (const q of quests) {
    const m = missing[q.n];
    if (!m || q.se || m.quests.length || m.qp || m.levels.length !== 1) continue;
    add(m.levels[0][0], m.levels[0][1], { type: 'quest', title: q.n, im: q.im || null });
  }
  for (const x of bosses) {
    const s = x.skills.filter((k) => !k.ok);
    if (x.status !== 'locked' || x.immune || s.length !== 1 || x.quests.some((k) => k.ok === false)) continue;
    add(s[0].s, s[0].l, { type: 'boss', title: bossName(x.b), key: x.b.key });
  }
  for (const m of methods) {
    if (m.status !== 'locked' || m.missQuests?.length || m.missReq?.length !== 1 || m.missReq[0].alts || !(m.profit > 0)) continue;
    add(m.missReq[0].skill, m.missReq[0].level, { type: 'money', title: m.name, page: m.title, profit: m.profit, category: m.category });
  }
  const ORDER = { quest: 0, boss: 1, money: 2 };
  return Object.entries(by).map(([skill, list]) => {
    const cur = levels[skill], have = xp[skill] ?? xpFor(cur, skill);
    // Alleen de beste twee money-methodes per level, anders loopt een skill vol met varianten
    const seen = new Map();
    list = list.sort((a, b) => a.level - b.level || ORDER[a.type] - ORDER[b.type] || (b.profit || 0) - (a.profit || 0)).filter((x) => { if (x.type !== 'money') return true; const n = (seen.get(x.level) || 0) + 1; seen.set(x.level, n); return n <= 2; });
    // Het level met de meeste winst binnen tien levels van het eerste
    const steps = [...new Set(list.map((x) => x.level))].filter((l) => l <= list[0].level + 10);
    const count = (l) => list.filter((x) => x.level <= l).length, xpTo = (l) => Math.max(0, xpFor(l, skill) - have);
    const best = steps.map((l) => ({ l, v: count(l) / Math.max(xpTo(l), 500) ** 0.55 })).sort((a, b) => b.v - a.v || b.l - a.l)[0];
    const most = steps.reduce((a, l) => (count(l) > count(a) ? l : a), steps[0]);
    return { skill, cur, have, list, start: most, score: best.v };
  }).sort((a, b) => b.score - a.score);
}
const TEL = ['niets', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien'];
export function unlockTitle(track, level) {
  if (level <= track.cur) return `${track.skill} staat nu op ${track.cur}`;
  const l = track.list.filter((x) => x.level <= level), n = l.length, q = l.filter((x) => x.type === 'quest').length;
  if (!n) return `${track.skill} ${level} opent nog niets`;
  const w = TEL[n] || n;
  if (q === n) return `${track.skill} ${level} opent ${w} ${n === 1 ? 'quest' : 'quests'}`;
  if (l.every((x) => x.type === 'boss')) return `${track.skill} ${level} opent ${w} ${n === 1 ? 'boss' : 'bosses'}`;
  return `${track.skill} ${level} opent ${w} ${n === 1 ? 'ding' : 'dingen'}`;
}

// ---------- achievements per plek ----------
const TIER = { beginner: 0, easy: 1, medium: 2, hard: 3, elite: 4 };
// "Easy Lumbridge" → { area: 'Lumbridge', tier: 1 }
export function areaOf(a) {
  if (a.c1 !== 'Area Tasks') return null;
  const m = String(a.c2 || '').match(/^(Beginner|Easy|Medium|Hard|Elite)\s+(.+)$/i);
  return m ? { area: m[2].trim(), tier: TIER[m[1].toLowerCase()] } : null;
}
export function areaRounds(judged) {
  const m = new Map();
  for (const a of judged) {
    const x = areaOf(a);
    if (!x || a.status !== 'ready') continue;
    if (!m.has(x.area)) m.set(x.area, { area: x.area, tasks: [], rs: 0 });
    const r = m.get(x.area); r.tasks.push({ ...a, tier: x.tier, sure: !!a.rq?.length }); r.rs += a.rs;
  }
  // Eerst wat tick. zeker weet (de wiki noemt eisen en je haalt ze), dan van makkelijk naar zwaar
  for (const r of m.values()) r.tasks.sort((a, b) => a.tier - b.tier || b.sure - a.sure || a.n.localeCompare(b.n));
  return [...m.values()].sort((a, b) => b.tasks.length - a.tasks.length);
}
// Nog hooguit drie levels in één skill, verder niets
export function almostAch(judged, max = 6) {
  const out = [], seen = new Set();
  for (const a of judged) {
    if (a.status !== 'locked' || a.c1 === 'Group Ironman' || a.rq.some((r) => r.ok === false && r.t !== 's')) continue;
    const s = a.rq.filter((r) => r.ok === false);
    if (s.length !== 1 || s[0].l - s[0].have > 3 || /^\w+ \d+$/.test(a.n)) continue;
    out.push({ ...a, skill: s[0].n, need: s[0].l, have: s[0].have });
  }
  // Hooguit twee per skill, anders vult één skill alles
  return out.sort((a, b) => (a.need - a.have) - (b.need - b.have) || b.rs - a.rs).filter((a) => { const n = [...seen].filter((k) => k.startsWith(`${a.skill}:`)).length; if (n >= 2) return false; seen.add(`${a.skill}:${a.n}`); return true; }).slice(0, max);
}
