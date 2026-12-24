import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactRecipe, compactGear, compactDrops, compactShops, compactQuestRewards, compactUsage, compactDisassembly, compactClue } from '../server/rs3wiki.js';
import { recipeCost, costPerXp, usagePerHour, perItem, researchFactor, methodsFor, cheapestPath } from '../web/src/lib/rs3cost.js';
import { searchClues } from '../web/src/lib/clues.js';
import { reqOf, fits, scoreOf } from '../web/src/lib/rs3gear.js';
import { xpFor } from '../web/src/lib/xp.js';

const book = (prices) => ({ byName: Object.fromEntries(Object.entries(prices).map(([n, p]) => [n.toLowerCase(), { name: n, price: p }])) });

test('recept compact maken', () => {
  const r = compactRecipe({ page_name: 'Prayer potion (3)', production_json: JSON.stringify({ outputs: [{ name: 'Prayer potion (3)', quantity: '1' }], materials: [{ name: 'Ranarr potion (unf)', quantity: '1' }, { page: 'Snape grass', quantity: '1' }], skills: [{ name: 'herblore', level: '38', experience: '87.5' }], ticks: '2', members: 'Yes', facility: '' }) });
  assert.deepEqual(r, { o: 'Prayer potion (3)', oq: 1, sk: [['Herblore', 38, 87.5]], m: [['Ranarr potion (unf)', 1], ['Snape grass', 1]], t: 2, mem: 1 });
  assert.equal(compactRecipe({ production_json: 'kapot' }), null);
});

test('uitrusting: bruikbare versie, cosmetica weg, verhandelbaar = sleutel aanwezig', () => {
  const g = compactGear([
    { page_name: 'Torva helm', page_name_sub: 'Torva helm#broken', equipment_slot: 'head', equipment_tier: 80, combat_class: 'melee', equipment_type: 'Power armour' },
    { page_name: 'Torva helm', page_name_sub: 'Torva helm#new', equipment_slot: 'head', equipment_tier: 80, combat_class: 'melee', equipment_type: 'Power armour', strength_bonus: 20, 'infobox_item.tradeable': '' },
    { page_name: 'Mooie hoed', equipment_slot: 'head', equipment_tier: 1, combat_class: 'melee', is_cosmetic_recolour: '' },
    { page_name: 'Speer', equipment_slot: '2h weapon', equipment_tier: 60, combat_class: 'melee', equipment_type: { 1: 'Spear', 2: 'Halberd' }, weapon_damage: '1100' },
  ]);
  assert.equal(g.length, 2);
  assert.equal(g[0].tr, 1);
  assert.equal(g[0].b[0], 20);
  assert.equal(g[1].ty, 'Spear');
  assert.equal(g[1].tr, 0);
});

test('drops, winkels (geen historische), quest-beloningen', () => {
  const names = new Set(['Bandos chestplate', 'Rune platebody']);
  const d = compactDrops([{ item_name: 'Bandos chestplate', page_name: 'General Graardor', drop_json: JSON.stringify({ 'Dropped from': 'General Graardor#Normal', Rarity: '1/384' }) }, { item_name: 'Iets', drop_json: '{}' }], names);
  assert.deepEqual(d, { 'Bandos chestplate': [{ m: 'General Graardor', r: '1/384' }] });
  const s = compactShops([{ page_name: 'A', sold_item: 'Rune platebody', store_buy_price: '84,500', store_currency: ['coins'] }, { page_name: 'B', sold_item: 'Rune platebody', store_buy_price: '1', is_historical: '' }], names);
  assert.deepEqual(s, { 'Rune platebody': [{ w: 'A', p: 84500, c: 'coins' }] });
  const q = compactQuestRewards([{ page_name: 'Dragon Slayer', rewards: '* [[Rune platebody|plate]] en [[File:x.png]]' }], names);
  assert.deepEqual(q, { 'Rune platebody': ['Dragon Slayer'] });
});

test('gebruikskosten per uur zoals de wiki rekent', () => {
  const u = compactUsage([
    { page_name: 'Torva platebody', json: JSON.stringify({ type: 'CombatCharge', charges: 60000, methods: [{ duration: 0, iqprs: [{ item: 'Coins', price: 1, qty: 2400000 }] }] }) },
    { page_name: 'Scythe', json: JSON.stringify({ type: 'DivineCharge', slot: '2h', tier: 90 }) },
    { page_name: 'Curse', json: JSON.stringify({ type: 'FixedDuration', methods: [{ duration: 1 / 60, iqprs: [{ item: 'Chaos rune', price: 169, qty: 1 }] }] }) },
  ]);
  const b = book({ 'Divine charge': 300000, 'Chaos rune': 100 });
  assert.equal(Math.round(usagePerHour(u['Torva platebody'], b).gp), 72000); // 2,4M × 1800/60000
  // (90-60)/8 × 1,5 × 3600 × 0,8 (Invention 120) = 16.200 charges per uur, × 300k/3000
  assert.equal(Math.round(usagePerHour(u.Scythe, b, { inv: 120 }).gp), 1620000);
  assert.equal(Math.round(usagePerHour(u.Curse, b).gp), 6000); // GE-prijs 100 gaat voor de wiki-prijs
});

test('kosten per XP en de goedkoopste route', () => {
  const b = book({ 'Ranarr potion (unf)': 7000, 'Snape grass': 800, 'Prayer potion (3)': 9500, 'Irit potion (unf)': 1800, 'Eye of newt': 5, 'Super attack (3)': 1500 });
  const rec = [
    { o: 'Prayer potion (3)', oq: 1, sk: [['Herblore', 38, 87.5]], m: [['Ranarr potion (unf)', 1], ['Snape grass', 1]] },
    { o: 'Super attack (3)', oq: 1, sk: [['Herblore', 45, 100]], m: [['Irit potion (unf)', 1], ['Eye of newt', 1]] },
    { o: 'Geheim', oq: 1, sk: [['Herblore', 1, 10]], m: [['Niet te koop', 1]] },
  ];
  const c = costPerXp(rec[0], 'Herblore', b);
  assert.equal(c.net, -1700);
  assert.ok(Math.abs(c.perXp + 19.43) < 0.01);
  assert.deepEqual(recipeCost(rec[2], b).missing, ['Niet te koop']);
  const ms = methodsFor(rec, 'Herblore', b);
  assert.deepEqual(ms.map((m) => m.o), ['Prayer potion (3)', 'Super attack (3)']);
  const p = cheapestPath(ms, { fromXp: xpFor(40, 'Herblore'), fromLevel: 40, toLevel: 50, xpFor: (l) => xpFor(l, 'Herblore') });
  assert.equal(p.steps.length, 1);
  assert.equal(p.steps[0].m.o, 'Prayer potion (3)');
  assert.ok(p.total < 0);
  assert.equal(cheapestPath(ms, { fromXp: 0, fromLevel: 1, toLevel: 40, xpFor: (l) => xpFor(l, 'Herblore') }).blocked, 1);
});

test('ontmantelen: verwacht aantal met junk en onderzoek', () => {
  const d = compactDisassembly({ page_name: 'Rune platebody', name: 'Rune platebody', level: 50, json: JSON.stringify({ mat_quantity: 20, item_quantity: 1, xp: '15.0', junk: [45, 44], materials: { 'Plated parts': 30, 'Strong components': 3 } }) });
  assert.equal(d.j, 45);
  assert.equal(researchFactor(1), 1);
  assert.equal(researchFactor(120), 0.8);
  // 20 × (1 − 0,45×0,8) × 0,03 = 0,384
  assert.ok(Math.abs(perItem(d, 'Strong components', 120) - 0.384) < 1e-9);
  assert.equal(perItem(d, 'Onbekend', 120), 0);
});

test('clues zoeken: woorden en anagram-letters', () => {
  const clues = [compactClue({ clue_type: 'anagram', clue: 'AN EARL', solution: 'Talk to [[Ranael]]', x_coordinate: [3315], y_coordinate: [3163], map_id: 28, plane: 0 }), compactClue({ clue_type: 'cryptic', clue: 'Search the drawers in a house in Draynor Village.', location: '[[Draynor Village]]' })];
  assert.equal(clues[0].so, 'Talk to Ranael');
  assert.equal(clues[1].x, undefined);
  assert.equal(searchClues(clues, 'drawers draynor')[0].ty, 'cryptic');
  assert.equal(searchClues(clues, 'learna')[0].ty, 'anagram');
  assert.equal(searchClues(clues, 'an earl', { type: 'cryptic' }).length, 0);
});

test('gear-advisor: eisen, stijl en volgorde', () => {
  const helm = { n: 'Torva helm', s: 'head', c: 'melee', t: 80, ty: 'Power armour', b: [20, 0, 0, 0, 0], ar: 400, lp: 0, d: 0 };
  assert.deepEqual(reqOf(helm, 'melee'), [{ skill: 'Defence', level: 80 }]);
  assert.deepEqual(reqOf({ s: '2h', c: 'necromancy', t: 100 }, 'necromancy'), [{ skill: 'Necromancy', level: 99 }]);
  assert.equal(fits(helm, 'melee', 'power'), true);
  assert.equal(fits(helm, 'melee', 'tank'), false);
  assert.equal(fits(helm, 'ranged', 'power'), false);
  assert.equal(fits({ ...helm, n: 'Augmented torva helm' }, 'melee', 'power'), false);
  assert.ok(scoreOf(helm, 'melee') > scoreOf({ ...helm, t: 70 }, 'melee'));
});

test('draag-eisen en achievements uit de wiki', async () => {
  const { reqsOf, compactAchievements } = await import('../server/rs3wiki.js');
  assert.deepEqual(reqsOf(JSON.stringify({ requirements: '<span class="skillreq" data-skill="Ranged" data-level="70">70</span>, [[Regicide]], [[Completionist cape (t)#Req|x]]' })), { r: [['Ranged', 70]], q: ['Regicide'] });
  assert.deepEqual(reqsOf('{}'), {});
  const a = compactAchievements(
    [{ page_name: 'Big Fish', name: 'Big Fish', id: 9, maincategory: 'Skills', subcategory: 'Fishing', runescore: 25, is_members_only: '', json: JSON.stringify({ description: 'Catch a [[shark]].' }) }],
    [{ page_name: 'Big Fish', regular: JSON.stringify({ type: 'and', units: [{ type: 'skill', name: 'fishing', level: 76 }, { type: 'or', units: [{ type: 'quest', name: 'Swan Song', partial: true }, { type: 'skill', name: 'Cooking', level: 80 }] }, { type: 'intangible', text: 'x' }] }) }],
  );
  assert.deepEqual(a, [{ n: 'Big Fish', p: 'Big Fish', id: 9, c1: 'Skills', c2: 'Fishing', c3: '', rs: 25, d: 'Catch a shark.', mem: 1, rq: [['s', 'Fishing', 76], ['o', [['q', 'Swan Song', 1], ['s', 'Cooking', 80]]]] }]);
});

test('achievements beoordelen: behaald, nu te halen, nog niet', async () => {
  const { judgeAch } = await import('../web/src/lib/rs3ach.js');
  const list = [
    { n: 'A', id: 1, rs: 5 },
    { n: 'B', id: 2, rs: 10, rq: [['s', 'Mining', 30]] },
    { n: 'C', id: 3, rs: 25, rq: [['s', 'Fishing', 76], ['a', 'A']] },
    { n: 'D', id: 4, rs: 15, rq: [['q', 'Dragon Slayer', 0]] },
    { n: 'E', id: 5, rs: 5, rq: [['o', [['s', 'Fishing', 99], ['s', 'Mining', 35]]]] },
  ];
  const j = judgeAch(list, { levels: { Mining: 40, Fishing: 70 }, quest: (t) => (t === 'Dragon Slayer' ? 'started' : null), done: new Set(['A']), syncedIds: [2] });
  assert.deepEqual(j.map((x) => x.status), ['done', 'done', 'locked', 'locked', 'ready']);
  assert.equal(j[1].synced, true);
  assert.equal(j[2].gap, 6);
});

test('progressie: GP, doelen en drops per periode', async () => {
  const { wealthBetween, goalsBetween, dropsBetween, threeWay } = await import('../web/src/lib/progress.js');
  const hist = [{ t: 100, total: 1000 }, { t: 200, total: 1500 }, { t: 300, total: 1200 }];
  assert.equal(wealthBetween(hist, 150, 350), 200);
  assert.equal(wealthBetween(hist, 250, 350), -300);
  assert.equal(wealthBetween(hist, 50, 350), null);
  assert.equal(goalsBetween([{ doneAt: 120 }, { doneAt: 400 }, {}], 100, 300), 1);
  const log = [{ date: new Date(150).toISOString(), text: 'I found a Rune platebody.' }, { date: new Date(160).toISOString(), text: 'I killed 5 Vorago.' }];
  const kind = (e) => (/^I found/.test(e.text) ? 'drop' : 'kill');
  const item = (e) => e.text.match(/^I found a (.+)\.$/)?.[1];
  assert.deepEqual(dropsBetween(log, 100, 200, kind, item, (n) => (n === 'Rune platebody' ? 38000 : null)), { n: 1, value: 38000 });
  const t = threeWay({ cur: 200, prev: 100 }, 250, (a, b) => b - a);
  assert.deepEqual(t, { cur: 51, soFar: 50, prev: 100 });
});

test('gear: eisen van capes, sieraden zonder tier en wat je echt kunt krijgen', async () => {
  const { reqsOf, compactGear } = await import('../server/rs3wiki.js');
  const { extraPlan, gearPlan } = await import('../web/src/lib/rs3gear.js');
  const { ownedBest, weaponSlots } = await import('../web/src/lib/gearset.js');
  const ic = (s) => `[[File:${s}-icon.png|21x21px|link=${s}|alt=${s}]]`;
  assert.deepEqual(reqsOf({ requirements: `99 ${ic('Attack')}` }), { r: [['Attack', 99]] });
  assert.deepEqual(reqsOf({ requirements: `99 ${ic('Invention')}, 80 ${ic('Crafting')}, 80 ${ic('Smithing')}` }).r, [['Invention', 99], ['Crafting', 80], ['Smithing', 80]]);
  assert.deepEqual(reqsOf({ requirements: `99 ${ic('Attack')} ${ic('Defence')}` }).r, [['Attack', 99], ['Defence', 99]]);
  assert.equal(reqsOf({ requirements: 'All <span class="skillreq" data-skill="skills" data-level="99">99</span>' }).x, 'alle skills op 99');
  assert.equal(reqsOf({ requirements: '[[#Requirements|Click for details]]' }).x, 'een lijst met eisen op de wiki');
  assert.deepEqual(reqsOf({ requirements: 'None' }), {});
  const row = (n, slot, b, x = {}) => ({ page_name: n, page_name_sub: n, equipment_slot: slot, combat_class: 'none', strength_bonus: b, necromancy_bonus: b, ...x });
  const l = compactGear([row('Amulet of fury (t)', 'neck', 39.1), row('Amulet of fury (t)', 'neck', 39.1, { 'infobox_item.tradeable': '' }), row('Gele muts', 'head', 0)]);
  assert.deepEqual([l.length, l[0].s, l[0].t, l[0].tr], [1, 'neck', 0, 1]);
  const it = (n, bonus, price, x = {}) => ({ n, s: 'neck', c: 'none', t: 0, bonus, b: [bonus, 0, 0, bonus, 0], ar: 0, price, cost: price, missing: [], make: [], shops: [], drops: [], quests: [], ...x });
  const L = [it('Fury', 37, 2e6), it('Souls', 48, 36e6), it('Duur', 47, 90e6), it('Blood', 46, null, { drops: [{ m: 'Edimmu' }] }), it('Cape van 99', 60, 1, { missing: [{ skill: 'Attack', level: 99 }] })];
  assert.equal(extraPlan(L, {}).fit.n, 'Fury'); // zonder cash: iets betaalbaars, nooit iets wat je nog niet mag dragen
  assert.equal(extraPlan(L, {}, { cash: 40e6 }).fit.n, 'Souls');
  assert.deepEqual(extraPlan(L, {}, { have: L[0] }).ups.map((x) => x.n), ['Souls', 'Blood']);
  assert.equal(gearPlan(L.map((x) => ({ ...x, score: x.bonus })), {}).neck.now.n, 'Fury');
  // Wat je zelf koos gaat voor het item met meer bonus
  const own = new Set(['Fury', 'Souls']); assert.equal(ownedBest(L, 'melee', own, () => true).neck.n, 'Souls'); assert.equal(ownedBest(L, 'melee', own, () => true, { neck: 'Fury' }).neck.n, 'Fury');
  assert.deepEqual(weaponSlots({ '2h': { d: 9 }, mh: { d: 1 } }, 'dual'), ['mh']);
});
