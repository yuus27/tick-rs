// Kosten per XP: realistische productprijzen, onbetrouwbare prijzen en te weinig volume, en Smithing-forging
import test from 'node:test';
import assert from 'node:assert/strict';
import { methodsFor, cheapestPath, costPerXp } from '../web/src/lib/rs3cost.js';
import { forgingPlan, xpPerBar, FORGE_SHEETS, chainOf } from '../web/src/lib/rs3smith.js';
import { xpFor } from '../web/src/lib/xp.js';

const X = (l) => xpFor(l, 'Smithing');
const row = (name, o) => ({ name, price: o.price, buy: o.buy ?? o.price, sell: o.sell ?? o.price, realSell: o.realSell ?? o.price, vol: o.vol ?? 10_000, rel: o.rel || 'ok', relWhy: o.relWhy || [], highalch: o.alch ?? null });
const bookOf = (rows) => ({ byName: Object.fromEntries(Object.entries(rows).map(([n, o]) => [n.toLowerCase(), row(n, o)])) });
const rec = (o, lvl, xp, m) => ({ o, oq: 1, sk: [['Smithing', lvl, xp]], m });

// Recepten rond level 46–55: een normale methode, en een steel mace met een nep-prijs
const RECIPES = [
  rec('Adamant platebody', 40, 312.5, [['Adamant bar', 5]]),
  rec('Rune platebody', 50, 375, [['Rune bar', 5]]),
  rec('Steel mace', 20, 37.5, [['Steel bar', 1]]),
];

test('regressie: Smithing 46 → 55 levert nooit tientallen miljoenen op door een nep-prijs', () => {
  const book = bookOf({
    'Adamant bar': { price: 4500 }, 'Rune bar': { price: 5400 }, 'Steel bar': { price: 1600 },
    'Adamant platebody': { price: 21000, alch: 9600 }, 'Rune platebody': { price: 26000, alch: 39000 },
    // De oude fout: een steel mace van "1M" die niemand koopt
    'Steel mace': { price: 1_000_000, realSell: 1_000_000, vol: 0, rel: 'onbetrouwbaar', relWhy: ['volume 0 per uur'], alch: 72 },
  });
  const methods = methodsFor(RECIPES, 'Smithing', book);
  assert.ok(methods.find((m) => m.o === 'Steel mace').unreliable, 'steel mace moet als onbetrouwbaar gemarkeerd zijn');
  const path = cheapestPath(methods, { fromXp: X(46), fromLevel: 46, toLevel: 55, xpFor: X });
  assert.ok(path.total > -1_000_000, `route belooft ${Math.round(-path.total)} gp winst`);
  assert.ok(!path.steps.some((s) => s.m.o === 'Steel mace'));
  assert.equal(path.excluded, 1);
});

test('te weinig volume: product telt tegen high alch en de route wordt herberekend', () => {
  const book = bookOf({
    'Adamant bar': { price: 4500 }, 'Rune bar': { price: 5400 }, 'Steel bar': { price: 1600 },
    // Lijkt winstgevend, maar er gaan maar 2 per uur om: 16 in 8 uur
    'Adamant platebody': { price: 60_000, vol: 2, alch: 9600 }, 'Rune platebody': { price: 26000, alch: 39000 },
    'Steel mace': { price: 1500, alch: 72 },
  });
  const methods = methodsFor(RECIPES, 'Smithing', book);
  const path = cheapestPath(methods, { fromXp: X(46), fromLevel: 46, toLevel: 55, xpFor: X });
  const adam = path.steps.find((s) => s.m.o === 'Adamant platebody');
  if (adam) assert.ok(adam.m.illiquid && adam.m.value === 9600 && /high alch/.test(adam.m.valueNote));
  assert.ok(path.devalued.includes('Adamant platebody|40'));
  assert.ok(path.total > 0, 'zonder verkoop kost dit geld');
});

test('product tegen de realistische verkoopprijs, niet het midden', () => {
  const book = bookOf({ 'Rune bar': { price: 5400 }, 'Rune platebody': { price: 30000, realSell: 25000 } });
  const c = costPerXp(RECIPES[1], 'Smithing', book);
  assert.equal(c.value, 25000);
  assert.equal(c.net, 27000 - 25000);
});

test('forging: XP per bar uit de levellingtabellen van de wiki', () => {
  const ad = FORGE_SHEETS.find((s) => s.metal === 'Adamant');
  const ru = FORGE_SHEETS.find((s) => s.metal === 'Rune');
  assert.ok(Math.abs(xpPerBar(ad, X) - 170) < 2, `adamant ${xpPerBar(ad, X)}`);
  assert.ok(Math.abs(xpPerBar(ru, X) - 240) < 2, `rune ${xpPerBar(ru, X)}`);
  assert.equal(ru.from, 50);
  assert.ok(ru.items.includes('Rune platebody + 3'));
});

test('forging 46 → 55: adamant tot 50, daarna rune +3, met bars, kosten, opbrengst en uren', () => {
  const chain = [
    rec('Rune platebody', 50, 375, [['Rune bar', 5]]), rec('Rune platebody + 1', 50, 375, [['Rune platebody', 1], ['Rune bar', 5]]),
    rec('Rune platebody + 2', 50, 375, [['Rune platebody + 1', 1], ['Rune bar', 5]]), rec('Rune platebody + 3', 50, 375, [['Rune platebody + 2', 1], ['Rune bar', 5]]),
  ];
  assert.deepEqual(chainOf(chain, 'Rune platebody + 3'), { bars: 20, xp: 1500, level: 50 });
  const book = bookOf({ 'Adamant bar': { price: 4500 }, 'Rune bar': { price: 5400 }, 'Rune platebody + 3': { price: 70000, realSell: 69000, vol: 500 }, 'Rune full helm + 3': { price: 47000, vol: 50 } });
  const plan = forgingPlan({ fromXp: X(46), fromLevel: 46, toLevel: 55, book, recipes: chain, xpFor: X });
  assert.deepEqual(plan.segments.map((s) => [s.metal, s.from, s.to]), [['Adamant', 46, 50], ['Rune', 50, 55]]);
  const rune = plan.segments[1];
  assert.equal(rune.bars, Math.ceil((X(55) - X(50)) / xpPerBar(FORGE_SHEETS[2], X)));
  assert.equal(rune.product, 'Rune platebody + 3');
  assert.equal(rune.items, Math.floor(rune.bars / 20));
  assert.equal(rune.proceeds, rune.items * 69000);
  assert.equal(rune.barCost, rune.bars * 5400);
  assert.ok(rune.hours > 0 && rune.xph === 48000);
  assert.ok(plan.net > -1_000_000, 'forging 46-55 mag geen tientallen miljoenen opleveren');
});
