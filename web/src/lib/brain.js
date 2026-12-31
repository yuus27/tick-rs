// Het brein van tick.: één volgorde voor alle pagina's. Elke stap krijgt een waarde uit wat hij opent, wat hij oplevert, hoelang hij
// duurt, of hij bij een goal hoort en hoe je zelf speelt. Puur rekenwerk, zonder AI: dezelfde invoer geeft altijd hetzelfde antwoord.
import { curGame } from './games.js';
import { bossName } from './bosses.js';
import { xpFor } from './xp.js';
import { questHours } from './questroute.js';
import { bossOfMethod, gpOf } from './realprofit.js';
import { safeMoney } from './dayplan.js';

const DAY = 864e5;
const low = (s) => String(s || '').toLowerCase();
const and = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}`);

// ---------- hoe speel jij ----------
// Waar je sessies van de laatste 30 dagen uit bestonden. Te weinig gegevens = neutraal (alles 1), dus een nieuwe speler krijgt geen gok.
const FIGHT = new Set(['Attack', 'Strength', 'Defence', 'Ranged', 'Magic', 'Necromancy', 'Constitution', 'Hitpoints', 'Slayer']);
export function playstyle({ hist = [], kills = [], now = Date.now() } = {}) {
  const l = hist.filter((h) => h.end > now - 30 * DAY), n = l.length;
  const flat = { quest: 1, skill: 1, boss: 1, money: 1, n, main: null };
  if (n < 5) return flat;
  const has = (f) => l.filter(f).length / n;
  const share = {
    quest: has((h) => h.quests?.length > 0), money: has((h) => h.gp > 0),
    skill: has((h) => (h.skills || []).some((s) => !FIGHT.has(s.skill) && s.xp > 0)),
    boss: has((h) => kills.some((k) => k.t >= h.start && k.t <= h.end)),
  };
  // Van 0,85 (doe je nooit) tot 1,2 (doe je elke keer): het duwt, het beslist niet alleen
  const w = Object.fromEntries(Object.entries(share).map(([k, v]) => [k, Math.round((0.85 + 0.35 * v) * 100) / 100]));
  return { ...w, n, main: Object.entries(share).sort((a, b) => b[1] - a[1])[0][0] };
}

// ---------- wat hebben je goals nodig ----------
// { skills: Map(skill → { level, goal }), quests: Map(naam → goal), bosses: Map(key → goal), gp: goal | null }
export function goalNeeds(goals = [], { quests = [], missing = {}, levels = {}, list = [] } = {}) {
  const out = { skills: new Map(), quests: new Map(), bosses: new Map(), gp: null };
  const byName = new Map(quests.map((q) => [low(q.n), q]));
  const skill = (s, l, g) => { if (s && l > (levels[s] ?? 1) && !(out.skills.get(s)?.level >= l)) out.skills.set(s, { level: l, goal: g }); };
  const quest = (n, g, seen = new Set()) => {
    const q = byName.get(low(n));
    if (!q || seen.has(q.n) || !(q.n in missing)) return; // niet in missing = al gehaald of onbekend
    seen.add(q.n);
    if (!out.quests.has(q.n)) out.quests.set(q.n, g);
    for (const [s, l] of missing[q.n]?.levels || []) skill(s, l, g);
    for (const p of missing[q.n]?.quests || []) quest(p, g, seen);
  };
  for (const g of goals) {
    if (g.game !== curGame() || g.doneAt) continue;
    if (g.type === 'skill') skill(g.skill, g.level || 0, g);
    else if (g.type === 'quest') quest(g.title, g);
    else if (g.type === 'gp' || g.type === 'item') out.gp ||= g;
    else if (g.type === 'plan') {
      for (const s of g.steps || []) { if (s.done) continue; if (s.skill) skill(s.skill, s.level || 0, g); else quest(String(s.text || '').replace(/^Quest: /, ''), g); }
      const b = list.find((x) => low(g.title).includes(low(bossName(x.b))));
      if (b && b.status !== 'done') { out.bosses.set(b.b.key, g); for (const s of b.skills) if (!s.ok) skill(s.s, s.l, g); for (const q of b.quests) if (q.ok === false) quest(q.q, g); }
    }
  }
  return out;
}
const goalName = (g) => g.title || g.name || (g.skill ? `${g.skill} ${g.level || ''}`.trim() : 'je goal');

// Ruwe schatting van XP per uur, alleen om te wegen; tick. laat dit getal nergens zien
const XPH = [[20, 9e3], [40, 22e3], [60, 45e3], [80, 8e4], [99, 13e4]];
export const roughHours = (skill, from, to, have) => Math.max(0, xpFor(to, skill) - (have ?? xpFor(from, skill))) / (XPH.find(([l]) => from < l)?.[1] || 18e4);

// ---------- de weging ----------
export function rank({ route = [], quests = [], missing = {}, tracks = [], boss = null, money = [], goals = [], list = [], levels = {}, xp = {}, style = null, recent = null, history = {}, skip = [], onTop = () => 0, now = Date.now() }) {
  const need = goalNeeds(goals, { quests, missing, levels, list }), st = style || playstyle({ now }), out = [];
  const add = (kind, id, base, x, cap = Infinity) => {
    const goal = x.goal || null, score = Math.min(cap, (base + (goal ? 16 : 0)) * (st[kind] || 1) - 13 * Math.min(4, onTop(history, id, now)));
    out.push({ kind, id, score, ...x, goal, why: [...x.why, ...(goal ? [goal.type === 'skill' && goal.skill === x.skill ? `Dit hoort bij je eigen goal, ${goalName(goal)}.` : `Dit brengt je goal ${goalName(goal)} dichterbij.`] : [])] });
  };

  // Quests in de volgorde van je quest route: die weegt al wat een quest oplevert en opent
  // Die volgorde ligt vast (je goals tellen daar al in mee), anders zegt Overview iets anders dan Quest route
  route.filter((q) => q.now).slice(0, 4).forEach((q, i) => {
    const up = (q.jumps || []).filter((j) => j.to > j.from), n = up.reduce((a, j) => a + j.to - j.from, 0), why = [];
    if (up.length) why.push(`${and(up.slice(0, 2).map((j) => `${j.skill} gaat van ${j.from} naar ${j.to}`))}.`);
    if (q.gates?.length) why.push(`Je hebt hem nodig voor ${and(q.gates.slice(0, 2))}.`);
    if (q.opens > 0) why.push(q.opens === 1 ? 'Er wacht nog één andere quest op.' : `Er wachten nog ${q.opens} andere quests op.`);
    if (!why.length) why.push('Je hebt alles wat je nodig hebt om te beginnen.');
    add('quest', `quest:${q.n}`, 56 + Math.min(16, n * 2.5) + Math.min(12, (q.opens || 0) * 1.5) + (q.gates?.length ? 8 : 0) - Math.min(12, Math.max(0, questHours(q.len) - 1) * 4) - i * 7, { quest: q, title: q.n, goal: need.quests.get(q.n), why }, i ? out.at(-1).score - 1 : Infinity);
  });

  // Skills: het level dat per uur training het meeste opent
  // Een boss telt pas als je er qua level bij in de buurt komt en hem alleen aankunt
  const byKey = new Map(list.map((x) => [x.b.key, x.b])), lv = (s) => levels[s] ?? 1, fight = Math.max(lv('Necromancy'), lv('Ranged'), lv('Magic'), Math.min(lv('Attack'), lv('Strength')));
  const near = (x) => { const b = byKey.get(x.key); return !b || (!b.team && fight >= [40, 60, 75, 90][b.t ?? 0] - 5); };
  tracks.slice(0, 8).forEach((t) => {
    const g = need.skills.get(t.skill), level = t.start, l = t.list.filter((x) => x.level <= level), of = (k) => l.filter((x) => x.type === k);
    const q = of('quest'), b = of('boss').filter(near), m = of('money'), h = roughHours(t.skill, t.cur, level, t.have);
    const parts = [...(b.length ? [and(b.slice(0, 2).map((x) => x.title))] : []), ...(q.length ? [q.length === 1 ? q[0].title : `${q.length} quests`] : []), ...(m.length ? [m.length === 1 ? 'een nieuwe manier om geld te verdienen' : `${m.length} manieren om geld te verdienen`] : [])];
    add('skill', `skill:${t.skill}`, 48 + Math.min(24, b.length * 9 + q.length * 4 + m.length * 2) - Math.min(20, h * 3) + (recent === t.skill ? 6 : 0), { skill: t.skill, level, cur: t.cur, left: Math.max(0, xpFor(level, t.skill) - t.have), title: `${t.skill} ${level}`, opens: l.filter((x) => x.type !== 'boss' || near(x)), goal: g?.goal, why: parts.length ? [`Dan kun je beginnen aan ${and(parts)}.`] : ['Dit level opent een boss voor later.'] });
  });
  // Een skill-goal die verder niets opent telt ook mee: je koos hem zelf
  for (const [s, g] of need.skills) if (!out.some((x) => x.skill === s)) { const cur = levels[s] ?? 1, to = Math.min(g.level, cur + 10); add('skill', `skill:${s}`, 46 - Math.min(16, roughHours(s, cur, to, xp[s]) * 2) + (recent === s ? 6 : 0), { skill: s, level: to, cur, left: Math.max(0, xpFor(to, s) - (xp[s] ?? xpFor(cur, s))), title: `${s} ${to}`, opens: [], goal: g.goal, why: [] }); }

  if (boss?.ok) {
    const tight = boss.a?.verdict === 'almost', b = boss.x.b;
    add('boss', `boss:${b.key}`, tight ? 52 : boss.a?.verdict === 'check' ? 58 : 66, { boss, title: bossName(b), goal: need.bosses.get(b.key), why: [tight ? 'Je mag naar binnen, maar het wordt krap.' : boss.a?.verdict === 'check' ? 'Je levels kloppen. Vink je gear af, dan weet je het zeker.' : 'Je levels, gear en Prayer zijn sterk genoeg.'] });
  }
  const best = money.filter(safeMoney).sort((p, q) => gpOf(q) - gpOf(p))[0];
  if (best) add('money', `money:${best.name}`, 50, { money: best, title: best.name, goal: need.gp, why: ['Van alles wat je nu kunt doen levert dit het meeste gp op, zonder je halve cash in te leggen.'] });

  const order = out.filter((x) => !skip.includes(x.id)).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return { order, next: order[0] || null, need, style: st, of: (kind) => order.find((x) => x.kind === kind) || null };
}

// ---------- Play now ----------
// Zelfde keuzes als de rest van tick.: wat het brein kiest staat vooraan, en een boss die je niet aankunt doet niet mee.
export function tuneAdvice(adv, brain, weak = new Set()) {
  if (!adv?.ready || !brain) return adv;
  const okBoss = (m) => { const b = bossOfMethod(m.title); return !b || !weak.has(b.key); };
  const q = brain.of('quest'), s = brain.of('skill'), m = brain.of('money');
  // Hoe eerder het brein hem noemt, hoe hoger de score. Kent de adviseur de stap niet, dan komt hij erbij.
  const score = (k) => 140 - 8 * brain.order.indexOf(k);
  const lift = (list, hit, k, make) => { if (!k) return list; const x = list.find(hit); return [x ? { ...x, score: score(k), reasons: [...k.why, ...x.reasons] } : { ...make(), score: score(k), reasons: k.why }, ...list.filter((y) => y !== x)]; };
  return {
    ...adv,
    quests: lift(adv.quests, (x) => low(x.questTitle) === low(q?.title), q, () => ({ id: `q:${q.title}`, kind: 'quest', icon: 'quest', title: q.title, questTitle: q.title, sub: 'Quest', mins: Math.round(questHours(q.quest.len) * 60), fixed: true, qp: q.quest.qp || 0, ups: (q.quest.jumps || []).filter((j) => j.to > j.from), rank: 0, checked: true, to: `#/quests/${encodeURIComponent(q.title)}`, cta: 'Open quest' })),
    train: lift(adv.train, (x) => x.skill === s?.skill && !x.quick, s, () => ({ id: `t:${s.skill}:${s.level}`, kind: 'skill', skill: s.skill, title: `${s.skill} ${s.cur} naar ${s.level}`, sub: '', need: s.left, est: null, method: null, xph: null, opens: s.opens, to: `#/skills/${encodeURIComponent(s.skill)}`, cta: 'Zo train je het' })),
    money: lift(adv.money.filter(okBoss), (x) => x.title === m?.title, m, () => ({ id: `m:${m.title}`, kind: 'money', icon: 'coins', title: m.title, sub: m.money.category || '', profit: gpOf(m.money), intensity: m.money.intensity || '', category: m.money.category || '', to: '#/money', cta: 'Bekijk Money making' })),
    runs: adv.runs.filter(okBoss),
  };
}
