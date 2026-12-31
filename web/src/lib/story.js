// Wrapped als verhaal (RS3): welke hoofdstukken heeft jouw jaar? Alleen wat we echt weten; puur rekenwerk.
import { curGame } from './games.js';
import { wrapped } from './wrapped.js';
import { levelsOf } from './logbook.js';
import { skillScene, bossScene, placeScene } from './world.js';

const H = 36e5;
const pad = (n) => String(n).padStart(2, '0');
const NOUN = { Attack: 'zwaardvechter', Strength: 'krachtpatser', Defence: 'schildwacht', Constitution: 'overlever', Hitpoints: 'overlever', Ranged: 'scherpschutter', Prayer: 'priester', Magic: 'Mage', Necromancy: 'Necromancer', Slayer: 'Slayer', Summoning: 'bezweerder', Mining: 'mijnwerker', Fishing: 'visser', Woodcutting: 'houthakker', Farming: 'boer', Hunter: 'jager', Divination: 'ziener', Archaeology: 'archeoloog', Smithing: 'smid', Crafting: 'vakman', Fletching: 'bogenmaker', Construction: 'bouwer', Cooking: 'kok', Firemaking: 'vuurmaker', Herblore: 'alchemist', Runecrafting: 'runenmaker', Runecraft: 'runenmaker', Sailing: 'schipper', Invention: 'uitvinder', Agility: 'acrobaat', Thieving: 'meesterdief', Dungeoneering: 'kerkerverkenner' };
// Uur waarop je drukste vier uur beginnen → [bijvoeglijk naamwoord, titel]
const partOf = (h) => (h >= 20 || h < 4 ? ['nachtelijke', 'Je bent een nachtuil'] : h < 10 ? ['vroege', 'Je bent een vroege vogel'] : h < 16 ? ['zonnige', 'Overdag ben jij op je best'] : ['avondlijke', 'De avond is van jou']);

// Speeltijd per uur van de dag (24 getallen, in uren) en je drukste vier uur op rij
export function clockOf(list) {
  const hours = Array(24).fill(0);
  for (const s of list) for (let t = s.start; t < s.end;) { const d = new Date(t), next = Math.min(s.end, new Date(t).setMinutes(60, 0, 0)); hours[d.getHours()] += (next - t) / H; t = next; }
  const sum = (i) => [0, 1, 2, 3].reduce((a, k) => a + hours[(i + k) % 24], 0);
  const from = hours.reduce((a, _, i) => (sum(i) > sum(a) + 1e-9 ? i : a), 0);
  return { hours, from, to: (from + 4) % 24 };
}

// Levels van één skill door de tijd, uit je log en je sessies
export function climbOf(skill, list, ev) {
  const pts = [...ev.filter((e) => e.k === 'level' && e.name === skill).map((e) => [e.t, e.n]), ...list.flatMap((s) => (s.skills || []).filter((x) => x.skill === skill && x.to > x.from).flatMap((x) => [[s.start, x.from], [s.end, x.to]]))].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out = [];
  for (const p of pts) if (!out.length || p[1] > out[out.length - 1][1]) out.push(p);
  return out;
}

export function story({ hist, events = [], year, total = null, now = Date.now() }) {
  const list = hist.filter((h) => new Date(h.start).getFullYear() === year).sort((a, b) => a.start - b.start);
  const w = wrapped(hist, year);
  if (!w?.xp) return null;
  const ev = events.filter((e) => new Date(e.t).getFullYear() === year);
  const by = new Map();
  for (const s of list) for (const x of s.skills || []) if (x.xp > 0) by.set(x.skill, (by.get(x.skill) || 0) + x.xp);
  const skills = [...by].map(([skill, xp]) => ({ skill, xp, part: xp / w.xp })).sort((a, b) => b.xp - a.xp);
  if (!skills.length) return null;
  const sum = skills.reduce((a, s) => a + s.xp, 0), main = skills[0], home = skillScene(main.skill) || placeScene(curGame(), 'vandaag');
  const second = skillScene(skills[1]?.skill) || home, third = skillScene(skills[2]?.skill) || second;
  const levels = list.reduce((a, s) => a + levelsOf(s), 0), hours = w.ms / H, clock = clockOf(list);
  const quests = [...new Set([...ev.filter((e) => e.k === 'quest').map((e) => e.name), ...list.flatMap((s) => s.quests || [])])];
  const kills = new Map();
  for (const e of ev) if (e.boss) kills.set(e.boss, { key: e.boss, name: e.name, n: (kills.get(e.boss)?.n || 0) + e.n });
  const bosses = [...kills.values()].sort((a, b) => b.n - a.n), killed = bosses.reduce((a, b) => a + b.n, 0);
  const low = ev.filter((e) => e.k === 'total').sort((a, b) => a.n - b.n)[0];
  // Speel je verspreid over de hele dag, dan zeggen je drukste uren niets over jou
  const spread = hours > 0 && [0, 1, 2, 3].reduce((a, k) => a + clock.hours[(clock.from + k) % 24], 0) / hours < 0.25;
  const [adj, clockTitle] = spread ? ['onvermoeibare', 'Jij speelt op elk uur'] : partOf(clock.from);
  const type = `De ${adj} ${NOUN[main.skill] || 'avonturier'}`;
  const out = [{ id: 'begin', scene: home, year, from: low && total > low.n && year === new Date(now).getFullYear() ? { at: low.t, n: low.n, to: total } : null, levels, sessions: list.length }];
  const big = skills.slice(0, 7), rest = sum - big.reduce((a, s) => a + s.xp, 0);
  out.push({ id: 'xp', scene: home, xp: w.xp, slices: [...big.map((s) => ({ ...s, part: s.xp / sum })), ...(rest > 0 ? [{ skill: null, xp: rest, part: rest / sum }] : [])] });
  const climb = climbOf(main.skill, list, ev);
  out.push({ id: 'skill', scene: home, skill: main.skill, xp: main.xp, part: main.part, climb: climb.length > 2 ? climb : null });
  // Je topdag: alleen als je op meer dagen speelde
  if (w.days > 1 && w.best) {
    const d0 = new Date(w.best.at).setHours(0, 0, 0, 0), on = list.filter((s) => new Date(s.start).setHours(0, 0, 0, 0) === d0), top = new Map();
    for (const s of on) for (const x of s.skills || []) { const c = top.get(x.skill); top.set(x.skill, { skill: x.skill, from: Math.min(c?.from ?? 999, x.from), to: Math.max(c?.to ?? 0, x.to), xp: (c?.xp || 0) + (x.xp || 0) }); }
    const l = [...top.values()].sort((a, b) => b.xp - a.xp);
    out.push({ id: 'day', scene: skillScene(l[0]?.skill) || second, at: w.best.at, xp: w.best.xp, part: w.best.xp / w.xp, ups: l.filter((x) => x.to > x.from).slice(0, 3) });
  }
  if (hours >= 3) {
    const late = ev.filter((e) => e.k === 'level' && new Date(e.t).getHours() < 6).sort((a, b) => { const m = (t) => new Date(t).getHours() * 60 + new Date(t).getMinutes(); return m(b.t) - m(a.t); })[0];
    out.push({ id: 'clock', scene: third, title: clockTitle, ...clock, total: hours, late: late || null });
  }
  if (quests.length >= 3) out.push({ id: 'quests', scene: placeScene(curGame(), 'avontuur'), names: quests, sinceLog: ev[0]?.t || null });
  if (bosses.length) out.push({ id: 'bosses', scene: bossScene(bosses[0].key), list: bosses.slice(0, 3), n: killed, more: bosses.length - 3 });
  const why = [{ v: `${Math.round(main.part * 100)}%`, t: `van je XP was ${main.skill}` }, ...(hours >= 3 ? [spread ? { v: `${Math.round(hours)} uur`, t: 'gespeeld, op elk moment van de dag' } : { v: `${pad(clock.from)}–${pad(clock.to)} uur`, t: 'zijn jouw drukste uren' }] : []), ...(killed >= 25 ? [{ v: `${killed} kills`, t: 'op bosses' }] : quests.length >= 3 ? [{ v: `${quests.length} quests`, t: 'uitgespeeld' }] : levels ? [{ v: `${levels} levels`, t: 'erbij' }] : [])];
  out.push({ id: 'type', scene: home, type, why });
  const facts = [[levels, 'level'], [quests.length, 'quest'], [killed, 'boss kill'], [Math.round(hours), 'uur']].filter(([v]) => v > 0).map(([v, l]) => [v, v === 1 || l === 'uur' ? l : `${l}s`]);
  const places = skills.slice(0, 4).map((s) => ({ skill: s.skill, scene: skillScene(s.skill) })).filter((p) => p.scene);
  out.push({ id: 'poster', scene: home, year, xp: w.xp, type, facts, places, since: w.since });
  return out;
}
