// "Ik wil naar 99 Prayer": welke manieren zijn er, hoelang duurt het en wat kost het? Puur rekenwerk (geen React).
// Tijd komt uit de trainingsmethodes (XP per uur van de wiki), kosten uit recepten en GE-prijzen.
import { missingFor } from './training.js';
import { fine } from './stages.js';
import { skillMax, curGame } from './games.js';
import { xpFor } from './xp.js';
import { gePrice, methodsFor, cheapestPath } from './rs3cost.js';
import { forgingPlan } from './rs3smith.js';

// XP per uur op dit level: loopt gelijk op tussen het begin en het eind van de methode
export function rateAt(m, lvl) {
  const x = m?.xph;
  if (!x?.length) return null;
  if (x.length < 2 || m.to <= m.from) return x[0];
  return x[0] + (x[1] - x[0]) * Math.min(1, Math.max(0, (lvl - m.from) / Math.max(1, m.to - m.from)));
}
const EFF = { afk: 0, gemiddeld: 1, actief: 2 };

// mode: 'now' (snelst dat je kunt), 'calm' (rustigst), 'all' (snelst als je alle quests had)
export function route(methods, { skill, xp, target, levels = {}, quests, iron = false, mode = 'now' }) {
  const cap = skillMax(curGame(), skill), list = fine(skill, methods).filter((m) => (iron ? m.iron !== false : m.kind !== 'iron'));
  const out = [], miss = new Map();
  let l = 1;
  while (l < target && xpFor(l + 1, skill) <= xp) l++;
  let cur = Math.max(xp, xpFor(l, skill));
  const lack = (m, at) => missingFor(m, { levels: { ...levels, [skill]: Math.max(at, levels[skill] || 1) }, quests }).filter((x) => !x.unknown);
  for (; l < target; l++) {
    const fit = list.filter((m) => l >= m.from && (l < m.to || (m.to >= cap && l >= cap))).map((m) => ({ m, r: mode === 'calm' && m.calm ? m.calm : rateAt(m, l), no: lack(m, l) }));
    let pool = fit.filter((x) => (mode === 'all' ? x.no.every((n) => n.type === 'quest') : !x.no.length));
    if (!pool.length) pool = fit;
    // Rustig: eerst alles wat AFK is, en alleen als dat er niet is iets drukkers
    if (mode === 'calm' && pool.length) { const e = Math.min(...pool.map((x) => EFF[x.m.effort] ?? 1)); pool = pool.filter((x) => (EFF[x.m.effort] ?? 1) === e); }
    let rated = pool.filter((x) => x.r);
    // Eén cijfer voor heel veel levels is meestal het tempo op hoog level: dan gaat een methode voor jouw level voor
    if (mode !== 'calm' && rated.some((x) => x.m.kind === 'best')) rated = rated.filter((x) => x.m.kind === 'best' || x.m.xph.length > 1 || x.m.to - x.m.from < 60);
    const pick = (rated.length ? [...rated].sort((a, b) => b.r - a.r) : [...pool].sort((a, b) => (b.m.kind === 'best') - (a.m.kind === 'best')))[0] || null;
    const need = xpFor(l + 1, skill) - cur, h = pick?.r ? need / pick.r : null, last = out.at(-1);
    cur = xpFor(l + 1, skill);
    if (last && last.m === (pick?.m || null)) { last.to = l + 1; last.xp += need; if (h == null) last.open = true; else last.hours += h; }
    else out.push({ m: pick?.m || null, from: l, to: l + 1, xp: need, hours: h || 0, open: h == null });
    for (const n of pick?.no || []) miss.set(n.quest || n.skill, n);
  }
  const hours = out.reduce((a, s) => a + s.hours, 0), open = out.filter((s) => s.open), all = out.reduce((a, s) => a + s.xp, 0);
  const types = new Set(out.map((s) => s.m?.gp?.type).filter(Boolean));
  return { steps: out, hours, open, sure: all ? 1 - open.reduce((a, s) => a + s.xp, 0) / all : 1, miss: [...miss.values()], gp: types.has('cost') ? 'cost' : types.has('profit') ? 'profit' : types.size && out.every((s) => s.m?.gp?.type === 'none') ? 'none' : null };
}
export const same = (a, b) => !!a && !!b && a.steps.length === b.steps.length && a.steps.every((s, i) => s.m === b.steps[i].m);

// ---------- Prayer ----------
// XP bij gewoon begraven. De cijfers zijn van de wiki; de prijs bepaalt welke soort het wordt.
export const BONES = [['Bones', 4.5], ['Big bones', 15], ['Baby dragon bones', 30], ['Wyvern bones', 50], ['Dragon bones', 72], ['Dagannoth bones', 125], ['Airut bones', 132.5], ['Ourg bones', 140], ['Hardened dragon bones', 144], ['Dragonkin bones', 160], ['Dinosaur bones', 170], ['Frost dragon bones', 180], ['Reinforced dragon bones', 190]];
export const ASHES = [['Impious ashes', 4], ['Accursed ashes', 12.5], ['Infernal ashes', 62.5], ['Tortured ashes', 90], ['Searing ashes', 200]];
const BURY = 5800, OFFER = 1800, HOUR = 2e6; // per uur met powder of burials, per uur bij een altar, en wat een uur van je tijd waard is
export const altarOf = (con) => (con >= 75 ? { key: 'gilded', name: 'Gilded altar in je huis', x: 3.5, save: 0 } : con >= 55 ? { key: 'chapel', name: 'Chapel in Fort Forinthry, tier 2', x: 2.5, save: 0.06 } : con >= 15 ? { key: 'chapel', name: 'Chapel in Fort Forinthry, tier 1', x: 2, save: 0.03 } : { key: 'none', name: 'Gewoon begraven', x: 1, save: 0 });
const okRow = (book, n) => { const r = book?.byName?.[n.toLowerCase()]; return r?.price && r.rel !== 'onbetrouwbaar' ? r : null; };
// OSRS: bones op een gilded altar (3,5x) of bij de Chaos Temple (3,5x en de helft blijft over). Aantallen per uur van de wiki.
const BONES_OSRS = [['Bones', 4.5], ['Big bones', 15], ['Babydragon bones', 30], ['Wyrm bones', 50], ['Dragon bones', 72], ['Wyvern bones', 72], ['Drake bones', 80], ['Lava dragon bones', 85], ['Hydra bones', 110], ['Dagannoth bones', 125], ['Superior dragon bones', 150]];
function prayerOsrs({ need, book, iron }) {
  const row = (n) => { const r = book.byName?.[n.toLowerCase()]; return r?.price ? r : null; };
  const calc = (rate, x) => BONES_OSRS.map(([n, b]) => { const r = row(n); if (!r) return null; const q = Math.ceil(need / (b * x)); return { n, x: b, q, h: q / rate, gp: q * r.price, limit: r.limit || null }; }).filter(Boolean);
  const home = calc(2550, 3.5), wild = calc(1700, 7), value = (p) => p.gp + p.h * HOUR, top = Math.max(0, ...home.map((b) => b.x)), out = [];
  const mk = (b, key, title, how) => ({ key, title, how, hours: b.h, gp: iron ? null : b.gp, bone: b.n, shop: [{ n: b.n, q: b.q, gp: iron ? null : b.gp, limit: b.limit }] });
  const smart = [...home].sort((a, b) => value(a) - value(b))[0], fast = home.filter((b) => b.x >= top * 0.88).sort((a, b) => a.gp - b.gp)[0], cheap = [...wild].filter((b) => b.h <= 400).sort((a, b) => value(a) - value(b))[0];
  if (cheap) out.push(mk(cheap, 'goedkoop', 'Goedkoopst, met risico', 'wild'));
  if (smart && smart.n !== fast?.n) out.push(mk(smart, 'slim', 'Slimste keuze', 'open'));
  if (fast) out.push(mk(fast, 'snel', 'Snelst en veilig', 'open'));
  return out;
}
export function prayerPlans({ need, con = 1, book, iron = false }) {
  if (!(need > 0) || !book) return [];
  if (curGame() === 'osrs') return prayerOsrs({ need, book, iron });
  // Even nergens een betrouwbare prijs (rustig moment op de GE)? Dan liever de laatst bekende prijs dan een lege pagina
  const any = !BONES.some(([n]) => okRow(book, n)), at = (n) => (any ? book.byName?.[n.toLowerCase()] : okRow(book, n))?.price ?? null;
  const altar = altarOf(con), powder = okRow(book, 'Powder of burials') || book.byName?.['powder of burials'] || null, all = [...BONES, ...ASHES];
  const price = at;
  const line = (n, q, extra) => ({ n, q, gp: price(n) == null ? null : price(n) * q, limit: book.byName?.[n.toLowerCase()]?.limit || null, ...extra });
  const offer = all.map(([n, x]) => { const p = price(n); if (p == null) return null; const q = Math.ceil((need / (x * altar.x)) * (1 - altar.save)), h = q / OFFER; return { n, q, h, gp: p * q }; }).filter(Boolean).filter((x) => x.h <= 400).sort((a, b) => a.gp - b.gp)[0];
  const bury = powder?.price ? BONES.map(([n, x]) => { const p = price(n); if (p == null) return null; const q = Math.ceil(need / (x * 3.5)), h = q / BURY, w = Math.ceil(h * 2); return { n, x, q, h, w, gp: p * q + w * powder.price }; }).filter(Boolean) : [];
  const out = [];
  if (offer) out.push({ key: 'goedkoop', title: 'Goedkoopst en rustigst', how: altar.key, altar, hours: offer.h, gp: offer.gp, bone: offer.n, shop: [line(offer.n, offer.q)] });
  const smart = [...bury].sort((a, b) => a.gp + a.h * HOUR - (b.gp + b.h * HOUR))[0], top = Math.max(0, ...bury.map((b) => b.x));
  // Snelst: de goedkoopste soort die hooguit 12% onder de allerbeste zit. Het laatste beetje tempo kost vaak het dubbele.
  const fast = bury.filter((b) => b.x >= top * 0.88).sort((a, b) => a.gp - b.gp)[0];
  const mk = (b, key, title) => ({ key, title, how: 'powder', hours: b.h, gp: b.gp, bone: b.n, shop: [line(b.n, b.q), line('Powder of burials', b.w)] });
  if (smart && smart.n !== fast?.n && !(offer && smart.gp <= offer.gp && smart.h >= offer.h)) out.push(mk(smart, 'slim', 'Slimste keuze'));
  if (fast) out.push(mk(fast, 'snel', 'Snelst'));
  if (iron) for (const p of out) { p.gp = null; for (const s of p.shop) s.gp = null; }
  return out;
}

// ---------- skills waar je iets maakt ----------
// Alleen wat spelers echt trainen: anders wint een toevallige GE-prijs ("1 miljoen keer neem oil"). Het getal is hoeveel je er per uur
// maakt volgens de trainingsgidsen van de wiki; null = dat staat er niet, en dan noemen we ook geen tijd.
// Summoning ontbreekt: charms staan niet op de GE, dus een eerlijke prijs is er niet.
const raw = (m, a, b) => m.m.length === 1 && m.m[0][0].toLowerCase() === `${a} ${b}`.toLowerCase();
export const REAL = {
  Cooking: [[(m) => raw(m, 'raw', m.o), 1400]],
  Crafting: [[(m) => /^(sapphire|emerald|ruby|diamond|dragonstone)$/i.test(m.o) && raw(m, 'uncut', m.o), 5600], [(m) => /^(water|air) battlestaff$/i.test(m.o), 2200], [(m) => /^(green|blue|red|black|royal) dragonhide body$/i.test(m.o), null]],
  Fletching: [[(m) => /(shortbow|longbow)$/i.test(m.o) && m.m.some(([n]) => /^bowstring$/i.test(n)) && m.m.some(([n]) => /unstrung/i.test(n)), 2700], [(m) => /^(broad arrow|(bronze|iron|steel|mithril|adamant|rune|orikalkum|necronium|bane|elder rune|dragon) (arrow|dart|bolts))$/i.test(m.o), null]],
  Herblore: [[(m) => /^(attack|strength|defence|energy|prayer|restore|combat|ranging|magic|super (attack|strength|defence|energy|restore|ranging|magic|prayer|necromancy)( potion)?|saradomin brew|zamorak brew|extreme \w+|overload)( potion)? \(\d\)$/i.test(m.o), null], [(m) => /^harralander tar$/i.test(m.o), null]],
  Construction: [[(m) => /^(oak larder|teak long table|mahogany long table|eternal long table|teak larder|oak long table)$/i.test(m.o), null]],
};
// OSRS, met de aantallen per uur uit de gidsen van de OSRS Wiki
const REAL_OSRS = {
  Cooking: [[(m) => raw(m, 'raw', m.o), 1400]],
  Crafting: [[(m) => /^(sapphire|emerald|ruby|diamond)$/i.test(m.o) && raw(m, 'uncut', m.o), 2780], [(m) => /^(water|earth|fire|air) battlestaff$/i.test(m.o), 2450], [(m) => /^(green|blue|red|black) d'hide body$/i.test(m.o), 1705]],
  Fletching: [[(m) => /longbow$/i.test(m.o) && m.m.some(([n]) => /^bowstring$/i.test(n)), 2450], [(m) => /longbow \(u\)$/i.test(m.o) && m.m.length === 1, 1800]],
  Herblore: [[(m) => /^(attack|strength|defence|energy|prayer|agility|super (attack|strength|defence|energy|restore)|ranging|magic|saradomin brew|super combat)( potion)?\s?\(\d\)$/i.test(m.o) && m.m.length <= 4, 2500]],
};
export function realMethods(recipes, skill, book) {
  const rules = (curGame() === 'osrs' ? REAL_OSRS : REAL)[skill];
  return rules ? methodsFor(recipes, skill, book).map((m) => { const r = rules.find(([f]) => f(m)); return r && m.cost > 0 ? { ...m, perHour: r[1] } : null; }).filter(Boolean) : [];
}
// Boodschappen bij een goedkoopste route: alles bij elkaar opgeteld, duurste eerst
export function shopOf(path, book, max = 7) {
  const sum = new Map();
  for (const s of path?.steps || []) for (const [n, q] of s.m.m || []) if (!/^coins$/i.test(n)) sum.set(n, (sum.get(n) || 0) + q * s.actions);
  const l = [...sum].map(([n, q]) => ({ n, q: Math.ceil(q), gp: (gePrice(book, n) ?? 0) * q, limit: book?.byName?.[n.toLowerCase()]?.limit || null })).sort((a, b) => b.gp - a.gp);
  return { list: l.slice(0, max), more: Math.max(0, l.length - max) };
}

// hours: null = de wiki noemt te weinig cijfers. open: het is minstens zoveel uur, want voor een deel is de tijd onbekend.
// Alle keuzes voor een skill, klaar om te tonen
export function plansFor({ data, recipes, book, skill, xp, target, levels = {}, quests, iron = false, con }) {
  const need = xpFor(target, skill) - xp;
  if (!(need > 0)) return [];
  if (skill === 'Prayer') return prayerPlans({ need, con: con ?? levels.Construction ?? 1, book, iron });
  const methods = data?.skills?.[skill]?.methods;
  if (!methods?.length) return [];
  const o = { skill, xp, target, levels, quests, iron }, now = route(methods, o), calm = route(methods, { ...o, mode: 'calm' }), best = route(methods, { ...o, mode: 'all' });
  const alike = same(now, calm) && !now.steps.some((s) => s.m?.calm), out = [];
  if (alike) out.push({ key: 'nu', title: now.steps.every((s) => s.m?.effort === 'afk') ? 'Rustigst en snelst voor jou' : 'Beste voor jou', r: now });
  else { out.push({ key: 'rustig', title: 'Rustigst', r: calm }); out.push({ key: 'nu', title: 'Snelst voor jou', r: now }); }
  if (recipes && book && !iron) {
    let l = 1; while (l < target && xpFor(l + 1, skill) <= xp) l++;
    if (skill === 'Smithing' && curGame() === 'rs3') {
      const f = forgingPlan({ fromXp: xp, fromLevel: l, toLevel: target, book, recipes, xpFor: (x) => xpFor(x, skill) });
      if (f?.segments?.length && f.net != null) out.push({ key: 'goedkoop', title: 'Smeden uit bars', forge: f, note: f.note, gp: f.net, hours: f.hours, shop: { list: f.segments.map((g) => ({ n: g.bar, q: g.bars, gp: g.barCost, limit: book.byName?.[g.bar.toLowerCase()]?.limit || null })), more: 0 } });
    } else {
      const path = cheapestPath(realMethods(recipes, skill, book), { fromXp: xp, fromLevel: l, toLevel: target, xpFor: (x) => xpFor(x, skill), window: 25 });
      if (path.steps.length && !path.blocked) { const timed = path.steps.every((s) => s.m.perHour); out.push({ key: 'goedkoop', title: 'Goedkoopst', path, gp: path.total, hours: timed ? path.steps.reduce((t, s) => t + s.actions / s.m.perHour, 0) : null, shop: shopOf(path, book) }); }
    }
  }
  // Alleen tonen als quests echt tijd schelen
  const quest = best.miss.filter((m) => m.type === 'quest');
  if (quest.length && !same(best, now) && (now.sure < best.sure - 0.05 || (best.sure >= now.sure - 0.05 && best.hours < now.hours * 0.95))) out.push({ key: 'quests', title: quest.length === 1 ? `Met ${quest[0].quest}` : `Met ${quest.length} quests erbij`, r: best, quests: quest.map((q) => q.quest) });
  return out.map((p) => (p.r ? { ...p, hours: p.r.sure < 0.5 ? null : p.r.hours, open: p.r.sure < 0.98 } : p));
}

export const dryChance = (rate, kills) => (rate > 1 && kills >= 0 ? Math.pow(1 - 1 / rate, kills) : rate === 1 ? (kills > 0 ? 0 : 1) : null);
