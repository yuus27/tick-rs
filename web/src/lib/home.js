// Het Overzicht: wat is nu het belangrijkst voor deze speler, en wat is er veranderd sinds het vorige bezoek.
// Elk idee heeft een reden die erbij staat; er wisselt nooit iets willekeurig. Puur rekenwerk (geen React).
import { DEC } from './lang.js';
import { nl, short } from './format.js';
import { bossName } from './bosses.js';
import { bossBoard, nextOf } from './bossboard.js';
import { whyText } from './bossprep.js';
import { mentioned } from './patch.js';
import { wealthBetween, countedBetween, gainBetween } from './progress.js';

const DAY = 864e5;
const plural = (n, one, many) => `${nl(n)} ${n === 1 ? one : many}`;
const andList = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}`);
const xpTxt = (n) => (n >= 1e6 ? short(n, 1) : nl(Math.ceil(n)));

// Je volgende boss, met hetzelfde oordeel als de bossladder (bossboard.js). judge(x) = Boss prep; zonder dat telt alleen of je naar binnen mag.
export const nextBoss = (list, judge = null) => (list?.length ? nextOf(list, bossBoard(list, (x) => judge?.(x) || null)) : null);

const kindBoss = ({ x, a }) => {
  const n = bossName(x.b);
  const base = { id: `boss:${x.b.key}`, kind: 'boss', scene: { boss: x.b.key }, name: n, to: ['bosses', x.b.key], btn: 'Open Boss prep' };
  const miss = a ? a.no.map((r) => (r.quest ? { t: r.quest } : r.skill ? { t: `${r.skill} ${r.need}`, s: r.skill, l: r.need, have: r.have } : { t: 'betere gear' }))
    : [...x.skills.filter((s) => !s.ok).map((s) => ({ t: `${s.s} ${s.l}`, s: s.s, l: s.l, have: s.have })), ...x.quests.filter((q) => q.ok === false).map((q) => ({ t: q.q }))];
  if (!miss.length && a?.verdict === 'almost') return { ...base, score: 62, kick: 'Je volgende boss', title: `Bijna klaar voor ${n}`, sub: 'Je mag al naar binnen', why: whyText(a, x) };
  if (!miss.length) return { ...base, score: 68, kick: 'Je volgende boss', title: a?.verdict === 'ready' ? `Je bent klaar voor ${n}` : `Ben je klaar voor ${n}?`, sub: a?.verdict === 'ready' ? 'Je levels en gear kloppen' : 'Je levels zijn hoog genoeg', why: a?.verdict === 'ready' ? 'tick. heeft je levels, gear, Prayer en quests vergeleken met wat de wiki aanraadt.' : 'Je levels en quests kloppen. Boss prep laat zien of je gear ook sterk genoeg is.' };
  const need = [...new Set(miss.map((m) => m.t))], s = miss.filter((m) => m.s && m.have != null).sort((p, q) => (q.l - q.have) - (p.l - p.have))[0];
  return { ...base, score: 60, kick: 'Je volgende boss', title: `Op weg naar ${n}`, sub: need.length === 1 ? `Je mist alleen ${need[0]}` : `Je mist nog ${need.length} dingen`, why: `Je hebt nog ${andList(need.slice(0, 3))} nodig.`,
    ...(s ? { prog: s.have / s.l, a: `${s.s} ${s.have}`, b: String(s.l) } : {}) };
};

// Alle ideeën, het belangrijkste eerst. Wat ontbreekt (geen account, nog niet geladen) doet gewoon niet mee.
export function ideas({ game, now = Date.now(), views = {}, day = null, goalRows = [], bosses = null, judge = null, quest = null, wealth = null, flip = null, update = null, history = {}, cape = null, near = [], skip = [], brain = null }) {
  if (brain) quest = brain.of('quest')?.quest || null;
  const out = [];
  const add = (x) => { if (x) out.push(x); };
  const skillIdea = (v, o) => ({ id: `skill:${v.name}`, kind: 'skill', scene: { skill: v.name }, name: `${v.name} ${v.shown + 1}`, to: ['skills', v.name], btn: 'Bekijk training', prog: v.prog, a: `${v.name} ${v.shown}`, b: String(v.shown + 1), ...o });
  const open = Object.values(views).filter((v) => v.xp != null && v.toNext > 0);

  // Verder waar je bleef
  const last = day?.top?.xp > 0 ? views[day.top.skill] : null;
  if (last?.toNext > 0 && day.days <= 14) {
    const jump = day.top.to > day.top.from ? `, en ging van ${day.top.from} naar ${day.top.to}` : '';
    add(skillIdea(last, { score: day.days >= 1 ? 91 : 52, kick: day.days >= 1 ? `Welkom terug. ${day.label}` : 'Hier was je vandaag mee bezig', title: day.days >= 1 ? `Je was bezig met ${last.name}. Verder waar je bleef?` : `Nog ${xpTxt(last.toNext)} XP tot ${last.name} ${last.shown + 1}`,
      name: `${last.name} ${last.shown}`, sub: day.top.to > day.top.from ? `Je ging van ${day.top.from} naar ${day.top.to}` : `${short(day.top.xp)} XP de laatste keer`, why: `Je haalde toen ${short(day.top.xp)} XP in ${last.name}${jump}. Nog ${xpTxt(last.toNext)} XP tot ${last.shown + 1}.`, btn: 'Ga verder', session: true }));
  }
  // Bijna een level: hoe kleiner het laatste stukje, hoe belangrijker
  open.filter((v) => v.xp > 0 && v.name !== last?.name).map((v) => ({ v, near: v.prog })).sort((a, b) => b.near - a.near).slice(0, 3).forEach(({ v, near }, i) => {
    add(skillIdea(v, { score: 44 + near * 46 - i * 9, kick: near >= 0.9 ? 'Je bent er bijna' : 'Dit level is dichtbij', title: `Nog ${xpTxt(v.toNext)} XP tot ${v.name} ${v.shown + 1}`, sub: `Nog ${xpTxt(v.toNext)} XP`, why: i === 0 ? 'Van al je skills is dit het level waar je het verst mee bent.' : `Je bent al ${Math.round(near * 100)}% onderweg naar dit level.` }));
  });
  // Je goals
  goalRows.filter((r) => r.prog < 1 && !r.g.doneAt).forEach((r) => {
    const skill = r.g.type === 'skill' ? views[r.g.skill] : null, gp = r.g.type === 'gp' || r.g.type === 'item';
    if (gp && !wealth) return;
    add({ id: skill ? `skill:${skill.name}` : `goal:${r.g.id}`, kind: 'goal', scene: skill ? { skill: skill.name } : gp ? { place: 'geld' } : { place: 'avontuur' }, name: r.label.replace(' → ', ' '), path: r.to, btn: gp ? 'Open Wealth' : skill ? 'Bekijk training' : 'Bekijk goal', prog: r.prog, a: 'Start', b: r.label.replace(' → ', ' '),
      score: 50 + r.prog * 26, kick: 'Je goal', title: r.sub ? `${r.sub.replace(' GP', ' gp')} tot ${r.label.replace(' → ', ' ')}` : r.label, sub: `Je goal, ${Math.round(r.prog * 100)}% gehaald`, why: gp ? `Je wealth is nu ${short(wealth.total, 1)} gp. Je goal is voor ${Math.round(r.prog * 100)}% gehaald.` : `Je hebt dit zelf als goal gezet en bent op ${Math.round(r.prog * 100)}%.` });
  });
  // Quest: de eerste van je quest route, die kan altijd meteen
  if (quest) {
    // jumps = de levels die je ervoor krijgt, niet levels die je nog mist
    const up = (quest.jumps || []).filter((y) => y.to > y.from).slice(0, 2);
    add({ id: `quest:${quest.n}`, kind: 'quest', scene: { quest: quest.n, im: quest.im }, name: quest.n, to: ['quests', quest.n], btn: 'Open quest', score: 73, kick: 'Deze quest kun je nu doen', title: `Speel ${quest.n}`,
      sub: up.length ? up.map((y) => `${y.skill} ${y.from} wordt ${y.to}`).join(', ') : 'Je hebt alle levels', why: 'Deze quest past nu het best bij je account, en je hebt er alles voor.' });
  }
  const boss = nextBoss(bosses, judge);
  if (boss) add(kindBoss(boss));
  // De comp cape komt in zicht, of een boss achievement is dichtbij
  if (cape?.left > 0) add({ id: `cape:${cape.id}`, kind: 'cape', scene: { quest: 'cape', im: 'Max Guild.png' }, name: cape.id === 'trim' ? 'Trimmed cape' : 'Comp cape', to: ['cape'], btn: 'Bekijk wat je mist', score: cape.left <= 25 ? 66 : 56, kick: 'Je volgende grote goal', title: `Nog ${plural(cape.left, 'achievement', 'achievements')} tot je ${cape.id === 'trim' ? 'trimmed cape' : 'comp cape'}`,
    sub: `Je hebt er ${cape.done} van de ${cape.total}`, why: `Je hebt er ${cape.done} van de ${cape.total}.${cape.next ? ` ${cape.next} kun je nu doen.` : ''}`, prog: cape.done / cape.total, a: `${cape.done} gehaald`, b: String(cape.total) });
  for (const x of near.slice(0, 2)) add({ id: `kills:${x.key}`, kind: 'kills', scene: { boss: x.key }, name: x.name, to: ['bosses', x.key], btn: 'Open Boss prep', score: 54 - Math.min(12, x.left / 2), kick: 'Een boss waar je bijna bent', title: `Nog ${plural(x.left, 'kill', 'kills')} tot ${x.to} keer ${x.name}`, sub: `Goed voor ${x.ach}`, why: `Dan haal je de achievement ${x.ach}. Je hebt er zeker ${x.have}.`, prog: x.have / x.to, a: `${x.have}`, b: String(x.to) });
  if (update) {
    const hit = [...update.skills, ...update.items];
    add({ id: `update:${update.n}`, kind: 'update', scene: { place: game === 'rs3' ? 'avontuur' : 'vandaag' }, name: 'Game-update', path: update.path, btn: 'Bekijk de update', score: update.fresh ? (hit.length ? 92 : 78) : 40, kick: update.fresh ? 'Nieuw sinds je vorige bezoek' : 'Laatste game-update', title: update.n, sub: update.n,
      why: hit.length ? `In de update-tekst staan ${andList(hit.slice(0, 3))}. Dat raakt jouw goals of items.` : 'Kijk wat er veranderd is en wat het met de prijzen doet.' });
  }
  if (flip) add({ id: `flip:${flip.id}`, kind: 'flip', scene: { place: 'geld' }, name: flip.name, path: `#/ge?item=${flip.id}`, btn: 'Open in GE-terminal', score: 42, kick: 'Een flip van nu', title: `${flip.name} flippen`, sub: `Tot ${short(flip.profit)} per vier uur`, why: `De winst is nu tot ${short(flip.profit)} gp per vier uur, als alles verkoopt.` });
  // Een skill die achterblijft: lage levels gaan hard
  const low = open.filter((v) => v.shown < 40).sort((a, b) => a.shown - b.shown || a.name.localeCompare(b.name)).find((v) => !out.some((x) => x.id === `skill:${v.name}`));
  if (low) add(skillIdea(low, { score: 36, kick: 'Iets nieuws', title: `${low.name} staat pas op ${low.shown}`, sub: 'Lage levels gaan snel', why: `Lage levels gaan snel: nog maar ${xpTxt(low.toNext)} XP tot ${low.shown + 1}.` }));

  // Het brein beslist wat voorgaat, op elke pagina hetzelfde. Wat het niet kent (een update, je laatste sessie) schuift er netjes achter.
  if (brain) {
    const s = brain.of('skill'), m = brain.of('money');
    if (s?.opens.length) add(skillIdea(views[s.skill] || { name: s.skill, shown: s.cur, toNext: 0, prog: s.cur / s.level }, { name: s.title, kick: 'Dit level opent het meeste', title: `Train ${s.skill} naar ${s.level}`, sub: `Nog ${xpTxt(s.left)} XP`, why: s.why.join(' '), prog: s.cur / s.level, a: `${s.skill} ${s.cur}`, b: String(s.level), btn: 'Zo train je het', score: 0, plan: true }));
    if (m) add({ id: m.id, kind: 'money', scene: { place: 'geld' }, name: m.title, to: ['money'], btn: 'Bekijk Money making', score: 0, kick: 'Goed voor je cash', title: m.title, sub: m.money.real ? `${short(m.money.real.gp)} gp per uur` : `${short(m.money.profit)} gp per uur`, why: m.why.join(' ') });
    const at = new Map(brain.order.map((x, i) => [x.id, { x, i }]));
    for (const x of out) {
      const h = at.get(x.id);
      if (h && (x.kind !== 'skill' || x.plan)) { x.score = 90 - h.i * 2; if (x.kind !== 'boss') x.why = h.x.why.join(' '); else if (h.x.goal) x.why = `${x.why} ${h.x.why.at(-1)}`; }
      else if (x.kind === 'boss') x.score = Math.min(x.score, 45);
      else if (!(x.kind === 'update' && x.score > 90)) x.score = Math.min(74, x.score * 0.8);
    }
  }

  // Dubbele samenvoegen (een skill-goal die ook je laatste skill is), "niet vandaag" weglaten, en wat al dagen bovenaan staat zakt
  const seen = new Set();
  return out.sort((a, b) => b.score - a.score).filter((x) => !skip.includes(x.id) && !seen.has(x.id) && seen.add(x.id))
    .map((x) => (brain ? x : { ...x, score: x.score - 13 * Math.min(4, daysOnTop(history, x.id, now)) })).sort((a, b) => b.score - a.score);
}

// ---------- afwisseling ----------
export const dayKey = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE');
// Op hoeveel van de vorige vijf dagen stond dit idee bovenaan? history = { 'JJJJ-MM-DD': id }
export function daysOnTop(history, id, now = Date.now()) {
  let n = 0;
  for (let i = 1; i <= 5; i++) if (history?.[dayKey(now - i * DAY)] === id) n++;
  return n;
}
export function rememberTop(history, id, now = Date.now()) {
  const d = dayKey(now);
  if (!id || history?.[d]) return history || {};
  return Object.fromEntries(Object.entries({ ...(history || {}), [d]: id }).sort().slice(-7));
}
// De vier tegels: het belangrijkste idee, en daarna zo verschillend mogelijk (hooguit twee per soort, geen plek dubbel)
export function tiles(list, n = 4) {
  const out = [], kinds = {}, places = new Set();
  const placeOf = (x) => JSON.stringify(x.scene.place || x.scene.skill || x.scene.boss || x.scene.quest);
  for (const strict of [true, false]) for (const x of list) {
    if (out.length >= n) break;
    if (out.includes(x)) continue;
    if (strict && ((kinds[x.kind] || 0) >= (x.kind === 'skill' ? 2 : 1) || places.has(placeOf(x)))) continue;
    out.push(x); kinds[x.kind] = (kinds[x.kind] || 0) + 1; places.add(placeOf(x));
  }
  return out;
}

// ---------- een update die jou raakt ----------
export function updateFor({ updates = [], since = null, goals = [], items = [], now = Date.now() }) {
  const u = [...updates].filter((x) => x.t && x.t <= now).sort((a, b) => b.t - a.t)[0];
  if (!u || now - u.t > 7 * DAY) return null;
  const t = String(u.text || '');
  const skills = [...new Set(goals.filter((g) => g.type === 'skill').map((g) => g.skill))].filter((s) => new RegExp(`\\b${s}\\b`).test(t));
  return { n: u.n, t: u.t, fresh: since != null && u.t > since, skills, items: mentioned(t, items).map((x) => x.name) };
}

// ---------- sinds je vorige bezoek ----------
// Alleen wat echt veranderd is: [{ id, v, unit, text, to }]. v telt op in beeld.
export function sinceVisit({ since, now = Date.now(), wealthHist = null, counts = null, wnow = null, tl = null, goals = [], updates = [], drops = [], names = {} }) {
  if (!since || now - since < 60e3) return [];
  const out = [];
  const xp = tl?.length ? gainBetween(tl, since, now) : null;
  if (xp?.total > 0 && !xp.partial) { const top = Object.entries(xp.per).sort((a, b) => b[1] - a[1])[0]; out.push({ id: 'xp', v: xp.total, fmt: 'xp', text: `de meeste in ${top[0]}`, to: 'progress' }); }
  if (wnow) {
    const base = wealthBetween(wealthHist, since, since) == null ? null : [...wealthHist].filter((h) => h.t <= since).pop();
    if (base) {
      const all = [...wealthHist, { t: now, total: wnow.total, px: wnow.px, q: wnow.q }], d = wnow.total - base.total - countedBetween({ hist: all, counts }, since, now);
      if (Math.abs(d) >= Math.max(1000, base.total * 0.0005)) out.push({ id: 'wealth', v: d, fmt: 'gp', text: d > 0 ? 'meer wealth' : 'minder wealth', to: 'wealth' });
      const moves = Object.entries(wnow.px || {}).map(([id, p]) => ({ id, pct: base.px?.[id] ? p / base.px[id] - 1 : 0 })).filter((m) => Math.abs(m.pct) >= 0.05).sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
      if (moves.length) out.push({ id: 'price', v: moves[0].pct * 100, fmt: 'pct', text: `${names[moves[0].id] || 'een van je items'}${moves.length > 1 ? `, en nog ${moves.length - 1} van je items` : ''}`, to: 'wealth' });
    }
  }
  const done = goals.filter((g) => g.doneAt > since).length;
  if (done) out.push({ id: 'goals', v: done, fmt: 'n', text: done === 1 ? 'goal gehaald' : 'goals gehaald', to: 'goals' });
  const dr = drops.filter((t) => t > since).length;
  if (dr) out.push({ id: 'drops', v: dr, fmt: 'n', text: dr === 1 ? "drop in je Adventurer's Log" : "drops in je Adventurer's Log", to: 'pvm' });
  const up = updates.filter((u) => u.t > since && u.t <= now).length;
  if (up) out.push({ id: 'updates', v: up, fmt: 'n', text: up === 1 ? 'nieuwe game-update' : 'nieuwe game-updates', to: 'patch' });
  return out.slice(0, 4);
}
export const sinceFmt = { xp: (v) => `+${v >= 1e5 ? short(v) : nl(Math.round(v))} XP`, gp: (v) => `${v < 0 ? '−' : '+'}${short(Math.abs(v))} gp`, pct: (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0).replace('.', DEC)}%`, n: (v) => nl(Math.round(v)) };
// "gisteren", "zondag", "14 december"
export function sinceLabel(since, now = Date.now()) {
  const a = new Date(since), d = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(since).setHours(0, 0, 0, 0)) / DAY);
  const hm = a.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  return d === 0 ? `vandaag ${hm}` : d === 1 ? `gisteren ${hm}` : d < 7 ? `${a.toLocaleDateString('nl-NL', { weekday: 'long' })} ${hm}` : a.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
}

// ---------- net klaar ----------
export function justDone(history, now = Date.now()) {
  const h = (history || []).reduce((a, x) => (!a || (x.end || 0) > (a.end || 0) ? x : a), null);
  if (!h || now - (h.end || 0) > 3600e3 || !(h.xp > 0 || h.quests?.length)) return null;
  const min = Math.round((h.end - h.start) / 60e3), up = (h.skills || []).filter((s) => s.to > s.from);
  const dur = min >= 60 ? `${Math.floor(min / 60)} uur${min % 60 ? ` en ${plural(min % 60, 'minuut', 'minuten')}` : ''}` : plural(Math.max(1, min), 'minuut', 'minuten');
  const parts = [h.levels > 0 ? `${plural(h.levels, 'level', 'levels')} erbij.` : null, up.length ? `${andList(up.slice(0, 2).map((s) => `${s.skill} ging van ${s.from} naar ${s.to}`))}.` : null, h.quests?.length ? `Quest gehaald: ${andList(h.quests.slice(0, 2))}.` : null, h.gp ? `Je flips leverden ${short(h.gp)} gp op.` : null];
  return { id: h.id, xp: h.xp || 0, quests: h.quests?.length || 0, skill: h.skills?.[0]?.skill || null, dur, why: parts.filter(Boolean).join(' ') || 'Mooi gespeeld.' };
}
