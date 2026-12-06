// Gedeelde RS3-logica (Gear-pagina, Archaeology-pagina en de AI-koppeling gebruiken dezelfde functies)
import test from 'node:test';
import assert from 'node:assert/strict';
import { enrichGear, gearPlan, gearUpkeep } from '../web/src/lib/rs3gear.js';
import { restoreMap, collectionsFor, bestHotspots } from '../web/src/lib/rs3arch.js';

const item = (n, t, s, extra = {}) => ({ n, t, s, c: 'melee', d: s === '2h' ? t * 20 : 0, b: [t / 2, 0, 0, 0], ar: t * 10, lp: 0, ty: 'Power armour', tr: 1, ...extra });
const data = {
  items: [item('Rune body', 50, 'torso'), item('Bandos body', 70, 'torso'), item('Torva body', 80, 'torso'), item('Big sword', 85, '2h')],
  make: { 'Rune body': [{ sk: [['Smithing', 50]], m: [['Rune bar', 5]], oq: 1 }] },
  drops: { 'Bandos body': [{ m: 'General Graardor', r: '1/384' }] },
  shops: {}, quests: {}, usage: { 'Torva body': { k: 'X' } },
};
const prices = { 'Rune body': 50000, 'Bandos body': 2e6, 'Torva body': 40e6, 'Big sword': 9e6, 'Rune bar': 8000 };
const opts = (levels) => ({
  style: 'melee', armour: 'power', srcOn: { ge: true, make: true, drop: true, shop: true, quest: true }, levels,
  price: (n) => prices[n] ?? null,
  cost: (r) => ({ cost: r.m.reduce((a, [n, q]) => a + (prices[n] || 0) * q, 0), missing: [] }),
  upkeep: (u) => (u ? { gp: 1000, how: 'test' } : null),
});

test('gear: beste nu en upgrades per slot, goedkoopste manier', () => {
  const e = enrichGear(data, opts({ Defence: 72, Attack: 90, Smithing: 60 }));
  const rune = e.find((x) => x.n === 'Rune body');
  assert.equal(rune.cost, 40000); // zelf maken (5 × 8000) is goedkoper dan de GE
  assert.equal(rune.costHow, 'zelf maken');
  const plan = gearPlan(e);
  assert.equal(plan.torso.now.n, 'Bandos body');
  assert.deepEqual(plan.torso.ups.map((x) => x.n), ['Torva body']);
  assert.equal(plan['2h'].now.n, 'Big sword');
  const up = gearUpkeep(plan);
  assert.equal(up.useTwo, true);
  assert.equal(up.upkeep, null); // Torva draag je nog niet
});

test('archaeology: restauratiekosten en wat je nog mist', () => {
  const recipes = [{ o: 'Dagger', sk: [['Archaeology', 5, 50]], m: [['Dagger (damaged)', 1], ['Iron', 12]] }, { o: 'Potion', sk: [['Herblore', 5, 10]], m: [['Herb', 1]] }];
  const r = restoreMap(recipes, (x) => ({ cost: x.m.reduce((a, [, q]) => a + q * 10, 0), missing: [] }));
  assert.deepEqual(Object.keys(r), ['Dagger']);
  assert.equal(r.Dagger.cost, 120);
  const cols = collectionsFor([{ n: 'A', l: 5, a: ['Dagger', 'Shield'] }, { n: 'B', l: 99, a: ['Shield'] }], new Set(['Shield']), r, 10);
  assert.equal(cols[0].n, 'A');
  assert.deepEqual(cols[0].missing, ['Dagger']);
  assert.equal(cols[0].cost, 120);
  assert.equal(cols[1].done, true);
  assert.deepEqual(bestHotspots([{ n: 'x', l: 1, x: 5 }, { n: 'y', l: 50, x: 9 }], 10).map((h) => h.n), ['x']);
});

import { usable, cheapestPath } from '../web/src/lib/rs3cost.js';
import { playtimeBetween } from '../web/src/lib/progress.js';

test('kosten per XP: de route slaat methodes met heel weinig XP over', () => {
  const ms = [
    { o: 'Vermalen', level: 1, xp: 1, perXp: -4000, net: -4000 },
    { o: 'Drankje', level: 1, xp: 25, perXp: 5, net: 125 },
    { o: 'Ander drankje', level: 1, xp: 30, perXp: 8, net: 240 },
  ];
  assert.deepEqual(usable(ms).map((m) => m.o), ['Drankje', 'Ander drankje']);
  const p = cheapestPath(ms, { fromXp: 0, fromLevel: 1, toLevel: 3, xpFor: (l) => (l - 1) * 100 });
  assert.equal(p.steps[0].m.o, 'Drankje');
});

test('speeltijd: een lopende sessie telt vanaf de start, niet vanaf 1970', () => {
  const now = Date.now();
  const ms = playtimeBetween([{ startedAt: now - 3600e3 }], now - 7 * 864e5, now);
  assert.ok(Math.abs(ms - 3600e3) < 5000);
});
