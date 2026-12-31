// Goals, Play now en Progress in het nieuwe ontwerp (RS3): welke plek hoort erbij, en wat is de conclusie? Puur rekenwerk.
import { curGame } from './games.js';
import { RS3_BOSSES, bossName } from './bosses.js';
import { skillScene, bossScene, questScene, placeScene } from './world.js';
import { SKILL_PLACES } from './places.js';

const H = 36e5;
export const bossFromTitle = (t) => { const s = String(t || '').toLowerCase(); return RS3_BOSSES.find((b) => s.includes(bossName(b).toLowerCase())) || null; };

// Beeld van een goal. questImg = de url van het quest-plaatje, als die er is
export function goalScene(g, questImg = null) {
  if (g.type === 'skill') return skillScene(g.skill) || placeScene(curGame(), 'skills');
  if (g.type === 'gp' || g.type === 'item') return placeScene(curGame(), 'geld');
  if (g.type === 'quest') return questScene(g.title, questImg) || placeScene(curGame(), 'avontuur');
  const b = bossFromTitle(g.title);
  if (b) return bossScene(b.key);
  const st = (g.steps || []).find((s) => s.skill && SKILL_PLACES[s.skill]);
  return st ? skillScene(st.skill) : placeScene(curGame(), 'avontuur');
}

// Volgorde aan de muur: eerst wat je nu kunt afmaken, dan het dichtst bij de finish
export const wallOrder = (rows) => [...rows].sort((a, b) => (b.ready ? 1 : 0) - (a.ready ? 1 : 0) || b.prog - a.prog || (a.createdAt || 0) - (b.createdAt || 0));

// Het goal waar het nu om draait: de kop en het beeld horen altijd bij hetzelfde goal
export function wallLead(rows, first = null) {
  const top = [...rows].filter((r) => !r.ready && (r.type !== 'quest' || r.known)).sort((a, b) => b.prog - a.prog)[0];
  if (top?.prog >= 0.75) return top;
  return rows.find((r) => r.id === first) || rows.find((r) => r.ready) || (top?.prog > 0 ? top : null) || rows[0] || null;
}
export function wallTitle(rows, goalName, lead = wallLead(rows)) {
  const name = (r) => goalName(r).replace(/^(Versla|Defeat) /, '');
  if (!rows.length) return 'Waar wil je naartoe?';
  const top = lead && !lead.ready && (lead.type !== 'quest' || lead.known) ? lead : null, ready = lead?.ready ? lead : null;
  if (top?.prog >= 0.75) return `${name(top)} is bijna binnen`;
  if (ready) return `${name(ready)} kun je nu doen`;
  if (top?.prog > 0 || (top && rows.length > 1 && top !== rows[0])) return rows.some((r) => !r.ready && r.prog > top.prog) ? `Werk nu aan ${name(top)}` : `Je bent het dichtst bij ${name(top)}`;
  return rows.length === 1 ? 'Je eerste stap' : `${rows.length} goals om aan te beginnen`;
}

// ---------- Play now ----------
export function planTitle(n, now = Date.now()) {
  const h = new Date(now).getHours(), part = h < 6 ? 'vannacht' : h < 12 ? 'vanochtend' : h < 18 ? 'vanmiddag' : 'vanavond';
  return `${['Niets', 'Eén ding', 'Twee dingen', 'Drie dingen', 'Vier dingen', 'Vijf dingen'][n] || `${n} dingen`} voor ${part}`;
}

// Een boss voor je plan: die je de afgelopen twee weken het vaakst versloeg, met je laatste reeks kills
export function bossBlock(events, now = Date.now(), mins = 45) {
  const kills = events.filter((e) => e.boss && e.t > now - 14 * 24 * H && e.t <= now);
  if (!kills.length) return null;
  const by = new Map();
  for (const e of kills) by.set(e.boss, (by.get(e.boss) || 0) + e.n);
  const [key] = [...by].sort((a, b) => b[1] - a[1])[0], mine = kills.filter((e) => e.boss === key).sort((a, b) => b.t - a.t);
  // De laatste keer: kills zonder gat van meer dan drie uur
  const last = [mine[0]];
  for (const e of mine.slice(1)) { if (last[last.length - 1].t - e.t > 3 * H) break; last.push(e); }
  const n = last.reduce((a, e) => a + e.n, 0), first = last[last.length - 1], name = mine[0].name;
  // Tempo: de eerste regel telt niet mee, want wanneer je daaraan begon staat niet in het log
  const ms = last[0].t - first.t, rate = ms >= 20 * 60e3 ? (n - first.n) / (ms / H) : null;
  return { id: `boss:${key}`, kind: 'boss', boss: key, icon: 'sword', title: name, mins, last: n, at: last[0].t, exp: rate ? Math.max(1, Math.round((rate * mins) / 60)) : null, to: `#/bosses/${key}`, cta: 'Boss prep', reasons: [], alts: 0 };
}

// Je volgende boss als blok, met de reden van het brein
export const nextBossBlock = (b, mins = 45) => ({ id: b.id, kind: 'boss', boss: b.boss.x.b.key, icon: 'sword', title: b.title, mins, last: null, first: true, exp: null, to: `#/bosses/${b.boss.x.b.key}`, cta: 'Boss prep', reasons: b.why, alts: 0 });

export function blockScene(b, questImg = null) {
  if (b.kind === 'boss') return bossScene(b.boss);
  if (b.kind === 'quest') return questScene(b.questTitle || b.title, questImg) || placeScene(curGame(), 'avontuur');
  if (b.skill) return skillScene(b.skill) || placeScene(curGame(), 'skills');
  const s = `${b.title} ${b.category || ''}`, w = Object.keys(SKILL_PLACES).find((k) => new RegExp(`\\b${k}\\b`, 'i').test(s))
    || [[/kill|combat|slay|boss/i, 'Slayer'], [/ghostly|ritual|necropl/i, 'Necromancy'], [/urn|craft|leather|glass|battlestaff/i, 'Crafting'], [/frame|plank/i, 'Construction'], [/smith|smelt|bar\b|plate/i, 'Smithing'], [/\bore|mining|granite|sandstone/i, 'Mining'], [/log|\btree/i, 'Woodcutting'], [/fish|shark/i, 'Fishing'], [/potion|herb|clean/i, 'Herblore'], [/arrow|bolt|bow/i, 'Fletching'], [/cook/i, 'Cooking'], [/rune\b|runes\b/i, 'Runecrafting']].find(([re]) => re.test(s))?.[1];
  return (w && skillScene(w)) || placeScene(curGame(), 'geld');
}

// ---------- Progress ----------
const NOUN = { day: 'dag', week: 'week', month: 'maand' };
const nl = (n) => Math.round(n).toLocaleString('nl-NL');
const K = (v) => (v >= 1e6 ? `${(v / 1e6).toLocaleString('nl-NL', { maximumFractionDigits: 1 })} miljoen` : v >= 1e4 ? `${nl(v / 1e3)}K` : nl(v));
// Eén conclusie over deze periode. ups = levels per skill in de periode: { Slayer: [51, 60] }
export function verdict(c, rec, { ups = {}, kills = null } = {}) {
  const P = c.P, noun = NOUN[P.kind], top = c.perSkill[0], past = !!c.past;
  const lv = (s) => (ups[s] && ups[s][1] > ups[s][0] ? `${s} ging van level ${ups[s][0]} naar ${ups[s][1]}` : null);
  const cmp = c.prevSoFar == null || c.partialPrev && !c.prevSoFar ? null : past ? `${P.prevName} was het ${K(c.prev || 0)}.` : P.kind === 'day' ? `Gisteren rond deze tijd had je ${K(c.prevSoFar)}.` : `Op dit moment ${P.vsShort} had je ${K(c.prevSoFar)}.`;
  const extra = kills?.n >= 5 ? ` Je versloeg ${kills.name} ${nl(kills.n)} keer.` : '';
  if (!c.cur) return { head: P.kind === 'day' ? 'Vandaag moet nog beginnen' : `Deze ${noun} moet nog beginnen`, text: c.prev ? `${P.prevName} werd het ${K(c.prev)} XP.` : 'Zodra je speelt en uitlogt, zie je hier hoe het gaat.' };
  const line = `${lv(top.skill) || `De meeste XP ging naar ${top.skill}`}. In totaal haalde je ${K(c.cur)} XP.`;
  const best = rec?.[P.kind] && rec[P.kind].start === P.cur && !c.catchUp?.cur && c.prev;
  if (best) return { head: `Je beste ${noun} tot nu toe`, text: `${line}${cmp ? ` ${cmp}` : ''}${extra}` };
  if (c.prev && c.cur >= c.prev) return { head: past ? `Meer dan ${P.vsShort}` : `Je bent ${P.vsShort} al voorbij`, text: `${line} ${P.prevName} werd het ${K(c.prev)}.${extra}` };
  // Eén skill sprong eruit: minstens een derde van je XP, en twee keer zoveel als in de hele vorige periode
  if (top.cur >= c.cur / 3 && top.cur >= 1000 && (c.prev == null || top.cur >= 2 * top.prev)) return { head: P.kind === 'day' && !past ? `Vandaag draait om ${top.skill}` : `Dit werd je ${top.skill}-${noun}`, text: `${line}${cmp ? ` ${cmp}` : ''}${extra}` };
  if (c.prevSoFar && c.cur > c.prevSoFar * 1.05 && !past) return { head: `Je loopt voor op ${P.vsShort}`, text: `${line} ${cmp}${extra}` };
  if (c.prevSoFar && c.cur < c.prevSoFar * 0.6 && !past) return { head: `Een rustige ${noun}`, text: `${line} ${cmp}${extra}` };
  return { head: `${K(c.cur)} XP ${past ? 'erbij' : P.kind === 'day' ? 'vandaag' : `deze ${noun}`}`, text: `${line}${cmp ? ` ${cmp}` : ''}${extra}` };
}
// Levels per skill binnen een periode, uit je sessies en je log
export function upsIn(sessions, events, a, b) {
  const m = {};
  const add = (s, lo, hi) => { m[s] = m[s] ? [Math.min(m[s][0], lo), Math.max(m[s][1], hi)] : [lo, hi]; };
  for (const s of sessions) if (s.end > a && s.end <= b) for (const x of s.skills || []) if (x.to > 0) add(x.skill, x.from, x.to);
  for (const e of events) if (e.k === 'level' && e.t >= a && e.t < b) add(e.name, m[e.name] ? m[e.name][0] : e.n - 1, e.n);
  return m;
}
export function killsIn(events, a, b) {
  const m = new Map();
  for (const e of events) if (e.boss && e.t >= a && e.t < b) m.set(e.boss, { key: e.boss, name: e.name, n: (m.get(e.boss)?.n || 0) + e.n });
  return [...m.values()].sort((x, y) => y.n - x.n)[0] || null;
}
