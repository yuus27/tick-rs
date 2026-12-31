// tick. beweegt met je mee (RS3): waar ben je nu mee bezig, wat opent je nieuwe level, en wat leverde je sessie op?
// Alles komt uit je XP en je Adventurer's Log. Jagex werkt die met vertraging bij, dus de tijden in het log gaan voor.
// Puur rekenwerk (geen React).
import { bossName, RS3_BOSSES } from './bosses.js';
import { skillScene, bossScene, questScene, placeScene } from './world.js';
import { skillMax, curGame } from './games.js';
import { goalTargetXp } from './xptrack.js';
import { nl, short } from './format.js';

const MIN = 60e3, H = 3600e3, DAY = 24 * H;
export const COMBAT = new Set(['Attack', 'Strength', 'Defence', 'Constitution', 'Hitpoints', 'Ranged', 'Magic', 'Prayer', 'Necromancy', 'Slayer', 'Summoning']);
const and = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}`);
const plural = (n, one, many) => `${nl(n)} ${n === 1 ? one : many}`;

// ---------- hartslag van je sessie ----------
// Bij elke verversing: welke skill kreeg XP sinds de vorige keer? Geeft de bijgewerkte sessie, of null als er niets veranderde.
export function pulseOf(active, skills, now = Date.now()) {
  const start = active?.snap?.skills;
  if (!start || !skills?.length || !Object.keys(start).length) return null;
  const seen = active.seen || Object.fromEntries(Object.entries(start).map(([n, s]) => [n, [s.level, s.xp]]));
  const next = {}, xp = {}, up = {};
  for (const s of skills) {
    if (s.name === 'Overall' || s.xp == null) continue;
    next[s.name] = [s.level, s.xp];
    const was = seen[s.name];
    if (!was || was[1] == null) continue;
    if (s.xp > was[1]) xp[s.name] = s.xp - was[1];
    if (s.level > was[0]) up[s.name] = [was[0], s.level];
  }
  if (!Object.keys(xp).length && active.seen) return null;
  const pulse = Object.keys(xp).length ? [...(active.pulse || []), { t: now, xp, ...(Object.keys(up).length ? { up } : {}) }].slice(-60) : active.pulse || [];
  return { ...active, seen: next, pulse };
}
const topOf = (xp) => Object.entries(xp || {}).sort((a, b) => b[1] - a[1])[0] || null;

// Alles uit je log dat bij deze sessie hoort
export const inSession = (events, start, end = Infinity) => (events || []).filter((e) => e.t >= start - 2 * MIN && e.t <= end + 2 * MIN);

// ---------- wat doe je nu ----------
// → { kind: 'boss' (kills), 'drop' (boss zonder kills in het log), 'quest', 'skill' of 'start' (nog niets bekend) }
export function activityOf({ events = [], active, focus = null, now = Date.now() }) {
  const ev = inSession(events, active.startedAt, now);
  const last = (f) => ev.reduce((a, e) => (f(e) && (!a || e.t >= a.t) ? e : a), null);
  const fight = last((e) => e.boss || e.from), quest = last((e) => e.k === 'quest'), lvl = last((e) => e.k === 'level');
  const beat = (active.pulse || []).at(-1) || null, top = topOf(beat?.xp);
  let skill = top ? { name: top[0], t: beat.t } : null;
  if (lvl && (!skill || lvl.t > skill.t)) skill = { name: lvl.name, t: lvl.t };
  // Tijdens een boss krijg je ook combat XP: dan gaat de boss voor, tot je er een tijdje geen meer versloeg
  const boss = fight && (!skill || skill.t <= fight.t || (COMBAT.has(skill.name) && skill.t - fight.t < 25 * MIN)) ? fight : null;
  const t = boss?.t ?? skill?.t ?? 0;
  if (quest && quest.t >= t - 5 * MIN && now - quest.t < 40 * MIN) return { kind: 'quest', name: quest.name, t: quest.t };
  if (boss) {
    const key = boss.boss || boss.from, kills = ev.filter((e) => e.boss === key), n = kills.reduce((a, e) => a + e.n, 0);
    const b = RS3_BOSSES.find((x) => x.key === key);
    return { kind: n ? 'boss' : 'drop', key, name: b ? bossName(b) : boss.name, n, t: boss.t, drops: ev.filter((e) => e.from === key) };
  }
  if (skill) return { kind: 'skill', name: skill.name, t: skill.t };
  return { kind: 'start', name: focus, t: active.startedAt };
}
export function activityScene(a, questImg = null) {
  if (!a) return null;
  if (a.kind === 'boss' || a.kind === 'drop') return bossScene(a.key);
  if (a.kind === 'quest') return (questImg && questScene(a.name, questImg)) || placeScene(curGame(), 'avontuur');
  return skillScene(a.name) || placeScene(curGame(), 'vandaag');
}

// De strook met levels: van waar je begon tot net voorbij waar je bent. gain = regels uit session.diff
export function stripOf(a, gain, views, max = 9) {
  const rows = gain?.skills || [];
  const row = a.kind === 'skill' ? rows.find((r) => r.skill === a.name) : [...rows].sort((p, q) => (q.to - q.from) - (p.to - p.from) || (q.xp || 0) - (p.xp || 0))[0];
  const name = row?.skill || (a.kind === 'skill' || a.kind === 'start' ? a.name : null), v = views[name];
  if (!v || v.shown == null) return null;
  const top = v.top, to = v.shown, from = Math.min(row?.from ?? to, to);
  const first = Math.max(from, to - max + 2), end = Math.min(top, Math.max(to + 1, first + 4));
  return { skill: name, from, to, up: to - from, xp: row?.xp || 0, toNext: v.toNext, prog: v.prog, cells: Array.from({ length: end - first + 1 }, (_, i) => first + i) };
}

// ---------- wat opent een level ----------
const PRAYERS = { 37: 'Protect from Magic', 40: 'Protect from Ranged', 43: 'Protect from Melee', 46: 'Protect from Necromancy' };
const WEAPON = { Attack: 'melee weapons', Ranged: 'ranged weapons', Magic: 'magic weapons', Necromancy: 'Necromancy gear', Defence: 'armour' };
// ctx: { quests, missing, bosses (regels van de ladder), tasks: [{ n, l }] }.
export function opensAt(skill, level, { quests = [], missing = {}, bosses = [], tasks = [] } = {}) {
  const out = [];
  for (const q of quests) {
    if (q.lv?.[skill] !== level || !missing[q.n] || q.se) continue;
    const m = missing[q.n], lv = m.levels.filter(([s]) => s !== skill), n = lv.length + m.quests.length + (m.qp ? 1 : 0);
    const need = [...lv.slice(0, 3).map(([s, l]) => `${s} ${l}`), ...(m.quests.length ? [m.quests.length === 1 ? m.quests[0] : `${m.quests.length} quests`] : []), ...(m.qp ? ['quest points'] : [])];
    out.push(n ? { type: 'quest', w: 50 - n * 5, key: q.n, im: q.im, title: `${q.n} komt dichterbij`, text: `De ${skill}-eis heb je nu. Je mist nog ${and(need)}.`, soon: `haal je de ${skill}-eis van ${q.n}` }
      : { type: 'quest', w: 100, key: q.n, im: q.im, title: `${q.n} kun je nu doen`, text: 'Dit was het laatste dat je voor deze quest nodig had.', soon: `haal je de ${skill}-eis van ${q.n}` });
  }
  for (const x of bosses) {
    if (x.b.req?.[skill] !== level || x.status === 'done') continue;
    const rest = x.miss.filter((m) => m !== `${skill} ${level}`), name = bossName(x.b);
    out.push({ type: 'boss', w: rest.length ? 46 : 95, key: x.b.key, title: rest.length ? `${name} komt dichterbij` : `Je mag nu naar ${name}`, text: rest.length ? `Je mist nog ${and(rest.slice(0, 3))}.` : 'Kijk in Boss prep of je er klaar voor bent.', soon: `haal je de eis van ${name}` });
  }
  if (skill === 'Slayer') { const l = tasks.filter((x) => x.l === level); if (l.length) out.push({ type: 'slayer', w: 70, key: l[0].n, title: `${and(l.slice(0, 2).map((x) => x.n))} ${l.length > 1 ? 'kunnen' : 'kan'} nu je task zijn`, text: 'Je Slayer master kan ze vanaf nu geven.', soon: `krijg je ${and(l.slice(0, 2).map((x) => x.n))} als Slayer task` }); }
  if (skill === 'Prayer' && PRAYERS[level]) out.push({ type: 'prayer', w: 90, key: PRAYERS[level], title: `${PRAYERS[level]} is vrij`, text: 'Zet hem aan als je weet welke aanval eraan komt.', soon: `krijg je ${PRAYERS[level]}` });
  if (WEAPON[skill] && level % 10 === 0 && level >= 20 && level <= 90) out.push({ type: 'gear', w: 60, key: `t${level}`, title: `Klaar voor tier ${level}`, text: `Je ${skill} is hoog genoeg voor tier ${level} ${WEAPON[skill]}.`, soon: `ben je klaar voor tier ${level} ${WEAPON[skill]}` });
  return out.sort((a, b) => b.w - a.w);
}
// De band na een level-up: het belangrijkste dat vrijkomt, of eerlijk dat er niets is
export function levelBand(skill, level, ctx) {
  const l = opensAt(skill, level, ctx), hp = skill === 'Constitution' || skill === 'Hitpoints';
  if (l.length) return { skill, level, ...l[0], more: l.length - 1 };
  let next = null;
  for (let n = level + 1; n <= Math.min(level + 15, skillMax(curGame(), skill)) && !next; n++) { const o = opensAt(skill, n, ctx)[0]; if (o) next = { n, o }; }
  return { skill, level, type: null, title: hp ? `${nl(level * 100)} life points` : 'Nog niets nieuws', more: 0,
    text: next ? `Op ${next.n} ${next.o.soon}.` : hp ? 'Je kunt weer iets meer hebben.' : level >= skillMax(curGame(), skill) ? 'Dit is de max van deze skill.' : 'In de levels hierna zit ook geen quest- of boss-eis.' };
}
// Wat net gebeurde: je nieuwste level of drop, zolang hij vers is
export function freshMoment({ events = [], active, now = Date.now(), ttl = 30 * MIN }) {
  const list = inSession(events, active.startedAt, now).filter((e) => e.k === 'level' || e.k === 'drop').map((e) => ({ t: e.t, kind: e.k, name: e.name, n: e.n, from: e.from }));
  // Zonder openbaar log weet tick. je levels alleen uit je XP
  if (!events.some((e) => e.k === 'level' && now - e.t < 30 * DAY)) for (const p of active.pulse || []) for (const [s, [, to]] of Object.entries(p.up || {})) if (!list.some((e) => e.kind === 'level' && e.name === s && e.n >= to)) list.push({ t: p.t, kind: 'level', name: s, n: to });
  const last = list.filter((e) => now - e.t < ttl && e.t <= now + 2 * MIN).sort((a, b) => b.t - a.t || (b.kind === 'drop') - (a.kind === 'drop') || (b.n || 0) - (a.n || 0))[0];
  if (!last) return null;
  if (last.kind === 'drop') last.times = events.filter((e) => e.k === 'drop' && e.name === last.name && e.t <= last.t).length;
  return last;
}
// Zeldzame drop die je nog niet hebt: hoe groot was de kans dat hij er al was? items = regels van je collection log
export function luckOf(items, kills) {
  const x = (items || []).filter((i) => !i.found && i.p > 0 && i.p < 0.2 && !i.from).sort((a, b) => b.p - a.p)[0];
  if (!x || !(kills > 0)) return null;
  return { name: x.n.replace(/ \((?:pet|override|incomplete)\)$/, ''), one: Math.round(1 / x.p), chance: 1 - (1 - x.p) ** kills };
}

// ---------- het verslag ----------
export function durText(ms) {
  const m = Math.max(1, Math.round(ms / MIN)), h = Math.round(m / 30) / 2;
  if (m < 50) return plural(m, 'minuut', 'minuten');
  if (m < 70) return 'een uur';
  if (h === 1.5) return 'anderhalf uur';
  return `${h.toLocaleString('nl-NL')} uur`;
}
// Sessies die bij elkaar horen: nooit meer dan vier uur pauze ertussen
export function eveningOf(hist) {
  const l = [...(hist || [])].filter((h) => h.end > h.start).sort((a, b) => b.start - a.start);
  if (!l.length) return [];
  const out = [l[0]];
  for (const h of l.slice(1)) { if (out[0].start - h.end > 4 * H || l[0].end - h.start > 18 * H) break; out.unshift(h); }
  return out;
}
const partOf = (list) => { const h = new Date(list[0].start).getHours(), e = list.at(-1); const long = e.end - list[0].start > 9 * H; return long ? 'Je hele dag' : h < 5 ? 'Je hele nacht' : h < 12 ? 'Je hele ochtend' : h < 17 ? 'Je hele middag' : 'Je hele avond'; };
// list = de sessies van dit verslag, events = readLog. value(key) = gemiddelde GP per kill of null
export function reportOf(list, events, { value = () => null, questImg = () => null } = {}) {
  if (!list?.length) return null;
  const start = list[0].start, end = list.at(-1).end, sk = {};
  for (const h of list) for (const s of h.skills || []) { const k = (sk[s.skill] ||= { skill: s.skill, xp: 0, from: s.from, to: s.to }); k.xp += s.xp || 0; k.from = Math.min(k.from, s.from); k.to = Math.max(k.to, s.to); }
  const skills = Object.values(sk).sort((a, b) => b.xp - a.xp), xp = list.reduce((a, h) => a + (h.xp || 0), 0);
  const ev = list.flatMap((h) => inSession(events, h.start, h.end)).filter((e, i, a) => a.indexOf(e) === i);
  const levels = skills.reduce((a, s) => a + Math.max(0, s.to - s.from), 0);
  const quests = [...new Set([...list.flatMap((h) => h.quests || []), ...ev.filter((e) => e.k === 'quest').map((e) => e.name)])];
  const kills = new Map();
  for (const e of ev) if (e.boss) { const k = kills.get(e.boss) || { key: e.boss, name: e.name, n: 0 }; k.n += e.n; kills.set(e.boss, k); }
  const bosses = [...kills.values()].sort((a, b) => b.n - a.n), drops = ev.filter((e) => e.k === 'drop').reverse();
  const beats = [];
  for (const b of bosses.slice(0, 2)) { const v = value(b.key); beats.push({ w: 2.4, kind: 'boss', scene: bossScene(b.key), fig: true, to: ['bosses', b.key], title: `${nl(b.n)}× ${b.name}`, text: v > 0 && b.n * v >= 1000 ? `Gemiddeld goed voor ${short(b.n * v)} aan drops` : b.n === 1 ? 'Verslagen' : 'Kills in je log' }); }
  for (const q of quests.slice(0, 2)) beats.push({ w: 1.9, kind: 'quest', scene: activityScene({ kind: 'quest', name: q }, questImg(q)), to: ['quests', q], title: q, text: 'Quest gehaald' });
  const seen = new Set();
  for (const d of drops) { if (seen.has(d.name) || seen.size >= 2) continue; seen.add(d.name); const b = d.from && RS3_BOSSES.find((x) => x.key === d.from); beats.push({ w: 1.2, kind: 'drop', scene: d.from ? bossScene(d.from) : placeScene(curGame(), 'geld'), item: d.name, to: ['wiki', d.name], title: d.name, text: b ? `Drop van ${bossName(b)}` : 'Drop' }); }
  const jump = [...skills].sort((a, b) => (b.to - b.from) - (a.to - a.from) || b.xp - a.xp);
  const pick = [...new Set([skills[0], jump[0], ...skills.slice(1), ...jump.slice(1)].filter(Boolean))].filter((s) => s.to > s.from || s.xp >= Math.max(1000, xp * 0.08));
  for (const s of pick.slice(0, Math.max(1, 5 - beats.length))) beats.push({ w: 1.1 + 1.1 * (xp ? s.xp / xp : 0) + (s === jump[0] && s.to > s.from ? 0.4 : 0), kind: 'skill', scene: skillScene(s.skill), to: ['skills', s.skill], title: s.to > s.from ? `${s.skill} ${s.from} naar ${s.to}` : s.skill, text: s.xp ? `+${nl(s.xp)} XP` : 'Level erbij' });
  const played = list.reduce((a, h) => a + h.end - h.start, 0), many = list.length > 1;
  const big = bosses.find((b) => b.n >= 3), up = jump[0]?.to > jump[0]?.from ? jump[0] : null;
  const title = many ? `${partOf(list)}: ${levels ? `${plural(levels, 'level', 'levels')} erbij` : xp ? `+${nl(xp)} XP` : `${plural(quests.length || drops.length, quests.length ? 'quest' : 'drop', quests.length ? 'quests' : 'drops')}`}`
    : big ? `${nl(big.n)}× ${big.name} in ${durText(played)}` : quests.length ? `${and(quests.slice(0, 2))} uitgespeeld` : up && up.to - up.from > 1 ? `${up.skill} van ${up.from} naar ${up.to}` : up ? `${up.skill} ${up.to} gehaald` : bosses[0] ? `${bosses[0].name} verslagen` : xp ? `+${nl(xp)} XP in ${durText(played)}` : drops[0] ? drops[0].name : null;
  if (!title) return null;
  return { id: many ? `avond:${list[0].id}` : list[0].id, many, start, end, played, xp, levels, skills, bosses, quests, drops, title, beats: beats.slice(0, 5) };
}
// Is er een vers verslag? Tot acht uur na het sluiten, en alleen als er echt iets gebeurde
export function freshReport(hist, now = Date.now(), keep = 8 * H) {
  const list = eveningOf(hist), last = list.at(-1);
  return last && now - last.end < keep && now >= last.end - MIN ? { list, last } : null;
}

// ---------- goals die zichzelf ordenen ----------
// Welke skills brengen dit goal verder? miss(title) = { levels: [[skill, level]] } van een quest
export function goalSkills(g, miss = () => null, levels = {}) {
  if (g.type === 'skill') return [g.skill];
  if (g.type === 'quest') { const m = miss(g.title); return m ? m.levels.map(([s]) => s) : (g.skills || []).filter((r) => (levels[r.skill] ?? 1) < r.level).map((r) => r.skill); }
  if (g.type === 'plan') return [...new Set((g.steps || []).filter((s) => !s.done && s.skill && (levels[s.skill] ?? 1) < (s.level || 0)).map((s) => s.skill))];
  return [];
}
// rows: [{ g, prog, … }] → { active, still }. Actief = waar je nu of kort geleden aan werkte; stil = al vijf dagen niets.
export function sortGoals(rows, { hist = [], live = null, miss = () => null, levels = {}, now = Date.now(), quiet = 5 * DAY } = {}) {
  const spans = [...(hist || [])].sort((a, b) => b.end - a.end), xpNow = Object.fromEntries((live?.skills || []).map((s) => [s.skill, s.xp || 1]));
  const recent = {};
  for (const h of eveningOf(spans)) if (now - h.end < DAY) for (const s of h.skills || []) recent[s.skill] = (recent[s.skill] || 0) + (s.xp || 1);
  const out = rows.filter((r) => r.prog < 1 && !r.g.doneAt).map((r, i) => {
    const sk = goalSkills(r.g, miss, levels), m = r.g.type === 'quest' ? miss(r.g.title) : null;
    const ready = !!m && !m.levels.length && !m.quests.length && !m.qp;
    const hot = sk.reduce((a, s) => a + (xpNow[s] || 0), 0), warm = sk.reduce((a, s) => a + (recent[s] || 0), 0);
    const gp = r.g.type === 'gp' || r.g.type === 'item';
    const last = hot ? now : gp ? spans[0]?.end || now : spans.find((h) => (h.skills || []).some((s) => sk.includes(s.skill) && s.xp > 0))?.end || 0;
    const at = Math.max(last, r.g.createdAt || 0);
    return { ...r, ready, live: hot > 0, at, i, need: m && !ready ? [...m.levels.slice(0, 2).map(([s, l]) => `${s} ${l}`), ...(m.quests.length ? [`${m.quests.length} ${m.quests.length === 1 ? 'quest' : 'quests'}`] : [])] : [], own: r.g.type === 'skill' ? 2 : 1, heat: hot * 1e3 + warm };
  });
  // Zonder geschiedenis weet tick. niet wat stil ligt
  const known = spans.length > 0;
  const still = out.filter((r) => known && !r.live && now - r.at > quiet), active = out.filter((r) => !still.includes(r));
  active.sort((a, b) => (b.live - a.live) || (b.own * (b.heat > 0) - a.own * (a.heat > 0)) || b.heat - a.heat || b.at - a.at || b.prog - a.prog || a.i - b.i);
  still.sort((a, b) => b.at - a.at || b.prog - a.prog);
  return { active, still };
}
// Je ging hard in een skill zonder goal: stel de volgende mooie stap voor
export function proposeGoal({ skills = [], goals = [], levels = {}, skip = [] }) {
  const has = (s) => goals.some((g) => g.type === 'skill' && g.skill === s && !g.doneAt);
  const s = [...skills].filter((x) => x.to - x.from >= 2 && !has(x.skill)).sort((a, b) => (b.to - b.from) - (a.to - a.from) || (b.xp || 0) - (a.xp || 0))[0];
  if (!s) return null;
  const cur = Math.max(levels[s.skill] ?? 1, s.to), max = skillMax(curGame(), s.skill), level = Math.min(cur < 99 ? 99 : max, Math.ceil((cur + 2) / 5) * 5);
  if (level <= cur || skip.includes(`${s.skill}:${level}`)) return null;
  return { skill: s.skill, level, from: s.from, to: s.to, target: goalTargetXp({ skill: s.skill, level }) };
}
