// Wat je meeneemt en aanzet: een hele uitrusting voor een boss, eten, familiars, perks, en antwoorden met een extra voorwaarde
// (binnen een uur, boven 10M, een hele avond). Getallen en advies gecontroleerd op de RuneScape Wiki, 31 december 2026; de tekst is van tick.
import { norm, plain } from './know.js';
import { isTopic, sameWord } from './read.js';
import { COMMON } from './words.js';
import { bagFor, PROTECT } from '../bossprep.js';

const FOOD = [['Sailfish', 2400], ['Rocktail', 2300], ['Manta ray', 2275], ['Cavefish', 2200], ['Great white shark', 2100], ['Shark', 2000], ['Monkfish', 1600], ['Catfish', 1500], ['Swordfish', 1400], ['Lobster', 1200], ['Tuna', 750], ['Salmon', 625], ['Trout', 375]];
const BREW = 'Saradomin brew (4)';
// [level, naam, wat hij doet, pouch of contract]
const pouch = (n) => `${n} pouch`, bind = (n) => `Binding contract (${n.toLowerCase()})`;
const FIGHT = [[96, 'Ripper demon', 'Slaat harder hoe minder life points je target heeft', bind], [90, "Kal'gerion demon", 'Geeft je 1% meer kans op een critical hit', bind], [87, '*nihil', 'Geeft je 5% meer accuracy', pouch], [73, 'Blood reaver', 'Zet 25% van wat jij healt om in damage', bind], [45, 'Hellhound', 'Vangt 20% van de damage voor je op', bind], [1, 'Spirit wolf', 'Een simpele helper voor de start', pouch]];
const NIHIL = { Melee: 'Blood nihil', Ranged: 'Shadow nihil', Magic: 'Smoke nihil', Necromancy: 'Ice nihil' };
const BOB = [[99, 'Pack mammoth', 32], [96, 'Pack yak', 30], [67, 'War tortoise', 18], [52, 'Spirit terrorbird', 12], [40, 'Bull ant', 9], [25, 'Spirit kalphite', 6], [13, 'Thorny snail', 3]];
const HELP = { Fishing: [[74, 'Granite lobster', '+4 Fishing'], [56, 'Ibis', '+3 Fishing'], [16, 'Granite crab', '+1 Fishing']], Mining: [[75, 'Gargoyle', '+12 mining damage', bind], [73, 'Obsidian golem', '+7 mining damage'], [34, 'Void ravager', '+3 mining damage'], [18, 'Desert wyrm', '+1 mining damage']], Woodcutting: [[33, 'Beaver', '+2 Woodcutting']], Farming: [[64, 'Stranger plant', '+1 Farming en 4% erbij'], [28, 'Compost mound', '+1 Farming en 2% erbij'], [4, 'Dreadfowl', '+1 Farming']], Hunter: [[71, 'Arctic bear', '+7 Hunter'], [57, 'Spirit graahk', '+5 Hunter']], Firemaking: [[84, 'Reborn phoenix', '+12 Firemaking'], [72, 'Phoenix', '+6 Firemaking'], [46, 'Pyrelord', '+3 Firemaking']], Agility: [[62, 'Abyssal lurker', '+4 Agility'], [52, 'Spirit terrorbird', '+2 Agility']], Thieving: [[62, 'Abyssal lurker', '+4 Thieving'], [47, 'Magpie', '+2 Thieving en 3% meer kans']], Divination: [[81, 'Nightmare muspah', 'Draagt memories en energy, en geeft 3% meer kans op enriched memories']], Herblore: [[41, 'Macaw', 'Betere kruiden als drop']], Prayer: [[80, 'Holy scarab', 'Je prayer loopt half zo snel leeg']] };

// Perks per plek. basis = gewone gizmos, start = ancient gizmos voor je eerste bosses, top = als je alles kunt maken
const two = '2h', PARTS = [[two, 'Two-handed'], ['mh', 'Main hand'], ['oh', 'Off-hand'], ['top', 'Body'], ['leg', 'Legs']];
const PERK = {
  basis: { all: { [two]: 'Precise 2 + Eruptive 2', mh: 'Precise 2', oh: 'Eruptive 2', top: 'Biting 2 + Scavenging 2', leg: 'Crackling 2 + Venomblood' }, Necromancy: { leg: 'Crackling 2 + Invigorating 2' } },
  start: { all: { [two]: 'Precise 6, en Eruptive 4', mh: 'Precise 6', oh: 'Eruptive 4', top: 'Crackling 4 Relentless 3, en Biting 3', leg: 'Impatient 4, en Enhanced Devoted 4' }, Necromancy: { top: 'Crackling 4 Relentless 3, en Equilibrium 2', leg: 'Invigorating 4, en Enhanced Devoted 4' } },
  top: { all: { [two]: 'Precise 6 Ruthless 1, en Aftershock 4 Eruptive 2', mh: 'Precise 6 Aftershock 1', oh: 'Aftershock 4 Eruptive 2', top: 'Relentless 5 Crackling 4, en Biting 4', leg: 'Impatient 4 Devoted 4, en Ultimatums 4' }, Ranged: { [two]: 'Precise 6 Caroming 1, en Aftershock 4 Eruptive 2', oh: 'Caroming 4 Eruptive 2' }, Magic: { [two]: 'Precise 6 Ultimatums 4, en Aftershock 4 Eruptive 2', leg: 'Energising 4 Invigorating 3, en Ultimatums 4' }, Necromancy: { top: 'Ultimatums 4 Crackling 4, en Equilibrium 4', leg: 'Invigorating 4, en Ultimatums 4' } },
};
const TOOL = [['Mining, Woodcutting en Hunter', 'Honed 2 + Refined 2', 'Honed 6 + Fortune 3', 'Rune pickaxe'], ['Fishing', 'Honed 2 + Wise 2', 'Honed 6 + Fortune 3', 'Fishing rod'], ['Snelle XP in plaats van grondstoffen', 'Honed 2 + Furnace 2', 'Honed 6 + Furnace 4', 'Dragon hatchet'], ['Smithing', 'Rapid 2 + Breakdown 2', 'Rapid 3 + Tinker 4', 'Hammer'], ['Firemaking', 'Rapid 2 + Pyromaniac 2', 'Rapid 3 + Pyromaniac 6', 'Tinderbox']];
export const STYLE_RE = [['Necromancy', / (necromancy|necro|necr|necromancer) /], ['Melee', / (melee|attack|strength|str|att) /], ['Ranged', / (ranged|range|rng) /], ['Magic', / (magic|mage|magie) /]];
const clock = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

// Vaste plekken en rondes waar je vaak naar vraagt: [herkenning, titel, uitleg, rijen, vervolg, link]
const KNOWN_WAYS = [
  [/ (herb|kruiden) ?(run|runs|ronde|rondje|patch|patches) /, 'Een herb run gaat langs negen patches', ['Herbs groeien in 80 minuten. Loop langs alle patches, oogst, doe compost erin en plant opnieuw.', 'Ultracompost geeft je de meeste kruiden per patch.'], [['Falador', 'Ten zuiden van Falador'], ['Port Phasmatys', 'Ten westen, met je Ectophial'], ['Catherby', 'Ten noorden, met de lodestone'], ['Ardougne', 'Ten noorden, met de lodestone'], ['Marigold Farm', 'Bij Wendlewick, met de lodestone'], ['Garden of Kharid', 'Bij Het\'s Oasis'], ['Trollheim', 'Wordt nooit ziek, na My Arm\'s Big Adventure'], ['Prifddinas', 'In de Crwys-wijk, na Plague\'s End'], ['Wilderness', 'Ten noorden van de Crater, pas op voor andere spelers']], ['Hoe train ik Farming?', 'Hoe train ik Herblore?'], ['skills', 'Farming', 'Farming guide'], 'Grimy ranarr'],
  [/ (waar|where|kopen|koop|buy|winkel|shop|shops) .*(?:^| )(runes|rune shops?|rune winkels?) /, 'Runes koop je op de GE of bij een Magic shop', ['Op de GE gaat het snelst. Elke shop heeft elke dag nieuwe voorraad, en die spaart tot een week op.', 'De shop in de Mage Training Arena raakt nooit leeg.'], [['Mage Training Arena', 'Ten noorden van Het\'s Oasis'], ['Magic Guild Store', 'In Yanille'], ['Baba Yaga\'s Magic Shop', 'Op Lunar Isle, ook astral runes'], ['Aubury\'s Rune Shop', 'In Varrock, bij de oostelijke bank'], ['Betty\'s Magic Emporium', 'In Port Sarim'], ['Carwen Essencebinder', 'In Burthorpe']], ['Hoe train ik Magic?', 'Hoe train ik Runecrafting?'], null, 'Rune essence'],
  [/ (ritual site|ritual plek|ritual pedestal) | (?:waar|where) (?:.* )?rituals? /, 'De ritual site is in de City of Um', ['Neem de lodestone van Um. Heb je die nog niet, doe dan eerst de quest Necromancy!.', 'Daar zet je kaarsen en glyphs neer en start je het ritual bij het midden.'], [], ['Wat is een ritual?', 'Hoe train ik Necromancy?', 'Hoeveel necroplasm voor 1000 ink?'], ['skills', 'Necromancy', 'Necromancy guide'], null],
];
export function kitAnswers({ base, K, me, lv, price, time, gp, num, few, qRow, bRow, iRow, reach }) {
  const have = (n) => (me.hold?.get(norm(n)) || 0) + (me.owned?.has(n) ? 1 : 0), cost = (n) => price(n), tagOf = (n, q = 1) => (have(n) ? 'heb je' : cost(n) != null ? gp(cost(n) * q) : 'niet te koop');
  const skillOf = (S) => (S === 'Melee' ? (lv('Attack') < lv('Strength') ? 'Strength' : 'Attack') : S), sum = lv('Summoning');
  const wing = (S) => FIGHT.map(([l, n, t, f]) => { const x = n === '*nihil' ? NIHIL[S] : n; return { l, n: x, t, item: f(x) }; }), best = (l) => l.find((x) => x.l <= sum), bob = () => BOB.map(([l, n, q]) => ({ l, n, q, t: `Draagt ${q} items voor je`, item: pouch(n) }));
  const famRow = (x) => ({ ...iRow({ n: x.item }, x.t, tagOf(x.item)), t: x.n }), eat = () => { const c = lv('Constitution') || 10; return c >= 90 ? 'Rocktail' : c >= 60 ? 'Shark' : c >= 45 ? 'Swordfish' : 'Lobster'; };
  const A = {
    kit(k) {
      const b = K.bosses.get(k), S = b.style || K.style, dl = b.doll, rows = [];
      if (b.b.skill) return null;
      let miss = 0; const put = (n, s, q = 1) => { if (rows.some((x) => x.key === `i:${n}`)) return; if (!have(n) && cost(n) != null) miss += cost(n) * q; rows.push(iRow({ n }, s, tagOf(n, q))); };
      if (dl) for (const [sl, l] of [['right', 'Weapon'], ['left', 'Off-hand'], ['head', 'Head'], ['torso', 'Body'], ['legs', 'Legs'], ['hands', 'Gloves'], ['feet', 'Boots']]) if (dl[sl]?.it) put(dl[sl].it.n, `${l}${dl[sl].it.t ? `, tier ${dl[sl].it.t}` : ''}`);
      const bag = bagFor({ rec: b.rec, prep: b.prep, levels: me.levels, style: S }); for (const x of bag) put(x.n, `${x.q ? `Neem er ongeveer ${x.q} mee` : x.why}`, x.q || 1);
      const f = best(wing(S)), c = best(bob()); if (f) { if (!have(f.item) && cost(f.item)) miss += cost(f.item); rows.push(famRow(f)); }
      const pr = PROTECT[b.rec.protect];
      return { t: `Dit neem je mee naar ${b.n}`, p: [`Met ${S}. ${miss > 0 ? `Wat je nog niet hebt kost samen ongeveer ${gp(miss)}.` : 'Alles wat te koop is heb je al.'}`, pr ? `Zet ${pr[0]} aan.` : '', c && c.q > 9 ? `Kom je eten tekort? Neem dan een ${c.n}, die draagt ${c.q} items.` : ''], rows, all: true, net: [`b:${k}`], fan: bag.slice(0, 1).map(() => `b:${k}`), next: [`Hoe versla ik ${b.n}?`, `Kan ik ${b.n} aan?`, `Welke perks voor ${S}?`], subj: b.n };
    },
    potions(k) { const b = k && K.bosses.get(k), S = b?.style || K.style, l = bagFor({ rec: b?.rec || {}, prep: b?.prep || {}, levels: me.levels, style: S }).filter((x) => !x.q && !x.each); return { t: b ? `Deze potions neem je mee naar ${b.n}` : `Deze potions gebruik je met ${S}`, p: [b ? '' : 'Tegen draken komt er een antifire bij, tegen gif een antipoison.', lv('Herblore') < 96 ? 'Vanaf Herblore 96 maak je overloads, die vervangen de losse potions.' : ''], rows: l.map((x) => iRow({ n: x.n }, x.why, tagOf(x.n))), next: b ? [`Wat neem ik mee naar ${b.n}?`] : ['Beste food', 'Beste familiar', 'Hoe train ik Herblore?'] }; },
    food() { const top = eat(), l = FOOD.filter(([n]) => cost(n) != null || have(n)), per = [...l].filter(([n]) => cost(n) > 0).sort((a, b) => b[1] / cost(b[0]) - a[1] / cost(a[0]))[0], y = FOOD.find((x) => x[0] === top); return { t: `${top} past het best bij jou`, p: [`Eén ${top} healt ${y[1].toLocaleString('nl-NL')} life points.`, per && per[0] !== top ? `De meeste healing voor je geld geeft nu ${per[0]}.` : '', `Een ${BREW} kun je tussendoor drinken voor extra healing.`], rows: [y, ...l.filter((x) => x[0] !== top)].slice(0, 7).map(([n, h]) => iRow({ n }, `Healt ${h.toLocaleString('nl-NL')} life points`, tagOf(n))), next: ['Beste familiar', 'Welke potions gebruik ik?', 'Hoe blijf ik in leven?'] }; },
    familiar(kind, S = K.style, s = null) {
      const l = kind === 'bob' ? bob() : kind === 'skill' && HELP[s] ? HELP[s].map(([a, n, t, f = pouch]) => ({ l: a, n, t, item: f(n) })) : wing(S), x = best(l), later = [...l].reverse().find((y) => y.l > sum);
      const rows = l.map((y) => ({ ...famRow(y), s: `${y.t}${y.l > sum ? `, vanaf Summoning ${y.l}` : ''}` })), what = kind === 'bob' ? 'om spullen te dragen' : kind === 'skill' ? `voor ${s}` : `om mee te vechten met ${S}`;
      return { t: x ? `${x.n} is je beste familiar ${what}` : `Daarvoor heb je eerst Summoning ${l.at(-1).l} nodig`, p: [x ? `${x.t}.` : '', later ? `Vanaf Summoning ${later.l} krijg je ${later.n}. Jij hebt ${sum}.` : '', kind === 'fight' ? `Doe je lange trips? Een ${best(bob())?.n || 'Bull ant'} draagt extra eten.` : ''], rows, net: ['s:Summoning'], next: [kind === 'bob' ? 'Beste familiar om mee te vechten' : 'Beste familiar om spullen te dragen', 'Hoe train ik Summoning?'], link: { to: ['skills', 'Summoning'], label: 'Summoning guide' } };
    },
    perks(S = K.style) {
      const inv = lv('Invention'), set = (k) => ({ ...PERK[k].all, ...PERK[k][S] }), now = inv >= 100 ? 'start' : 'basis', later = inv >= 100 ? 'top' : 'start', a = set(now), z = set(later), it = { [two]: 'Weapon gizmo shell', mh: 'Weapon gizmo shell', oh: 'Weapon gizmo shell', top: 'Armour gizmo shell', leg: 'Armour gizmo shell' };
      const miss = ['Crafting', 'Divination', 'Smithing'].filter((s) => lv(s) < 80);
      return { t: `Zet dit in je ${S} gear`, p: [miss.length ? `Voor Invention heb je eerst ${few(miss.map((s) => `${s} 80`), 3)} nodig.` : '', now === 'basis' ? 'Dit maak je met gewone gizmos. Daarna komen de ancient gizmos, die zijn een stuk sterker.' : 'Dit maak je met ancient gizmos en is genoeg voor de meeste bosses.', 'Op een two-handed weapon, body en legs passen twee gizmos.'], rows: PARTS.map(([k, n]) => ({ key: `i:${it[k]}`, t: `${n}: ${a[k]}`, s: `Later: ${z[k]}` })), next: ['Welke perks op mijn tools?', `Beste ${S} gear`, 'Hoe train ik Invention?'], link: { to: ['invention'], label: 'Invention' }, page: 'Optimal PvM perk setup' };
    },
    toolPerks() { return { t: 'Zet Honed op alles waarmee je verzamelt', p: ['Honed geeft je vaker iets. De tweede perk hangt af van wat je wilt.', 'De eerste is te maken met gewone gizmos, de tweede met ancient gizmos.'], rows: TOOL.map(([n, a, b]) => ({ key: 'i:Tool gizmo shell', t: `${n}: ${a}`, s: `Later: ${b}` })), next: ['Welke perks voor mijn gear?', 'Hoe train ik Invention?'], link: { to: ['invention'], label: 'Invention' } }; },
    auras() { return { t: 'Auras bestaan niet meer', p: ['Jagex heeft ze in april 2026 uit de game gehaald. De meeste effecten krijg je nu vanzelf, door je levels, of als spell.', 'Je hoeft er dus geen meer te kiezen.'], next: ['Hoe word ik sterker?', 'Welke perks voor mijn gear?'], page: 'Aura' }; },
    questFit(h) {
      const l = [...K.Q.values()].filter((q) => !K.me.done.has(q.n) && K.can(q) && q.h <= h * 1.05), at = new Map((me.route || []).map((n, i) => [n, i])), pos = (n) => at.get(n) ?? 999, pickd = []; let left = h * 1.05;
      if (!l.length) { const s = [...K.Q.values()].filter((q) => !K.me.done.has(q.n) && K.can(q)).sort((a, b) => a.h - b.h)[0]; return { t: `In ${time(h)} past geen quest die je nu kunt doen`, p: [s ? `De kortste is ${plain(s.n)}, ongeveer ${time(s.h)}.` : ''], rows: s ? [qRow(s.n)] : [], next: [`Ik heb ${time(h)}`] }; }
      for (const q of l.sort((a, b) => pos(a.n) - pos(b.n) || K.opens(b.n).length - K.opens(a.n).length || a.h - b.h)) if (q.h <= left) { pickd.push(q); left -= q.h; } const rest = l.filter((q) => !pickd.includes(q)); const tot = pickd.reduce((a, q) => a + q.h, 0);
      return { t: pickd.length > 1 ? `Deze ${pickd.length} quests passen samen in ${time(h)}` : `${plain(pickd[0].n)} past in ${time(h)}`, p: [`Samen duurt dat ongeveer ${time(tot)}. Bovenaan staat wat je het verst brengt.`, rest.length ? `Los passen er nog ${rest.length} andere in.` : ''], rows: [...pickd.map((q) => qRow(q.n)), ...rest.slice(0, 4).map((q) => ({ ...qRow(q.n), s: 'In plaats van een van de andere' }))], fan: pickd.map((q) => `q:${q.n}`), next: ['Wat is mijn volgende quest?', `Ik heb ${time(h)}`] };
    },
    dropsAbove(v, only) {
      // Van de rare drop table valt overal hetzelfde: dat zegt niets over deze boss
      const times = new Map(); for (const b of K.bosses.values()) for (const n of new Set(b.drops.map((x) => x.n))) times.set(n, (times.get(n) || 0) + 1);
      const l = [...K.bosses.values()].map((b) => ({ b, d: b.drops.filter((x) => x.n !== 'Coins' && times.get(x.n) < 13 && (price(x.n) || 0) >= v && x.p < 1).sort((a, c) => price(c.n) - price(a.n)) })).filter((x) => x.d.length && (!only || ['now', 'tight', 'done'].includes(x.b.group))), ok = (b) => ['now', 'tight', 'done'].includes(b.group); l.sort((a, c) => ok(c.b) - ok(a.b) || price(c.d[0].n) - price(a.d[0].n));
      if (!l.length) return { t: `${only ? 'Geen boss die jij aankunt' : 'Geen boss'} dropt iets boven ${gp(v)}`, p: ['Met de GE-prijzen van nu.'], next: ['Welke boss levert mij het meeste op?'] }; const n = l.filter((x) => ok(x.b)).length;
      return { t: `${num(l.length, 'boss dropt', 'bosses droppen')} iets boven ${gp(v)}`, p: [only ? '' : n ? `Daarvan kun je er ${n} nu aan. Die staan bovenaan.` : 'Die zijn voor jou nu allemaal nog te sterk.'], rows: l.slice(0, 14).map(({ b, d }) => bRow(b, `${d[0].n}${d.length > 1 ? ` en ${d.length - 1} meer` : ''}${ok(b) ? '' : ', kun je nog niet aan'}`, gp(price(d[0].n)))), net: l.slice(0, 6).map((x) => `b:${x.b.key}`), next: ['Welke bosses kan ik aan?', 'Hoe verdien ik geld?'] };
    },
    evening(h, now = Date.now(), chill = false) {
      const d = new Date(now), from = new Date(now); if (d.getHours() < 17) from.setHours(19, 0, 0, 0); else { from.setSeconds(0, 0); from.setMinutes(Math.ceil((d.getMinutes() + 1) / 5) * 5); }
      let t = +from, left = h; const rows = [], add = (x, u) => { rows.push({ ...x, tag: clock(t) }); t += Math.round((u * 60) / 5) * 3e5; left -= u; }, order = me.order || [], route = [...new Set([...(me.route || []), ...order.filter((x) => x.kind === 'quest').map((x) => x.quest?.n || x.title)])].map((n) => K.Q.get(n)).filter((q) => q && !K.me.done.has(q.n) && K.can(q));
      if (!route.length) route.push(...[...K.Q.values()].filter((q) => !K.me.done.has(q.n) && K.can(q)).sort((a, c) => K.opens(c.n).length - K.opens(a.n).length).slice(0, 12));
      if (!chill) { let budget = h * .55; for (const q of route) if (q.h <= budget && rows.length < 3) { add({ ...qRow(q.n), s: `Quest, ongeveer ${time(q.h)}` }, Math.max(q.h, .25)); budget -= q.h; } }
      const b = [K.bosses.get(K.next), ...[...K.bosses.values()].sort((a, c) => K.killValue(c) - K.killValue(a))].find((x) => x && ['now', 'done'].includes(x.group) && !x.b.team && !x.b.skill); if (!chill && b && left >= 1) add(bRow(b, 'Boss, ongeveer 45 minuten'), .75);
      const s = order.find((x) => x.kind === 'skill' && lv(x.skill))?.skill || Object.keys(K.me.lv).filter((x) => lv(x) < 99).sort((a, c) => K.asks(c, lv(c), lv(c) + 5).direct.length - K.asks(a, lv(a), lv(a) + 5).direct.length)[0]; if (s && left > .2) { const m = K.method(s, lv(s)), x = (chill || rows.length ? m.afk : m.best) || m.best, u = left; let to = lv(s); while (to < 120 && K.hours(s, lv(s), to + 1, K.me.xp[s]) <= u) to++; add({ key: `s:${s}`, t: to > lv(s) ? `${s} ${lv(s)} naar ${to}` : `${s} trainen`, s: `${x?.title || 'Trainen'}, ongeveer ${time(u)}`, ask: `Hoe train ik ${s}?` }, u); }
      if (!rows.length) return null; rows.push({ key: '', t: 'Klaar', s: '', tag: clock(t) });
      return { t: `Zo vul je ${time(h)}, van ${clock(+from)} tot ${clock(t)}`, p: [chill ? 'Alleen rustige dingen, zonder veel klikken.' : rows.length > 3 ? 'Eerst wat aandacht vraagt, daarna iets rustigs om mee af te sluiten.' : ''], rows, all: true, net: rows.map((x) => x.key).filter(Boolean), next: ['Plan een rustige avond', 'Wat moet ik nu doen?'] };
    },
    slayOrBoss() {
      const kill = (x) => /^(killing|slaying)/i.test(x.name), l = (me.methods || []).filter(kill).slice(0, 3), bs = [...K.bosses.values()].filter((b) => ['now', 'done'].includes(b.group) && K.killValue(b) > 0).sort((a, c) => K.killValue(c) - K.killValue(a)).slice(0, 4); if (!bs.length) return null;
      return { t: `Voor geld zijn bosses beter, begin met ${bs[0].n}`, p: [`Die levert gemiddeld ${gp(K.killValue(bs[0]))} per kill op.`, 'Slayer doe je voor de XP en omdat het nieuwe monsters en items opent. Komt een boss langs als taak, dan heb je allebei.'], rows: [...bs.map((b) => bRow(b, 'Boss, gemiddeld per kill', gp(K.killValue(b)))), ...l.map((x) => ({ key: 's:Slayer', t: x.name, s: 'Per uur', tag: gp(x.gp) }))], net: bs.map((b) => `b:${b.key}`), next: ['Hoe verdien ik geld?', 'Welke Slayer master?'] };
    },
    tierSoon(t, S) { const s = skillOf(S); if (lv(s) >= t) return null; const x = reach(s, t); return { ...x, t: `Tier ${t} kun je dragen over ongeveer ${time(K.hours(s, lv(s), t, K.me.xp[s]))}`, p: [`Daar heb je ${s} ${t} voor nodig, jij hebt ${lv(s)}.`, ...(x.p || [])], next: [`Beste tier ${t} ${S} gear`, `Hoe train ik ${s}?`] }; },
  };
  const ways = ([, t, p, rows, next, link, pic]) => ({ t, p, rows: rows.map(([n, s]) => ({ key: pic ? `i:${pic}` : '', t: n, s })), all: true, next, link: link ? { to: link.slice(0, 2), label: link[2] } : null });
  A.way = (x) => ways(x);
  const TAKE = / (neem ik mee|meenemen|mee ?nemen|neem je mee|mee naar|nemen naar|take to|bring|bring to|inventory|loadout|uitrusting|inpakken|pak ik in|heb ik nodig bij|moet ik mee) /;
  function route(u) {
    const w = u.w, tt = ` ${u.t} `, real = u.thing.filter((x) => !x.guess), boss = real.find((x) => x.t === 'boss'), S = STYLE_RE.find((x) => x[1].test(tt))?.[0], long = real.some((x) => x.n > 1 && x.t !== 'boss'), s = u.skill;
    if (/ charms? /.test(tt) && !w.price && !real.some((x) => x.t === 'item' && x.n > 1)) return { none: true };
    if (/ bonds? /.test(tt) && !real.length && !w.buy && !w.spend && !/ (gp|geld|money|spaar|sparen|save|saving) /.test(tt)) return { none: true };
    const wy = !real.some((x) => ['boss', 'quest'].includes(x.t)) && !w.price && !w.long && !w.make && KNOWN_WAYS.find((x) => x[0].test(tt)); if (wy) return A.way(wy);
    if (/ slayer (?:helm|helmet|helmets) /.test(tt)) return { none: true };
    if (/ auras? /.test(tt) && !long) return A.auras();
    if (/ (perk|perks|gizmos?) /.test(tt) && !/ (wat is|what is|wat zijn|what are|hoe maak|how do i make) /.test(tt) && !long) return / (tools?|gereedschap|pickaxe|hatchet|mattock|skilling|skillen|rod) /.test(tt) ? A.toolPerks() : S || w.best || w.list || w.gear || w.need || / (moet|should|mijn|my|zet) /.test(tt) ? A.perks(S || (boss && K.bosses.get(boss.id).style) || K.style) : null;
    if (/ (potions?|pots?|drankjes|overloads?) /.test(tt) && !/ (cauldrons?|huis|house|poh) /.test(tt) && !w.make && !w.price && !w.drops && !real.some((x) => x.t === 'item') && (boss || w.best || w.list || TAKE.test(tt) || w.use)) return A.potions(boss?.id);
    if (/ (food|eten|voedsel) /.test(tt) && !/ (wanneer|when|eat food) /.test(tt) && !long && !w.make && !s && (w.best || w.list || w.use || boss || u.t.split(' ').length < 4 || / (heal|healt|healen|neem|meeste|most) /.test(tt))) return A.food();
    if (/ (familiars?|beast of burden|bob) /.test(tt) && !long && (w.best || w.list || w.use || boss || s || / (moet|neem|should|dragen|draagt|carry) /.test(tt)) && !/ (wat is|what is) /.test(tt)) { const f = ['Attack', 'Strength', 'Ranged', 'Magic', 'Necromancy', 'Slayer', 'Defence', 'Summoning']; return A.familiar(/ (dragen|draagt|carry|inventory|spullen|bob|burden|items) /.test(tt) ? 'bob' : s && !f.includes(s) && HELP[s] ? 'skill' : 'fight', S || (boss && K.bosses.get(boss.id).style) || K.style, s); }
    if (boss && real.length === 1 && TAKE.test(tt) && !/ (kom ik|route) /.test(tt)) { const x = A.kit(boss.id); if (x) return x; }
    if (w.quest && u.hours && !real.length && !s && !w.no) return A.questFit(u.hours);
    if (u.amount >= 1e4 && !real.length && w.pvm && / (drop|drops|dropt|droppen|loot|iets|items?) /.test(tt) && / (boven|meer|over|above|more|minstens|duurder|hoger|vanaf|least|waard|worth|van) /.test(tt)) return A.dropsAbove(u.amount, w.can);
    if (/ (plan|planning|schema|indelen|deel in|vul|invullen|schedule) /.test(tt) && (/ (avond|middag|ochtend|dag|evening|afternoon|morning|night|day|weekend|sessie|session) /.test(tt) || u.hours) && !real.length && !s) return A.evening(u.hours || (/ (dag|day|weekend) /.test(tt) ? 6 : 3), undefined, w.chill);
    if (/ (slayer|slayen) /.test(tt) && / (bossen|boss|bosses|bossing) /.test(tt) && w.compare && (w.money || w.worth || w.best || / beter /.test(tt)) && !real.length) return A.slayOrBoss();
    const tr = tt.match(/ (?:t|tier )(\d{2}) /); if (tr && !real.length && !w.price && (w.long || w.fast)) return A.tierSoon(+tr[1], S || K.style);
    if (w.quest && !w.can && !w.need && !w.ach && real.length === 1 && ['place', 'ach'].includes(real[0].t) && / (in|rond|bij|around|near) /.test(tt)) return { none: true };
    if (real.length === 1 && real[0].t === 'quest' && / (waar|where) /.test(tt) && / (begin|begint|beginnen|start|starten|moet ik zijn|moet ik heen|sta ik|should i be|do i go) /.test(tt)) return base.guide(real[0].id);
    return null;
  }
  void base; return { A, route };
}

// Doorvragen: van "en voor melee?" of "wanneer druk ik die?" een hele vraag maken met wat je net vroeg
const PER = /\b(?:eergisteren|gisteren|vandaag|yesterday|today|(?:dit|het|this|last|afgelopen|vorig) weekend|(?:deze|vorige|afgelopen|laatste|this|last) (?:week|maand|month|jaar|year)|dit jaar|vorig jaar)\b/, STY = /\b(?:necromancy|necro|melee|ranged|range|magic|mage)\b/, GRP = /\b(?:groepen|groep|aoe|groups?|meerdere monsters)\b/, PRO = /\b(?:die|dat|hem|deze|ie|it|that|them|daarvan|ervan|daarvoor|ervoor|daarmee|ermee)\b/, AND = /^(?:en|and|maar|of|what about|how about|hoe zit het met|and for|then)\s+/, PRE = /^(?:dan\s+)?(?:met|voor|bij|op|in|tegen|van|for|with|on|against)\s+/;
export function followUps(t, c, names = []) {
  if (!c?.t0) return []; const and = AND.test(t), rest = t.replace(AND, '').replace(/ (?:dan|then)$/, '').trim(), bareRest = rest.replace(PRE, '').replace(/^(?:een|de|het|a|the)\s+/, ''), n = t.split(' ').length, out = [], q = c.t0;
  if (n > 9) return []; const only = (re) => rest.replace(PRE, '').replace(re, '').trim() === '';
  if (only(PER)) out.push([PER.test(q) ? q.replace(PER, rest.match(PER)[0]) : `${q} ${rest.match(PER)[0]}`, 'same']);
  if (only(STY) && (and || n < 3)) out.push([STY.test(q) ? q.replace(STY, rest.match(STY)[0]) : `${q} voor ${rest.match(STY)[0]}`, 'same']);
  if (only(GRP) && (and || n < 4)) out.push([GRP.test(q) ? q : `${q} voor groepen`, 'same']);
  if (and && c.subj) { const s = names.find((x) => ` ${q} `.includes(` ${x} `)); if (s) out.push([` ${q} `.replace(` ${s} `, ` ${bareRest} `).trim(), 'same']); }
  if (c.subj && PRO.test(t)) out.push([`${rest.replace(PRO, c.subj)}${c.by === 'furniture' ? ' bouwen in mijn huis' : ''}`, 'any']);
  return out;
}

// Vraag je hoe iets in de game werkt, wie iemand is of wat het verhaal is, dan weet de wiki het beter dan je account.
// Dan leest tick. eerst de wiki, met zijn eigen antwoord eronder (en als vangnet zonder internet).
const LORE = / (uitkwam|uitkwamen|verscheen|(?:nieuwste|newest) (?:quest|boss|skill)|verhaal|lore|storyline|geschiedenis|achtergrond|hoe oud|how old|sinds wanneer|since when|uitgekomen|uitgebracht|release date|came out|come out|wie is|wie was|wie zijn|who is|who was|who are|whos) /, WHAT = / (hoe werkt|hoe werken|(?:how|hoe) .*(?:works?|werkt)|wat is|wat zijn|wat was|wat waren|what is|what are|whats|wat doet|wat doen|what does|what do|leg .*uit|explain|uitleg over|waarvoor|waar dient|hoe gebruik|how to use|how do i use) /, ACCOUNT = new Set(['title', 'ach', 'method', 'item', 'monster', 'train', 'go', 'money', 'place', 'point', 'unlock', 'opens', 'skillFirst']);
const PLAIN = new Set('de|het|een|the|a|an|of|or|in|op|van|voor|met|is|zijn|wat|hoe|werkt|werken|work|works|does|do|doet|doen|explain|leg|uit|over|about|ik|i|je|my|mijn|to|what|how|are|precies'.split('|'));
// Gaat het antwoord langs je vraag heen? Dan staat er een onderwerp in je vraag ("yew trees", "slayer helm") dat het antwoord nergens noemt,
// of herkende hij alleen een stuk van een langere naam ("memories" is niet de quest Rune Memories).
const LOOSE = new Set(['title', 'ach', 'method', 'item', 'monster', 'train', 'point', 'spend', 'slot', 'gear', 'quest', 'whyNot', 'opens', 'potions']);
const CHAT = new Set('account|profiel|char|character|stats|levels|skills|skill|quests|quest|boss|bosses|bossen|pvm|gear|items|item|upgrade|upgrades|upgraden|setup|methode|method|methods|methodes|afk|gp|xp|exp|efficient|efficiente|route|goal|goals|doel|doelen|maxen|maxed|lvl|combat|melee|trainen|train|training|grinden|grind|levelen|leveln|farmen|farm|noob|beginner|cash|budget|main|iron|ironman|f2p|p2p|bis|slot|style|dps|damage|weapon|weapons|armour|armor|outfit|set|tier|requirements|reqs|req|info|help|tips|tip|unlock|unlocks|drop|table|guide|quick|walkthrough|steps|stap|start|next|then|after|before|during|while|movie|film|serie|netflix|chill|relaxed|slim|smart|worth|waard|ready|sterk|sterker|strong|stronger|zwakste|grootste|bottleneck|ge|grand|exchange|bank|rich|rijk|broke|blut|seeds|seed|ore|ores|run|runs|pots|pot|potions|ammo|materials|materialen'.split('|'));
const FIND = / (?:hoe krijg ik|hoe kom ik aan|hoe haal ik|waar vind ik|waar krijg ik|waar koop ik|waar haal ik|how do i get|how to get|where do i get|where can i (?:get|find|buy)|where to (?:get|find|buy)) /;
export function stray(u, a, X) {
  const t = u.t.split(' '), sure = u.thing.filter((x) => !x.guess), one = sure[0]; if (!X || !LOOSE.has(a.by)) return false;
  // "massive pouch" is niet het item Pouch: een woord dat er vlak voor staat hoort bij de naam
  if (sure.length) { const b = t[one.i - 1]; return sure.length === 1 && a.by === 'item' && one.t === 'item' && one.n === 1 && !!b && isTopic(b) && !CHAT.has(b) && !COMMON.has(b) && X.names.has(b) && !u.ents.some((x) => x.i === one.i - 1) && !norm(String(a.t)).includes(b); }
  const said = norm([typeof a.t === 'string' ? a.t : '', ...(Array.isArray(a.p) ? a.p : []), ...(a.rows || []).flatMap((x) => [x.t, x.s])].join(' ')).split(' ');
  const topic = t.filter((x) => isTopic(x) && !CHAT.has(x) && !COMMON.has(x) && ((/^(train|gear|slot|spend)$/.test(a.by) && FIND.test(` ${u.t} `)) || X.names.has(x) || X.names.has(x.replace(/s$/, '')) || X.names.has(`${x}s`))); if (!topic.length) return false;
  const named = new Set(u.ents.filter((x) => !x.guess).flatMap((x) => Array.from({ length: x.n }, (_, i) => t[x.i + i]))), lost = topic.filter((x) => !named.has(x) && !said.some((y) => sameWord(x, y) || (x.length > 4 && y.includes(x))));
  if (lost.length) return true; const g = u.thing[0]; if (g && norm(String(g.id)).split(' ').every((y) => y.length < 3 || t.some((x) => sameWord(x, y)))) return false; return !!g?.guess && u.thing.length === 1 && topic.length === 1 && !['title', 'ach'].includes(a.by) && norm(String(g.id)).split(' ').filter((x) => x.length > 2 && !/^(the|of|and)$/.test(x)).length > 1 && /^(wat|waar|hoe|what|where|how) /.test(u.t);
}
export function wikiFirst(u, a, X = null) {
  const by = a?.by, w = u.w, tt = ` ${u.t} `; if (!by || a.guide) return false;
  if (LORE.test(tt) && !['when', 'app', 'log', 'patch', 'record', 'rate', 'worn', 'myKills', 'next'].includes(by) && !/ (beste|best|my|mijn) /.test(tt)) return true;
  if (stray(u, a, X)) return 'stray';
  if (!ACCOUNT.has(by) || w.price || w.sell || w.make || w.best || w.money) return false; const names = u.ents.some((x) => ['ach', 'title'].includes(x.t));
  if ((by === 'title' && !w.title) || (by === 'ach' && !w.ach && names)) return (WHAT.test(tt) || !(w.get || w.can || w.long || w.xp || / (haal|halen|gehaald|krijg|complete|finish|vertel|voltooi\w*) /.test(tt))) && u.t.split(' ').length > (by === 'title' ? 1 : 2);
  if (by === 'monster') return !w.drops && (w.weak || w.stat || / (level|lp|zwakte|weakness|waar|where|attack style|style) /.test(tt) || WHAT.test(tt));
  if (by === 'item' && w.long && / (duurt|lang|long|last|lasts) /.test(tt)) return true;
  if (WHAT.test(tt) && (by === 'method' || by === 'unlock' || (by === 'item' && (w.gear || (w.drops && !/ (drop|drops|dropt|loot|rate|kans) /.test(tt))) && !w.where && !/ (kom ik|krijg ik|get) /.test(tt)))) return true;
  if (!WHAT.test(tt) || w.train || w.gear || w.where || w.get || w.drops) return false;
  if (by === 'train' || by === 'opens') { const used = new Set(u.ents.filter((x) => x.t === 'skill').flatMap((x) => Array.from({ length: x.n }, (_, i) => x.i + i))); return u.t.split(' ').some((x, i) => !used.has(i) && !PLAIN.has(x) && !/^(level|xp|skill|\d+)$/.test(x)); }
  return true;
}
