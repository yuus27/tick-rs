// Goals zonder goals: drie voorstellen die bij je account passen. Eén voor vandaag, één voor binnenkort en één voor de lange adem.
// Per plek meer keuzes ("Iets anders"). Puur rekenwerk.
import { trainNow } from './trainnow.js';
import { skillMax, curGame } from './games.js';
import { xpFor } from './xp.js';
import { bossName } from './bosses.js';
import { whyText } from './bossprep.js';
import { questTime } from './hall.js';
import { mainGoal, nearKills } from './cape.js';

const COMBAT = new Set(['Attack', 'Strength', 'Defence', 'Constitution', 'Hitpoints', 'Ranged', 'Magic', 'Necromancy']);
const span = (h) => (h <= 1.5 ? 'Een uurtje' : h <= 4 ? 'Een avondje' : h <= 12 ? 'Deze week' : 'Een paar weken');

export function propose({ next = null, skills = [], training, ladder, route = [], quests = [], questDone = () => null, questMap, iron = false, cape = null, kills = {}, judged = null }) {
  const by = Object.fromEntries(skills.map((s) => [s.name, s])), levels = Object.fromEntries(skills.map((s) => [s.name, s.level])), im = (n) => quests.find((q) => q.n === n)?.im || null;
  const now = [], soon = [], far = [];
  // --- vandaag ---
  if (questDone('Necromancy!') === false && (levels.Necromancy || 1) < 20) now.push({ key: 'q:Necromancy!', type: 'quest', title: 'Necromancy!', name: 'Doe de quest Necromancy!', when: 'Vandaag', img: im('Necromancy!'), why: 'Je hebt er niks voor nodig. De ingang staat ten noorden van de Draynor lodestone.', prog: 0 });
  const boss = next?.ok ? next.x : null;
  if (boss) now.push({ key: `b:${boss.b.key}`, type: 'boss', x: boss, boss: boss.b.key, name: `Versla ${bossName(boss.b)}`, when: 'Vandaag', why: next.a?.verdict === 'almost' ? whyText(next.a, boss) : 'Je levels, gear en quests passen erbij, en dit is de volgende op je ladder.', prog: 0 });
  for (const q of route.filter((x) => x.now).slice(0, 4)) { const j = q.jumps?.[0]; now.push({ key: `q:${q.n}`, type: 'quest', title: q.n, name: q.n, when: q.len ? questTime(q.len) : 'Vandaag', img: q.im || im(q.n), why: j?.to > j?.from ? `Je kunt meteen beginnen, en je gaat van ${j.from} naar ${j.to} ${j.skill}.` : 'Je kunt meteen beginnen.', prog: 0 }); }
  for (const k of judged ? nearKills(judged, kills, 3) : []) { const l = ladder?.list.find((x) => x.b.key === k.key); if (l) now.push({ key: `k:${k.ach}`, type: 'plan', title: `${bossName(l.b)}, ${k.to} kills`, name: `${bossName(l.b)}, ${k.to} kills`, boss: k.key, when: 'Vandaag', why: `Je hebt er al ${k.have}. Nog ${k.left} en je hebt ${k.ach}.`, prog: k.have / k.to, steps: [`Achievement: ${k.ach}`] }); }
  // --- binnenkort: het level waarop je training beter wordt ---
  const tr = [];
  for (const s of skills) {
    const cap = skillMax(curGame(), s.name);
    if (s.name === 'Overall' || s.level >= cap || !training?.skills?.[s.name]) continue;
    const t = trainNow(training.skills[s.name].methods, { skill: s.name, level: s.level, xp: s.xp, levels, quests: questMap, iron });
    if (!t || !t.hours || t.to - s.level < 1 || !t.next) continue;
    tr.push({ key: `s:${s.name}`, type: 'skill', skill: s.name, level: t.to, name: `${s.name} ${t.to}`, h: t.hours, when: span(t.hours), prog: t.prog, why: `Je bent al ${s.level}. Op ${t.to} komt er iets beters vrij: ${t.next.title}.` });
  }
  // Niet te klein en niet te groot; wat je al veel deed eerst
  soon.push(...tr.filter((x) => x.h >= 0.4 && x.h <= 14).sort((a, b) => b.level - a.level || a.h - b.h).slice(0, 5));
  // Weinig keuze: een rond level voor je hoogste skills die nog door kunnen
  if (soon.length < 2) for (const s of [...skills].filter((x) => x.name !== 'Overall' && x.level < skillMax(curGame(), x.name)).sort((a, b) => b.level - a.level).slice(0, 4)) { const to = Math.min(skillMax(curGame(), s.name), Math.floor(s.level / 10) * 10 + 10); if (!soon.some((x) => x.skill === s.name)) soon.push({ key: `s:${s.name}`, type: 'skill', skill: s.name, level: to, name: `${s.name} ${to}`, when: 'Binnenkort', prog: s.xp ? s.xp / xpFor(to, s.name) : 0, why: `Je bent al ${s.level}. Een mooi rond goal.` }); }
  // --- lange adem ---
  const g = cape ? mainGoal(cape) : null;
  const main = [...skills].filter((s) => s.name !== 'Overall' && s.level < 99).sort((a, b) => (b.xp || 0) - (a.xp || 0));
  const top = main[0];
  // Niet twee keer dezelfde skill naast elkaar
  if (soon[0]?.skill) main.sort((a, b) => (a.name === soon[0].skill) - (b.name === soon[0].skill));
  const cards = main.slice(0, 4).map((s) => ({ key: `s99:${s.name}`, type: 'skill', skill: s.name, level: 99, name: `${s.name} 99`, cape: s.name, when: 'Lange adem', prog: (s.xp || 0) / xpFor(99, s.name), why: s.level > 1 ? (top === s ? 'Je hoogste skill, dus deze cape heb je het eerst.' : `Je bent al ${s.level}.${COMBAT.has(s.name) ? ' Trainen gaat vanzelf mee met bosses.' : ''}`) : 'Kies een skill die je leuk vindt. Je eerste cape vergeet je niet.' }));
  const set = g && g.left.length ? { key: `c:${g.id}`, type: 'plan', capeGoal: g.kind === 'cape', title: g.name, name: g.name, when: 'Lange adem', prog: g.done / g.total, why: `${g.done} van de ${g.total} heb je al. Nog ${g.left.length} te gaan.`, steps: g.left.slice(0, 12).map((a) => a.n.replace(/&#39;/g, "'")) } : null;
  if (set && set.capeGoal && set.prog >= 0.5) far.push(set, ...cards); else far.push(...cards, ...(set ? [set] : []));
  const caps = skills.filter((s) => s.name !== 'Overall' && s.level >= 99 && s.level < skillMax(curGame(), s.name)).sort((a, b) => (b.xp || 0) - (a.xp || 0));
  for (const s of caps.slice(0, 3)) { const c = skillMax(curGame(), s.name); far.push({ key: `cap:${s.name}`, type: 'skill', skill: s.name, level: c, name: `${s.name} ${c}`, cape: s.name, when: 'Lange adem', prog: (s.xp || 0) / xpFor(c, s.name), why: `Je bent ${s.level}. Op ${c} is hij echt klaar.` }); }
  const used = new Set(), uniq = (l) => l.filter((x) => { const k = x.skill || x.key; if (used.has(`${k}|${x.level || ''}`)) return false; used.add(`${k}|${x.level || ''}`); return true; });
  const lists = [uniq(now), uniq(soon), uniq(far)].map((l) => l.slice(0, 5));
  // Een lege plek vullen met iets uit een andere rij
  for (let i = 0; i < 3; i++) if (!lists[i].length) { const from = lists.find((l) => l.length > 1); if (from) lists[i] = [from.pop()]; }
  return lists.filter((l) => l.length);
}
