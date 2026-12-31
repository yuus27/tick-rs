// Het brein voor OSRS: antwoorden die in Old School anders zijn dan in RS3, en welke RS3-antwoorden hier niet gelden.
// Getallen en eisen gecontroleerd op de Old School RuneScape Wiki, 31 december 2026; de tekst is van tick.
import { norm, plain } from './know.js';
import { bagOld, kitFor, slotsOf, KIT_SLOTS, KIT_LABEL, missWear } from '../oldprep.js';
import { combatPlan } from '../combatach.js';
import { styleLevel } from '../bossprep.js';

// Deze antwoorden gaan over iets dat alleen in RS3 bestaat
export const RS3_ONLY = 'abil bar abilTwo abilBest abilHave barBoss hands abilNext abilAt abilMiss abilKind guard spec house furniture nexus houseNext houseGet rooms houseFor houseAt houseAltar source houseWhere houseCost cauldron capeStand part disOf inventionStart junk hotspot material collections collection digs kili kiliDiff ink cape pets nearBoss titles task tasks word lodes area areas slayer unlock runescore tier dig achNear worn cheap slot style familiar perks toolPerks auras tierSoon way kit potions food ach title art spotArch achNow gear styles find go tax spend'.split(' ');
const OLD_PAGES = new Set(['wealth', 'goals', 'pvm', 'clues', 'sessions', 'wrapped', 'market', 'progress', 'tools', 'patch', 'combat', 'diaries']);
const GONE = [[/ lodestones? /, 'Lodestones'], [/ (title|titles) /, 'Titles'], [/ (familiars?|summoning) /, 'Familiars'], [/ (perks?|gizmos?|invention) /, 'Invention en perks'], [/ (archaeology|archeology|artefacts?) /, 'Archaeology'], [/ (necromancy|necro|necroplasm) /, 'Necromancy'], [/ (comp cape|completionist) /, 'De comp cape'], [/ (action bars?|abilities|revolution|adrenaline) /, 'Action bars en abilities'], [/ (divination|dungeoneering) /, 'Divination en Dungeoneering'], [/ (auras?|vis wax|treasure hunter) /, 'Auras, vis wax en Treasure Hunter']];
const ICON = [[/ (bank|banken) /, 'bank', 'bank'], [/ (altar|altaar) /, 'altar', 'altar'], [/ (furnace|oven) /, 'furnace', 'furnace'], [/ (anvil|aambeeld) /, 'anvil', 'anvil'], [/ (mine|mijn) /, 'mining_site', 'mine'], [/ (fishing spots?|visplek) /, 'fishing_spot', 'fishing spot'], [/ general store /, 'general_store', 'general store']];
export const oldPage = (to) => OLD_PAGES.has(to);

const FOOD = [['Marlin', 24], ['Anglerfish', 22], ['Manta ray', 22], ['Dark crab', 22], ['Tuna potato', 22], ['Sea turtle', 21], ['Shark', 20], ['Cooked karambwan', 18], ['Monkfish', 16], ['Swordfish', 14], ['Lobster', 12], ['Tuna', 10], ['Salmon', 9], ['Trout', 7]];
// [naam, plek, combat, Slayer, quest, punten per taak]
const MASTERS = [['Turael', 'Burthorpe', 1, 1, null, 0], ['Mazchna', 'Canifis', 20, 1, 'Priest in Peril', 6], ['Vannaka', 'Edgeville Dungeon', 40, 1, null, 8], ['Chaeldar', 'Zanaris', 70, 1, 'Lost City', 10], ['Nieve', 'Tree Gnome Stronghold', 85, 1, null, 12], ['Duradel', 'Shilo Village', 100, 50, 'Shilo Village', 15]];
const KONAR = ['Konar', 'Mount Karuulm', 75, 1, null, 18];
// Wat een quest vrijspeelt: [herkenning, naam, quest, levels, uitleg]
const UNLOCK = [
  [/ fairy ?rings? /, 'Fairy rings', 'Fairytale II - Cure a Queen', {}, 'Ermee beginnen is al genoeg. Neem een dramen of lunar staff mee.'], [/ (ancient magicks?|ancients|ancient spellbook|ice barrage|ice burst) /, 'Ancient Magicks', 'Desert Treasure I', {}, ''],
  [/ (lunar spells?|lunar spellbook|lunars) /, 'Lunar spells', 'Lunar Diplomacy', {}, 'Met Dream Mentor komen er meer spells bij.'], [/ piety /, 'Piety', "King's Ransom", { Prayer: 70, Defence: 70 }, 'Doe daarna de Knight Waves in Camelot.'],
  [/ (barrows gloves|bgloves) /, 'Barrows gloves', 'Recipe for Disaster/Defeating the Culinaromancer', {}, 'Je moet heel Recipe for Disaster af hebben. Je koopt ze daarna voor 130.000 coins in Lumbridge Castle.'], [/ (avas|ava s) (accumulator|assembler|attractor) | accumulator /, "Ava's accumulator", 'Animal Magnetism', { Ranged: 50 }, 'Onder Ranged 50 krijg je de attractor.'],
  [/ (prif|priff|prifddinas) /, 'Prifddinas', 'Song of the Elves', {}, 'Daarna kom je er het snelst met een teleport crystal.'], [/ spirit trees? /, 'Spirit trees', 'Tree Gnome Village', {}, "Voor de tree in de Gnome Stronghold heb je ook The Grand Tree nodig."],
];
const HERBS = [['Falador', "Ten zuiden van Falador, met Explorer's ring 2"], ['Port Phasmatys', 'Ten westen, met je Ectophial'], ['Catherby', 'Ten noorden, met Catherby Teleport'], ['Ardougne', 'Ten noorden, met Ardougne cloak 2'], ['Hosidius', "In het zuidwesten, met Xeric's talisman"], ['Farming Guild', 'Vraagt Farming 65'], ['Ortus Farm', 'Bij Civitas illa Fortis'], ['Troll Stronghold', "Wordt nooit ziek, na My Arm's Big Adventure"], ['Weiss', 'Wordt nooit ziek, na Making Friends with My Arm']];
const STY = [['Melee', / (melee|attack|strength|str|att) /], ['Ranged', / (ranged|range|rng|boog|bow) /], ['Magic', / (magic|mage|magie) /]];
const TAKE = / (neem ik mee|meenemen|mee ?nemen|neem je mee|mee naar|nemen naar|take to|bring|inventory|loadout|uitrusting|inpakken|heb ik nodig bij|moet ik mee|gear|setup|dragen|wear|aantrekken|draag ik) /;

export function oldAnswers({ base, K, d, me, lv, price, gp, num, few, qRow, bRow, iRow }) {
  const tagOf = (n) => (me.owned?.has(n) || me.hold?.get(norm(n)) ? 'heb je' : price(n) != null ? gp(price(n)) : 'niet te koop'), levels = K.me.lv;
  const done = (q) => me.status(q) === 'done', status = () => new Map([...K.bosses.values()].map((b) => [b.key, { group: b.group, kills: b.kills }]));
  const kitOf = (b, S) => kitFor({ slots: slotsOf(b?.prep, S), reqs: d.reqs || {}, levels, owned: me.owned, price, cash: me.cash, iron: !!me.iron });
  const caLink = { to: ['combat'], label: 'Combat Achievements' };
  const A = {
    kit(k, S0) {
      const b = K.bosses.get(k), S = S0 || b.style || K.style; if (b.b.skill) return null; const kit = kitOf(b, S), rows = [];
      if (kit) for (const s of KIT_SLOTS) if (kit[s]?.it) rows.push(iRow({ n: kit[s].it.n }, KIT_LABEL[s], tagOf(kit[s].it.n)));
      for (const x of bagOld({ b: b.b, rec: b.rec, prep: b.prep, levels, style: S })) rows.push(iRow({ n: x.n }, `${x.q}×, ${x.why.charAt(0).toLowerCase()}${x.why.slice(1)}`, tagOf(x.n)));
      return { t: `Dit neem je mee naar ${b.n}`, p: [kit ? `Gear voor ${S} die jij kunt dragen, van de lijst op de wiki. Beter gear staat bij Boss prep.` : `Een vaste gear-lijst voor ${S} heeft de wiki niet.`], rows, all: true, net: [`b:${k}`], next: [`Hoe versla ik ${b.n}?`, `Kan ik ${b.n} aan?`, `Wat dropt ${b.n}?`], subj: b.n, link: { to: ['bosses', k], label: 'Boss prep' } };
    },
    gear(S = K.style) {
      const n = K.bosses.get(K.next), b = [n, ...['graardor', 'scurrius', 'kbd'].map((k) => K.bosses.get(k))].find((x) => x && slotsOf(x.prep, S)), kit = b && kitOf(b, S); if (!kit) return null;
      const up = KIT_SLOTS.map((s) => kit[s]?.it && { s, it: kit[s].it, best: kit[s].best }).filter(Boolean);
      return { t: `Deze ${S}-gear kun je nu dragen`, p: [`Uit de lijst van de wiki voor ${b.n}. Wat het je aan DPS oplevert, zie je bij Gear.`], rows: up.map((x) => iRow({ n: x.it.n }, `${KIT_LABEL[x.s]}${x.best.n !== x.it.n ? `. Het beste is ${x.best.n}${missWear(x.best.req, levels).length ? `, daar mis je ${missWear(x.best.req, levels).join(', ')} voor` : ''}` : ', dit is het beste'}`, tagOf(x.it.n))), all: true, next: [`Hoe train ik ${S === 'Melee' ? 'Strength' : S}?`, 'Wat is mijn volgende boss?'], link: { to: ['gear'], label: 'Gear' } };
    },
    gone(n) { return { t: `${n} ${/ en /.test(n) || /s$/.test(n) ? 'bestaan' : 'bestaat'} niet in Old School`, p: ['Dat is iets van RS3. Bovenin wissel je van game.'], next: ['Wat moet ik nu doen?', 'Wat kun je?'] }; },
    // Een plek of een bank, altar of mine in de buurt daarvan. Een plek kent tick. van de teleports
    place(t, icon) {
      const w = norm(t.replace(/^.* (?:naar|to|in|bij|near|van) /, ' ')).split(' ').filter((x) => x.length > 3), at = (d.teles || []).filter((x) => x.x != null && !(x.mapId > 0) && w.some((y) => norm(x.name).split(' ').includes(y))).sort((a, b) => /teleport$/i.test(b.name) - /teleport$/i.test(a.name) || a.name.length - b.name.length)[0]; if (!at) return null;
      const far = (x) => Math.max(Math.abs(x[1] - at.x), Math.abs(x[2] - at.y)), hit = icon && (d.points || []).filter((x) => x[0] === icon[1] && !(x[4] > 0)).sort((a, b) => far(a) - far(b))[0]; if (icon && (!hit || far(hit) > 200)) return null;
      const m = hit ? { x: hit[1], y: hit[2], plane: hit[3] || 0, mapId: -1, label: icon[2] } : { x: at.x, y: at.y, plane: at.plane || 0, mapId: -1, label: at.name }; return { t: hit ? `De ${icon[2]} is ${far(hit)} tegels van ${at.name}` : `Neem ${at.name}`, p: ['Op de kaart zie je de plek.'], link: { map: m, label: 'Kaart' }, next: ['Wat moet ik nu doen?'] };
    },
    // Wat koop je van je geld: per slot de beste die je kunt dragen en betalen, voor de boss waar je nu aan toe bent
    spend(v, S = K.style) {
      const b = [K.bosses.get(K.next), ...['graardor', 'scurrius', 'kbd'].map((k) => K.bosses.get(k))].find((x) => x && slotsOf(x.prep, S)), kit = b && kitOf(b, S); if (!kit) return null;
      const l = KIT_SLOTS.map((s) => { const x = kit[s]; if (!x) return null; const mine = x.list.find((y) => y.own && y.can), it = x.list.find((y) => y.can && !y.own && y.price != null && y.price <= v && y.price > v / 500); return it && (!mine || it.rank < mine.rank) ? { s, it, w: (['weapon', 'body', 'legs'].includes(s) ? 0 : 3) + it.rank } : null; }).filter(Boolean).sort((a, c) => a.w - c.w).slice(0, 6);
      return l.length ? { t: `Met ${gp(v)} zou ik ${l[0].it.n} kopen`, p: [`Voor ${S}, uit de lijst van de wiki voor ${b.n}. Bij Gear zie je hoeveel DPS het scheelt.`], rows: l.map((x) => iRow({ n: x.it.n }, KIT_LABEL[x.s], gp(x.it.price))), next: [`Beste ${S} gear`, 'Hoe verdien ik geld?'], link: { to: ['gear'], label: 'Gear' } } : { t: `Met ${gp(v)} kun je beter nog sparen`, p: [`Ik vind geen betere ${S}-gear die je daarvoor koopt en al kunt dragen.`], next: [`Beste ${S} gear`, 'Hoe verdien ik geld?'], link: { to: ['gear'], label: 'Gear' } };
    },
    food() {
      const l = FOOD.filter(([n]) => price(n) != null || me.hold?.get(norm(n))), per = [...l].filter(([n]) => price(n) > 0).sort((a, b) => b[1] / price(b[0]) - a[1] / price(a[0]))[0]; if (!l.length) return null;
      return { t: `${l[0][0]} healt het meeste`, p: [per && per[0] !== l[0][0] ? `De meeste healing voor je geld geeft nu ${per[0]}.` : '', 'Een Cooked karambwan kun je direct na ander eten nemen.'], rows: l.slice(0, 9).map(([n, h]) => iRow({ n }, `Healt ${h} hitpoints`, tagOf(n))), next: ['Welke potions gebruik ik?', 'Wat is mijn volgende boss?'] };
    },
    potions(k) { const b = K.bosses.get(k || K.next); if (!b || b.b.skill) return null; const S = b.style || K.style, l = bagOld({ b: b.b, rec: b.rec, prep: b.prep, levels, style: S }).filter((x) => /\(4\)/.test(x.n)); return { t: k ? `Deze potions neem je mee naar ${b.n}` : `Deze potions gebruik je met ${S}`, p: [], rows: l.map((x) => iRow({ n: x.n }, x.why, tagOf(x.n))), next: [`Wat neem ik mee naar ${b.n}?`, 'Beste food'] }; },
    slayer() {
      const cb = me.combat || 0, ok = (m) => cb >= m[2] && lv('Slayer') >= m[3] && (!m[4] || done(m[4])), b = MASTERS.filter(ok).at(-1) || MASTERS[0], nx = MASTERS.find((m) => m[2] > b[2] && !ok(m)), miss = (m) => [cb < m[2] ? `combat ${m[2]}` : '', lv('Slayer') < m[3] ? `Slayer ${m[3]}` : '', m[4] && !done(m[4]) ? m[4] : ''].filter(Boolean).join(', ');
      return { t: `Ga naar ${b[0]} voor je Slayer tasks`, p: [b[5] ? `Dat is de hoogste master die je kunt gebruiken, met ${b[5]} punten per task.` : 'Bij Turael krijg je geen punten, maar wel makkelijke tasks.', cb >= KONAR[2] ? 'Konar geeft er 18, maar daar moet je elke task op een vaste plek doen.' : '', nx ? `Voor ${nx[0]} mis je nog ${miss(nx)}.` : ''], rows: [...MASTERS, KONAR].sort((a, c) => a[2] - c[2]).map((m) => ({ key: 's:Slayer', t: m[0], s: ok(m) ? m[1] : `${m[1]}. Je mist ${miss(m)}`, tag: m[5] ? `${m[5]} punten` : 'geen punten' })), net: ['s:Slayer'], all: true, next: ['Hoe train ik Slayer?', 'Welke bosses kan ik aan?'] };
    },
    unlock([, n, q, need, note]) { const m = Object.entries(need).filter(([s, l]) => lv(s) < l), ok = done(q), known = K.Q.has(q); return { t: ok && !m.length ? `${n} heb je al vrij` : `${n} krijg je met ${plain(q)}`, p: [ok ? '' : `Die quest heb je nog niet af.`, m.length ? `Je mist nog ${m.map(([s, l]) => `${s} ${l}`).join(' en ')}.` : '', note], rows: known && !ok ? [qRow(q)] : [], net: known ? [`q:${q}`] : [], next: known && !ok ? [`Hoe kom ik bij ${plain(q)}?`] : ['Welke quests kan ik nu doen?'] }; },
    herbs() { return { t: 'Een herb run gaat langs negen patches', p: ['Herbs groeien in 80 minuten. Oogst, doe compost in de grond en plant opnieuw.', 'Ultracompost geeft je de meeste herbs per patch.'], rows: HERBS.map(([t, s]) => ({ key: 's:Farming', t, s })), all: true, next: ['Hoe train ik Farming?', 'Hoe train ik Herblore?'], link: { to: ['skills', 'Farming'], label: 'Farming guide' } }; },
    // Combat Achievements: zelfde lijst als de pagina
    ca(k) {
      if (!d.combat?.length) return null; const p = combatPlan({ tasks: d.combat, have: me.caDone || new Set(), status: status() }), row = (t) => ({ key: t.boss ? `b:${t.boss.key}` : '', t: t.n, s: t.t, tag: t.done ? 'gehaald' : t.left > 0 ? `nog ${t.left}` : t.d });
      if (k) { const b = K.bosses.get(k), g = p.bosses.find((x) => x.key === k); if (!g) return null; return { t: `${b.n}: ${g.done} van de ${g.list.length} taken gehaald`, p: [], rows: g.list.map(row), all: true, net: [`b:${k}`], link: caLink, next: [`Hoe versla ik ${b.n}?`, 'Welke Combat Achievements kan ik nu halen?'], subj: b.n }; }
      return { t: p.next ? `Nog ${p.next.need - p.points} punten tot de ${p.next.d}-beloning` : 'Je hebt alle Combat Achievements', p: [`Je hebt ${p.points} punten uit ${num(p.done, 'taak', 'taken')}.`, p.now.length ? 'Deze passen nu het best bij jou.' : ''], rows: p.now.slice(0, 10).map(row), link: caLink, next: ['Welke bosses kan ik aan?', 'Wat is mijn volgende boss?'] };
    },
    diaries() { const l = Object.entries(me.diaries || {}).map(([r, t]) => { const o = ['Easy', 'Medium', 'Hard', 'Elite'].find((x) => t[x] && !t[x].complete); return o ? { r, o, left: (t[o].tasks || []).filter((x) => !x).length } : null; }).filter(Boolean).sort((a, b) => a.left - b.left), link = { to: ['diaries'], label: 'Diaries' }; return l.length ? { t: `Je bent het dichtst bij ${l[0].r}, ${l[0].o}`, p: [`Daar mis je nog ${num(l[0].left, 'taak', 'taken')}. Bij Diaries zie je welke levels en quests je ervoor nodig hebt.`], rows: l.map((x) => ({ key: '', t: `${x.r}, ${x.o}`, s: `Nog ${num(x.left, 'taak', 'taken')}`, tag: '' })), all: true, link, next: ['Welke quests kan ik nu doen?'] } : { t: 'Dat zie je bij Diaries', p: ['Daar staat per regio wat je nu kunt doen en wat je nog mist.'], link, next: ['Welke quests kan ik nu doen?'] }; },
    tax(v) { const t = v ? Math.min(5e6, Math.floor(v * .02)) : 0; return { t: v ? `Bij ${gp(v)} betaal je ${gp(t)} belasting` : 'De GE houdt 2% in als je verkoopt', p: [v ? `Je houdt ${gp(v - t)} over.` : 'Het maximum is 5M per item.'], next: ['Hoe verdien ik geld?'] }; },
    style() { const l = ['Melee', 'Ranged', 'Magic'].map((s) => [s, styleLevel(levels, s)]).sort((a, b) => b[1] - a[1]); return { t: `${l[0][0]} is jouw beste style`, p: ['Tegen een boss telt ook waar hij zwak voor is. Dat zie je bij Boss prep.'], rows: l.map(([s, n]) => ({ key: `s:${s === 'Melee' ? 'Attack' : s}`, t: `${s} ${n}`, s: s === K.style ? 'Je sterkste' : '', tag: '' })), next: [`Beste ${l[0][0]} gear`, 'Welke bosses kan ik aan?'] }; },
  };
  void base; void bRow; void few;
  function route(u) {
    const w = u.w, tt = ` ${u.t} `, real = u.thing.filter((x) => !x.guess), boss = real.find((x) => x.t === 'boss'), S = STY.find((x) => x[1].test(tt))?.[0];
    if (/ (combat achievements?|combat tasks?|ca s|cas|combat diary|ghommals? hilt) /.test(tt) || (boss && / (achievements?|taken|tasks?) /.test(tt) && !/ slayer /.test(tt))) return A.ca(boss?.id) || undefined;
    const none = !real.some((x) => x.n > 1) && GONE.find((x) => x[0].test(tt)); if (none) return A.gone(none[1]);
    if (/ (combat level|combat lvl|cb level) /.test(tt) && !/ (hoe|how|snel|train\w*) /.test(tt)) return base.combat();
    if ((w.where || / (hoe kom ik|naar|get to) /.test(tt)) && !boss && !w.quest && !real.some((x) => x.t === 'quest' || (x.t === 'item' && !ICON.some((y) => y[0].test(tt))))) { const x = A.place(u.t, ICON.find((y) => y[0].test(tt))); if (x) return x; }
    if (/ (ge tax|tax|belasting) /.test(tt)) return A.tax(u.amount);
    if (/ (diary|diaries|achievement diary) /.test(tt)) return A.diaries();
    if (/ (herb|kruiden) ?(run|runs|ronde|rondje|patch|patches) /.test(tt)) return A.herbs();
    const q = real.some((x) => x.t === 'quest'), ul = !q && !w.price && !w.sell && UNLOCK.find((x) => x[0].test(tt)); if (ul && !/ (wat is|what is|hoe werkt|how do) /.test(tt)) return A.unlock(ul);
    if (/ slayer /.test(tt) && / (masters?|task|taak|tasks|taken) /.test(tt) && !boss && !/ (block\w*|blok\w*|skip\w*|overslaan) /.test(tt)) return A.slayer();
    if (boss && real.length === 1 && TAKE.test(tt) && !/ (kom ik|route) /.test(tt)) return A.kit(boss.id, S) || undefined;
    if (/ (potions?|pots?) /.test(tt) && !w.make && !w.price && !w.drops && !real.some((x) => x.t === 'item') && (boss || w.best || w.list || w.use)) return A.potions(boss?.id) || undefined;
    if (/ (food|eten|voedsel) /.test(tt) && !real.length && !w.make && !u.skill && (w.best || w.list || w.use || u.t.split(' ').length < 4 || / (heal|healt|meeste|most) /.test(tt))) return A.food() || undefined;
    if (/ (style|styles|combat style) /.test(tt) && !real.length) return A.style();
    if (w.gear && !real.length && !w.quest && !w.price) return A.gear(S) || undefined;
    return undefined;
  }
  return { A, route };
}
