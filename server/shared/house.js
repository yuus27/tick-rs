// House planner (RS3): wat je op jouw levels bouwt in je player-owned house, wat het kost en waar het staat.
// Levels, materialen en teleports van de RuneScape Wiki, december 2026 (na de huis-update van 13 juli 2026).
// De wiki geeft geen maten van meubels: de vakken op de plattegrond zijn een schatting met speling.
export const PLOT = 48, ROOM_COST = 1000, MAX_LEVEL = 120;
export const GOALS = ['alles', 'pvm', 'skill', 'clue'];
// [naam, x, y] linksboven, elk 8 bij 8, tellend vanaf 1
export const ROOMS = [['aquarium', 13, 9], ['prep', 21, 9], ['store', 29, 9], ['capes', 13, 17], ['refill', 29, 17]];
export const DOORS = [[20, 20, 'v'], [28, 20, 'v'], [24, 16, 'h'], [16, 16, 'h'], [32, 16, 'h'], [20, 12, 'v'], [28, 12, 'v']];
export const PORTAL = [24, 25, 2, 2];

// t = versies van laag naar hoog: n naam, l Construction, m materialen, add = bouwt voort op de vorige versie
// k = soort (kleur op de kaart), g = doelen, at = [x, y, breedte, hoogte] per stuk, req = andere eis
export const FURNITURE = [
  { id: 'nexus', k: 'tp', g: 'alles', at: [[21, 22, 3, 3]], t: [
    { n: 'Portal nexus', l: 74, slots: 5, m: { 'Marble block': 4 } }, { n: 'Greater portal nexus', l: 84, slots: 10, m: { 'Marble block': 8, 'Gold leaf': 2 } },
    { n: 'Master portal nexus', l: 94, slots: 15, m: { 'Magic stone': 2, 'Gold leaf': 2 } }, { n: 'Grandmaster portal nexus', l: 104, slots: 43, m: { 'Magic stone': 5, 'Gold leaf': 5, 'Marble block': 5 } }] },
  { id: 'box', k: 'tp', g: 'alles', at: [[27, 22, 2, 1]], t: [
    { n: 'Basic jewellery box', l: 81, m: { 'Mahogany plank': 3, 'Gold leaf': 1, 'Ring of duelling (8)': 3, 'Games necklace (8)': 3, 'Ring of respawn (new)': 3 } },
    { n: 'Fancy jewellery box', l: 86, add: true, m: { 'Mahogany plank': 2, 'Gold leaf': 2, 'Combat bracelet (4)': 5, 'Enlightened amulet (new)': 5, 'Skills necklace (4)': 5 } },
    { n: 'Ornate jewellery box', l: 91, add: true, m: { 'Mahogany plank': 2, 'Gold leaf': 2, 'Amulet of glory (4)': 7, 'Ring of slaying (8)': 7, 'Ring of Wealth (4)': 7 } }] },
  { id: 'fairy', k: 'tp', g: 'alles', at: [[26, 25, 3, 3]], file: 'Fairy ring (furniture, scenery).png', t: [{ n: 'Fairy ring', l: 85, m: { 'Bittercap mushroom': 10, 'Fairy enchantment': 1 } }] },
  { id: 'tree', k: 'tp', g: 'skill clue', at: [[21, 26, 3, 3]], req: ['Farming', 83], file: 'Spirit tree (furniture, scenery).png', t: [{ n: 'Spirit tree', l: 75, m: { 'Spirit sapling': 1 } }] },
  { id: 'seren', k: 'tp', g: 'skill clue', at: [[26, 29, 2, 2]], quest: "Plague's End", t: [{ n: 'Seren teleport stone', l: 85, m: { 'Corrupted ore': 1000, 'Cleansing crystal': 10, 'Attuned crystal teleport seed': 1 } }] },
  { id: 'stand', k: 'tp', g: 'alles', at: [[13, 17, 2, 2], [13, 19, 2, 2], [13, 21, 2, 2], [13, 23, 2, 2], [16, 23, 2, 2]], t: [{ n: 'Mahogany gilded cape stand', l: 85, m: { 'Mahogany plank': 2, 'Gold leaf': 1 } }] },
  { id: 'altar', k: 'pv', g: 'alles', at: [[29, 17, 3, 2]], plan: true, file: 'Altar of war (furniture, scenery).png', t: [{ n: 'Altar of war', l: 75, m: { 'Stone of binding': 3, 'Magic stone': 2, 'Gold leaf': 2 } }] },
  { id: 'cauldron', k: 'pv', g: 'alles', at: [[35, 17, 2, 2], [35, 19, 2, 2], [35, 21, 2, 2], [35, 23, 2, 2], [33, 23, 2, 2]], t: [
    { n: 'Basic potion cauldron', l: 80, min: 12, m: { 'Bane bar': 5, 'Blood rune': 25, 'Eye of newt': 1 } }, { n: 'Bubbling potion cauldron', l: 95, min: 30, m: { 'Bane bar': 10, 'Gold leaf': 4, 'Blood rune': 50, 'Eye of newt': 1 } },
    { n: 'Arcane potion cauldron', l: 110, min: 60, m: { 'Bane bar': 15, 'Magic stone': 3, 'Soul rune': 25, 'Eye of newt': 1 } }] },
  { id: 'zaros', k: 'pv', g: 'pvm', at: [[23, 9, 4, 2]], plan: true, file: 'Zaros altar (furniture, scenery).png', t: [{ n: 'Zaros altar', l: 105, m: { 'Marble block': 2, 'Gold leaf': 2, 'Magic stone': 3, 'Stone of binding': 3, 'Zarosian insignia': 4, 'Imperial steel': 8 } }] },
  { id: 'dummy', k: 'pv', g: 'pvm', at: [[21, 15, 2, 2]], t: [{ n: 'Combat dummy', l: 30, m: { Plank: 3 } }] },
  { id: 'repair', k: 'pv', g: 'pvm', at: [[27, 9, 2, 2]], t: [{ n: 'Armour repair stand', l: 55, m: { 'Oak plank': 8, 'Limestone brick': 1 } }] },
  { id: 'scope', k: 'sk', g: 'skill', at: [[23, 30, 2, 2]], t: [
    { n: 'Wooden telescope', l: 44, min: 24, m: { 'Oak plank': 2, 'Molten glass': 1 } }, { n: 'Teak telescope', l: 64, min: 9, m: { 'Teak plank': 2, 'Molten glass': 1 } }, { n: 'Mahogany telescope', l: 84, min: 2, m: { 'Mahogany plank': 2, 'Molten glass': 1 } }] },
  { id: 'chest', k: 'op', g: 'clue', at: [[31, 9, 3, 2]], t: [
    { n: 'Oak treasure chest', l: 48, m: { 'Oak plank': 2 } }, { n: 'Teak treasure chest', l: 66, m: { 'Teak plank': 2 } }, { n: 'Mahogany treasure chest', l: 84, m: { 'Mahogany plank': 2 } }, { n: 'Eternal treasure chest', l: 101, m: { 'Eternal plank': 2 } }] },
  { id: 'case', k: 'op', g: 'clue', at: [[35, 9, 2, 1]], t: [{ n: 'Oak armour case', l: 46, m: { 'Oak plank': 3 } }, { n: 'Teak armour case', l: 64, m: { 'Teak plank': 3 } }, { n: 'Mahogany armour case', l: 82, m: { 'Mahogany plank': 3 } }] },
  { id: 'wardrobe', k: 'op', g: 'clue', at: [[35, 11, 2, 1]], t: [
    { n: 'Oak magic wardrobe', l: 42, m: { 'Oak plank': 4 } }, { n: 'Teak magic wardrobe', l: 60, m: { 'Teak plank': 4 } }, { n: 'Mahogany magic wardrobe', l: 78, m: { 'Mahogany plank': 4 } }, { n: 'Marble magic wardrobe', l: 96, m: { 'Marble block': 1 } }] },
  { id: 'dress', k: 'op', g: 'clue', at: [[35, 13, 2, 1]], t: [{ n: 'Oak fancy dress box', l: 44, m: { 'Oak plank': 2 } }, { n: 'Teak fancy dress box', l: 62, m: { 'Teak plank': 2 } }, { n: 'Mahogany fancy dress box', l: 80, m: { 'Mahogany plank': 2 } }] },
  { id: 'book', k: 'op', g: 'clue', at: [[35, 15, 2, 1]], t: [{ n: 'Oak bookcase', l: 29, m: { 'Oak plank': 3 } }] },
  { id: 'capes', k: 'op', g: 'clue', at: [[18, 17, 2, 1]], t: [{ n: 'Oak cape store', l: 54, m: { 'Oak plank': 4 } }, { n: 'Marble cape store', l: 90, m: { 'Marble block': 1 } }] },
  { id: 'bath', k: 'sk', g: 'skill', at: [[13, 9, 3, 3]], file: 'Bathysphere (surface, scenery).png', t: [{ n: 'Bathysphere', l: 63, m: { Fishbowl: 1, 'Bronze bar': 5, Porthole: 5, 'Telescope lenses': 5 } }] },
  { id: 'suit', k: 'sk', g: 'skill clue', at: [[17, 9, 2, 1]], t: [{ n: 'Salvage hunter diving suit', l: 80, m: { 'Bronze bar': 5, Fishbowl: 1, 'Telescope lenses': 1 } }] },
  { id: 'prawn', k: 'sk', g: 'skill', at: [[13, 14, 2, 2]], t: [{ n: 'Boutique prawnbroker', l: 81, m: { 'Mahogany plank': 8, Porthole: 1 } }] },
];
export const fileOf = (f, n) => f.file || `${n} (scenery).png`;

// Portal nexus: r = runes per keer (× 1.000), l = Magic, q = quest, x = losse unlock. Volgorde = wat het meeste oplevert.
const R = (n, g, l, r, q = null, x = null) => ({ n, g, l, r, q, x });
export const PORTALS = [
  R('God Wars Dungeon', 'pvm', 61, { Fire: 2, Law: 2 }, 'The Mighty Fall'), R('The Heart of Gielinor', 'pvm', 1, { Fire: 2, Law: 2 }), R('Mazcab', 'pvm', 70, { Law: 1, Cosmic: 3, Soul: 1 }, null, 'codex'),
  R('Dareeyak', 'pvm', 78, { Air: 2, Fire: 3, Law: 2 }, 'Desert Treasure'), R('Annakarl', 'pvm', 90, { Law: 2, Blood: 2 }, 'Desert Treasure'),
  R('Trollheim Farm', 'skill', 92, { Water: 10, Law: 3, Astral: 3 }, "My Arm's Big Adventure", 'livid'), R('North Ardougne', 'skill', 76, { Water: 5, Law: 1, Astral: 2 }, 'Lunar Diplomacy', 'livid'), R('South Falador', 'skill', 72, { Air: 2, Law: 1, Astral: 2 }, 'Lunar Diplomacy', 'livid'),
  R('Ourania', 'skill', 71, { Earth: 6, Law: 1, Astral: 2 }, 'Lunar Diplomacy', 'yaga'), R('Marigold Farm', 'skill', 28, { Air: 3, Water: 1, Law: 1 }, 'Wiz Kid'), R('Northern Lost Grove', 'skill', 85, { Nature: 4, Law: 3, Time: 1 }), R('Khazard', 'skill clue', 78, { Water: 4, Law: 2, Astral: 2 }, 'Lunar Diplomacy'),
  R('Watchtower', 'clue', 58, { Earth: 2, Law: 2 }, 'Watchtower'), R('Barbarian', 'clue', 75, { Fire: 3, Law: 2, Astral: 2 }, 'Lunar Diplomacy'), R('Waterbirth', 'clue', 72, { Water: 1, Law: 1, Astral: 2 }, 'Lunar Diplomacy'), R('Ape Atoll', 'clue', 64, { Water: 2, Fire: 2, Law: 2 }, 'Recipe for Disaster: Freeing King Awowogei'),
  R('South Feldip Hills', 'clue', 10, { Air: 1, Water: 1, Law: 1 }), R('Western Kharazi Jungle', 'clue', 81, { Law: 2, Astral: 3, Time: 1 }, "Legends' Quest"), R('Mountain Camp', 'clue', 83, { Law: 3, Astral: 3, Time: 1 }, 'Lunar Diplomacy'), R('Ice Plateau', 'clue', 89, { Water: 8, Law: 3, Astral: 3 }, 'Lunar Diplomacy'),
];
// Hier kom je al met een lodestone, of met een jewellery box (box = welke versie, 0 is Basic)
export const FREE = [
  { n: 'Varrock', lode: 'lode_varrock', r: { Air: 3, Fire: 1, Law: 1 } }, { n: 'Falador', lode: 'lode_falador', r: { Air: 3, Water: 1, Law: 1 } }, { n: 'Lumbridge', lode: 'lode_lumbridge', r: { Air: 3, Earth: 1, Law: 1 } }, { n: "Seers' Village", lode: 'lode_seers_village', r: { Air: 5, Law: 1 } },
  { n: 'Taverley', lode: 'lode_taverley', r: { Air: 3, Fire: 1, Law: 1 } }, { n: 'Ardougne', lode: 'lode_ardougne', r: { Water: 2, Law: 2 } }, { n: 'Catherby', lode: 'lode_catherby', r: { Water: 10, Law: 3, Astral: 3 } }, { n: 'Lunar Isle', lode: 'lode_lunar_isle', r: { Earth: 2, Law: 1, Astral: 2 } },
  { n: 'Canifis', lode: 'lode_canifis', r: { Law: 2, Blood: 1 } }, { n: 'Edgeville', lode: 'lode_edgeville', r: { Air: 1, Fire: 1, Law: 2 } }, { n: 'Wendlewick', lode: 'lode_wendlewick', r: { Air: 3, Water: 1, Law: 1 } },
  { n: 'Fishing Guild', box: 1, r: { Water: 8, Law: 3, Astral: 3 } }, { n: 'Grand Exchange', box: 2, r: { Air: 3, Fire: 1, Law: 1 } },
];

// h = Herblore om hem zelf te maken, buy = te koop op de GE, min = minuten per dose
export const POTIONS = {
  eo: { n: 'Elder overload salve', f: 'Elder overload salve (6).png', h: 107, min: 6 }, so: { n: 'Supreme overload salve', f: 'Supreme overload salve (6).png', h: 99, min: 6 }, os: { n: 'Overload salve', f: 'Overload salve (6).png', h: 97, min: 6 }, ov: { n: 'Overload', f: 'Overload (4).png', h: 96, min: 6 },
  pr: { n: 'Super prayer renewal potion', f: 'Super prayer renewal potion (6).png', buy: true, h: 96, min: 6 }, af: { n: 'Super antifire', f: 'Super antifire (4).png', buy: true, h: 85, min: 6 },
  sum: { n: 'Summoning renewal', f: 'Summoning renewal (4).png', buy: true, h: 88, min: 6 }, agg: { n: 'Aggression potion', f: 'Aggression potion (4).png', buy: true, h: 82, min: 6 }, anti: { n: 'Extreme antisanguine', f: 'Extreme antisanguine (4).png', buy: true, h: 85, min: 12 }, char: { n: 'Charming potion', f: 'Charming potion (4).png', buy: true, h: 102, min: 6 },
  plus: { n: 'Perfect plus potion', f: 'Perfect plus potion (6).png', h: 99, min: 240 }, farm: { n: 'Perfect juju farming potion', f: 'Perfect juju farming potion (4).png', buy: true, h: 77, min: 60 }, mine: { n: 'Perfect juju mining potion', f: 'Perfect juju mining potion (4).png', buy: true, h: 80, min: 60 },
  attr: { n: 'Spirit attraction potion', f: 'Spirit attraction potion (4).png', buy: true, h: 116, min: 15 }, inv: { n: 'Extreme invention', f: 'Extreme invention (4).png', h: 95, min: 6 }, harv: { n: 'Harvest potion', f: 'Harvest potion (4).png', buy: true, h: 95, min: 6 }, sta: { n: 'Stamina potion', f: 'Stamina potion (4).png', h: 77, min: 6 },
};
// 'boost' en 'juju' = de beste die je zelf kunt maken, met anders wat je op de GE koopt
const MIX = { alles: ['boost', 'sum', 'agg', 'juju', 'sta', 'attr'], pvm: ['boost', 'sum', 'agg', 'char', 'anti'], skill: ['juju', 'attr', 'inv', 'harv', 'sta', 'agg'], clue: ['sta', 'boost', 'sum', 'juju', 'agg', 'char'] };
export function potionsFor(goal, herblore) {
  const can = (k) => POTIONS[k].buy || herblore == null || herblore >= POTIONS[k].h;
  const salve = ['eo', 'so', 'os'].find(can), list = [];
  for (const k of MIX[goal]) {
    if (k === 'boost') list.push(...(salve ? [salve] : can('ov') ? ['ov', 'pr'] : ['pr', ...(goal === 'pvm' ? ['af'] : [])]));
    else if (k === 'juju') list.push(...(can('plus') ? ['plus'] : goal === 'skill' ? ['farm', 'mine'] : ['farm']));
    else if (can(k)) list.push(k);
  }
  return list.slice(0, 5);
}

// Welke cape op welke stand, beste eerst. Je hebt hem met deze skill op 99, met alles op 99 (max) of met deze quest.
export const CAPES = [
  { id: 'slayer', n: 'Slayer cape', f: 'Slayer cape detail.png', skill: 'Slayer' }, { id: 'dung', n: 'Dungeoneering cape', f: 'Dungeoneering cape detail.png', skill: 'Dungeoneering' },
  { id: 'max', n: 'Max cape', f: 'Max cape detail.png', max: true }, { id: 'quest', n: 'Quest cape', f: 'Quest Cape detail.png', all: true }, { id: 'legends', n: 'Cape of legends', f: 'Cape of legends detail.png', quest: "Legends' Quest" },
];
// true = heb je, false = nog niet, null = weet tick. niet
export function capeHave(c, { levels, questOf = () => null, questCape = null }) {
  if (c.quest) return questOf(c.quest) == null ? null : questOf(c.quest) === 'done';
  if (c.all) return questCape;
  if (!levels) return null;
  if (c.skill) return (levels[c.skill] || 1) >= 99;
  const all = Object.entries(levels).filter(([k]) => k !== 'Overall'); return all.length > 20 && all.every(([, l]) => l >= 99);
}

export const inGoal = (g, goal) => goal === 'alles' || g === 'alles' || g.split(' ').includes(goal);
const plus = (a, b, k = 1) => { for (const [n, q] of Object.entries(b)) a[n] = (a[n] || 0) + q * k; return a; };

// Alles bij elkaar. have = { id: naam van de versie die er staat }, price = (naam) → GE-prijs of null
export function housePlan({ level = 1, goal = 'alles', levels = null, have = {}, questOf = () => null, questCape = null, lodes = null, price = () => null, planned = {} }) {
  const capes = CAPES.map((c) => ({ ...c, have: capeHave(c, { levels, questOf, questCape }) })), stands = capes.filter((c) => c.have !== false);
  const items = FURNITURE.map((f) => {
    let best = -1; f.t.forEach((t, i) => { if (t.l <= level) best = i; });
    const mine = f.t.findIndex((t) => t.n === have[f.id]), i = Math.max(best, mine), t = i < 0 ? f.t[0] : f.t[i], next = f.t[Math.max(best, mine) + 1] || null;
    const why = best < 0 && mine < 0 ? { skill: 'Construction', level: f.t[0].l } : mine < 0 && f.req && levels && (levels[f.req[0]] || 1) < f.req[1] ? { skill: f.req[0], level: f.req[1] } : mine < 0 && f.quest && questOf(f.quest) != null && questOf(f.quest) !== 'done' ? { quest: f.quest } : mine < 0 && f.id === 'stand' && !stands.length ? { cape: true } : null;
    const q = f.id === 'stand' ? Math.max(1, stands.length) : f.at.length, done = mine >= 0 && mine >= best, mats = {};
    if (!done && !why) for (let k = t.add ? mine + 1 : i; k <= i; k++) plus(mats, f.t[k].m, q);
    return { ...f, at: f.at.slice(0, q), n: t.n, tier: t, l: t.l, i, q, why, next: next && next.l > level ? next : null, done, upgrade: mine >= 0 && !done, was: mine >= 0 ? f.t[mine].n : null, mats, img: fileOf(f, t.n), use: inGoal(f.g, goal) };
  });
  const by = Object.fromEntries(items.map((x) => [x.id, x])), slots = by.nexus.why ? 0 : by.nexus.tier.slots, box = by.box.why ? -1 : by.box.i;
  const magic = levels?.Magic ?? null, runesOf = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [`${k} rune`, v * 1000]));
  const cost = (m) => Object.entries(m).reduce((a, [n, v]) => a + (price(n) || 0) * v, 0);
  let list = PORTALS.filter((p) => inGoal(p.g, goal)).map((p) => ({ ...p, runes: runesOf(p.r), cost: cost(runesOf(p.r)), why: magic != null && magic < p.l ? { skill: 'Magic', level: p.l } : p.q && questOf(p.q) != null && questOf(p.q) !== 'done' ? { quest: p.q } : null }));
  // Voor alles tegelijk: om en om uit elk doel, zodat een kleine nexus niet vol staat met één soort
  if (goal === 'alles') { const rows = ['pvm', 'skill', 'clue'].map((g) => list.filter((p) => p.g.split(' ')[0] === g)); list = Array.from({ length: Math.max(...rows.map((r) => r.length)) }, (_, k) => rows.map((r) => r[k]).filter(Boolean)).flat(); }
  const open = list.filter((p) => !p.why), portals = open.slice(0, slots), later = [...open.slice(slots), ...list.filter((p) => p.why)];
  const free = FREE.filter((x) => (x.lode ? lodes == null || lodes.includes(x.lode) : box >= x.box)).map((x) => ({ ...x, cost: cost(runesOf(x.r)) }));
  const set = planned.portals || {}, build = items.filter((x) => x.use && !x.why), furniture = build.reduce((a, x) => plus(a, x.mats), {}), runes = portals.filter((p) => !set[p.n]).reduce((a, p) => plus(a, p.runes), {});
  const buy = Object.entries(plus(plus({}, furniture), runes)).map(([n, q]) => ({ n, q, each: price(n), total: price(n) == null ? null : price(n) * q }));
  return {
    items, build, locked: items.filter((x) => x.use && x.why), capes, slots, portals, later, free, saved: free.reduce((a, x) => a + x.cost, 0), potions: by.cauldron.why ? [] : potionsFor(goal, levels ? levels.Herblore ?? 1 : null), sip: by.cauldron.why ? 0 : by.cauldron.tier.min,
    shop: buy.filter((b) => b.total != null).sort((a, b) => b.total - a.total), self: buy.filter((b) => b.total == null), cost: { furniture: cost(furniture), runes: cost(runes), total: cost(furniture) + cost(runes) },
    next: items.filter((x) => x.use).flatMap((x) => (x.why?.skill === 'Construction' ? [{ n: x.n, l: x.why.level, img: x.img, first: true }] : x.next && !x.why ? [{ n: x.next.n, l: x.next.l, img: fileOf(x, x.next.n) }] : [])).sort((a, b) => a.l - b.l),
  };
}
