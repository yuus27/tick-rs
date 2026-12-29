// Eén plan voor vandaag (RS3): een lodestone op je route, een quest, geld verdienen en je volgende boss. Elke stap met waarom,
// gecontroleerd op levels, cash, gear en quests. En wat tick. bewust overslaat. Puur rekenwerk.
import { bossName } from './bosses.js';
import { needsOf } from './bossboard.js';
import { questTime } from './hall.js';
import { nl, short } from './format.js';
import { timeText } from './purse.js';
import { direction } from './mapplaces.js';
import { worth, gpOf } from './realprofit.js';

const and = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}`);
// Een methode die je met een gerust hart kunt voorstellen: hooguit de helft van je cash, en geen gok
export const safeMoney = (m) => !m.hardBoss && worth(m.real) && (!m.real || (m.real.state !== 'luck' && !(m.real.share > 0.5)));

export function dayPlan({ lodes = [], knownLodes = false, quest = null, money = [], next = null, train = null, skill = null, order = [], board = null, better = null, cash = null }) {
  const steps = [];
  if (!next && train && !skill) next = train; // kun je nog geen boss aan, dan waar je voor traint
  const l = knownLodes ? lodes.find((r) => !r.have && r.ok !== false && (r.near ? r.near.dist <= 350 : !!r.how && r.ok === true && r.l.id !== 'lode_anachronia' && r.l.id !== 'lode_wilderness_crater')) : null;
  if (l) steps.push({ id: 'lode', kind: 'lode', title: `${l.name} lodestone`, sub: 'Even ophalen', to: ['lodestones'], btn: 'Zie hem op de kaart', why: [[l.quest ? 'Quests' : 'Levels', l.quest ? `Je hebt ${l.quest} ervoor gedaan.` : 'Geen eis, dus dit kan meteen.'], ['Route', l.how ? `${l.how}.` : `${l.near.dist} tegels naar het ${direction(l.near.l, l.l)} vanaf ${l.near.name}.${l.note ? ` ${l.note}.` : ''}`], ['Daarna', 'Alle routes in tick. beginnen dan dichterbij.']] });
  if (quest) {
    const up = (quest.jumps || []).filter((j) => j.to > j.from).slice(0, 3);
    steps.push({ id: 'quest', kind: 'quest', quest: quest.n, im: quest.im, title: quest.n, sub: quest.len ? questTime(quest.len) : 'Je volgende quest', to: ['quests', quest.n], btn: 'Laat de stappen zien', why: [['Quests', 'Je hebt alle eisen, dus je kunt meteen beginnen.'], ...(up.length ? [['Levels', `${and(up.map((j) => `${j.skill} ${j.from} wordt ${j.to}`))}.`]] : []), ['Route', 'Hij staat bovenaan je quest route, omdat hij jou nu het meest oplevert.']] });
  }
  if (skill) steps.push({ id: 'skill', kind: 'skill', skill: skill.skill, title: `Train ${skill.skill} naar ${skill.level}`, sub: `Nog ${short(skill.left)} XP`, to: ['skills', skill.skill], btn: 'Zo train je het', why: [['Levels', `Je bent nu ${skill.cur}, dus nog ${skill.level - skill.cur} ${skill.level - skill.cur === 1 ? 'level' : 'levels'}.`],
    ...(skill.opens.length ? [['Dit opent', `${and([...skill.opens.slice(0, 3).map((x) => x.title), ...(skill.opens.length > 3 ? [`nog ${skill.opens.length - 3} andere dingen`] : [])])}.`]] : []), ...(skill.goal ? [['Goal', skill.why.at(-1)]] : [])] });
  const m = money.filter(safeMoney).sort((a, b) => gpOf(b) - gpOf(a))[0];
  if (m) {
    const r = m.real;
    steps.push({ id: 'money', kind: 'money', name: m.name, category: m.category, title: m.name, sub: r ? `${short(r.gp)} gp in ${r.hours >= 0.95 ? 'een uur' : timeText(Math.max(r.hours, 1 / 60))}` : `${short(m.profit)} gp per uur`, to: ['money'], btn: 'Bekijk Money making', why: [
      ['Levels', m.status === 'ok' ? 'Je hebt de levels die erbij horen.' : 'Je zit iets onder de aanbevolen levels, reken dus op wat minder.'],
      ...(r?.cost > 0 ? [['Cash', `Je legt ${short(r.cost)} gp in${r.share > 0.005 ? `, ${Math.round(r.share * 100)}% van je cash` : ''}.`]] : r ? [['Cash', 'Je hoeft niets in te leggen.']] : []),
      ['Markt', r?.limit && r.limit.why !== 'cash' ? `tick. rekent met hoeveel ${r.limit.n} je echt kwijt of te pakken kunt.` : 'Gerekend met de prijzen van nu.']] });
  }
  if (next) {
    const n = bossName(next.x.b), a = next.a, need = next.ok ? null : needsOf(next), gearRow = (a?.checks || []).filter((c) => c.id === 'weapon' || c.id === 'armour');
    const gear = gearRow.length ? gearRow.some((c) => c.st === 'no') ? `Je hebt nog sterkere gear nodig: ${and(gearRow.filter((c) => c.st === 'no').map((c) => (c.id === 'weapon' ? `tier ${c.need} weapon` : `tier ${c.need} armour`)))}.` : gearRow.some((c) => c.st === 'ask') ? 'Je kunt de juiste gear dragen. Vink af wat je hebt.' : gearRow.some((c) => c.st === 'soft') ? 'Je gear kan net.' : 'Je gear is goed genoeg.' : null;
    steps.push({ id: 'boss', kind: 'boss', boss: next.x.b.key, title: next.ok ? `Versla ${n}` : `Trainen voor ${n}`, sub: next.ok ? a?.verdict === 'almost' ? 'Kan, maar krap' : 'Dit kun je aan' : 'De boss die het minst van je vraagt', to: ['bosses', next.x.b.key], btn: 'Open Boss prep', why: [
      ['Levels', next.ok ? 'Je hebt de levels die de wiki aanraadt.' : need.skills.length ? `${and(need.skills.slice(0, 3).map((s) => `${s.skill} ${s.have ?? '?'} naar ${s.level}`))}.` : 'Je levels kloppen al.'],
      ...(gear ? [['Gear', gear]] : []), ...(need?.quests.length ? [['Quests', `Eerst ${and(need.quests.slice(0, 2))}.`]] : []),
      ...(next.ok && a?.hit?.big && a.hit.big.v >= a.hit.lp * 0.7 ? [['Life points', `Zijn zwaarste klap raakt tot ${nl(a.hit.big.v)}, jij hebt ${nl(a.hit.lp)}.`]] : [])] });
    if (next.ok && a?.soft.length && a.verdict === 'almost') { const w = steps.at(-1).why[0]; if (a.soft.some((c) => c.id === 'combat' || String(c.id).startsWith('rec:'))) w[1] = 'Je zit net onder het advies van de wiki.'; }
  }
  // Zelfde volgorde als de rest van tick.; een lodestone haal je onderweg op, dus die gaat voor
  const at = (k) => (k === 'lode' ? -1 : order.includes(k) ? order.indexOf(k) : 99);
  if (order.length) steps.sort((a, b) => at(a.kind) - at(b.kind));
  // Wat hij overslaat, met de reden
  const skip = [];
  const paper = money.filter((x) => !safeMoney(x) && x.real).sort((a, b) => b.profit - a.profit)[0];
  if (paper && (!m || paper.profit > gpOf(m))) skip.push([paper.name, `Op papier ${short(paper.profit)} gp per uur, ${paper.hardBoss ? `maar ${bossName(paper.hardBoss)} kun je nog niet aan` : { unsold: 'maar het laatste uur kocht niemand het', nosupply: 'maar de spullen zijn nu niet te koop', loss: 'maar met de prijzen van nu kost het je geld', luck: 'maar de winst hangt aan één zeldzame drop' }[paper.real.state] || 'maar het kost te veel van je cash'}.`]);
  const big = board && [...board.locked, ...board.later].filter((y) => ['nex', 'zuk', 'telos', 'graardor'].includes(y.x.b.key) && y.x !== next?.x)[0];
  if (big) { const s = needsOf(big), t = [...s.skills.map((k) => `${k.skill} ${k.level}`), ...s.quests]; if (t.length) skip.push([bossName(big.x.b), `Je mist nog ${and(t.slice(0, 3))}.`]); }
  if (better) { const far = better.find((b) => b.cost != null && cash > 0 && b.cost > cash / 2); if (!better.length) skip.push(['Nieuwe gear kopen', 'Je draagt al het beste wat je nu mag dragen.']); else if (far) skip.push([`${far.it.n} kopen`, `Kost ${short(far.cost)} gp, dat is ${far.cost > cash ? 'meer dan je cash' : 'meer dan de helft van je cash'}.`]); }
  return { steps, skip };
}
