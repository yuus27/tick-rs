import test from 'node:test';
import assert from 'node:assert/strict';
import { lensesOf, lensLayers, direction, wayTo, spotsNear, bestResource, placeName, SKILL_SPOTS } from '../web/src/lib/mapplaces.js';
import { clusterSpots } from '../server/rs3wiki.js';
import { RS3_BOSSES } from '../server/shared/rs3bosses.js';

const lode = (id, name, x, y) => ({ id, name: `${name} lodestone`, kind: 'lodestone', x, y, plane: 0, mapId: -1 });
const T = [lode('yan', 'Yanille', 2529, 3094), lode('kar', 'Karamja', 2761, 3147), lode('fal', 'Falador', 2967, 3403)];
const ctx = { levels: {}, questOf: () => null, lodestones: null };

test('Lenzen: bosses alleen voor RS3, en "Everything" laat je eigen lagen met rust', () => {
  assert.ok(lensesOf('rs3').some(([k]) => k === 'bosses'));
  assert.ok(!lensesOf('osrs').some(([k]) => k === 'bosses'));
  assert.equal(lensLayers('all', 'rs3'), null);
  assert.equal(lensLayers('quests', 'rs3').quest, true);
  assert.equal(lensLayers('you', 'rs3').quest, false);
});

test('Windrichting klopt', () => {
  assert.equal(direction({ x: 0, y: 0 }, { x: 0, y: 9 }), 'noorden');
  assert.equal(direction({ x: 0, y: 0 }, { x: -9, y: -9 }), 'zuidwesten');
  assert.equal(direction({ x: 0, y: 0 }, { x: 9, y: 0 }), 'oosten');
});

test('Zo kom je er: dichtstbijzijnde lodestone die je hebt', () => {
  const p = { x: 2547, y: 3113, plane: 2, mapId: 28 };
  assert.equal(wayTo(p, T, ctx).t.id, 'yan');
  assert.equal(wayTo(p, T, { ...ctx, lodestones: new Set(['kar', 'fal']) }).t.id, 'kar');
  assert.equal(wayTo({ x: 1037, y: 1786, plane: 1, mapId: 742 }, T, ctx), null);
});

test('Skillplekken: eilanden komen achteraan en krijgen hun eigen naam', () => {
  const l = spotsNear([[2838, 3246, 4], [2628, 3147, 8]], T, ctx);
  assert.equal(l[0].x, 2628);
  assert.equal(l[1].way.island.name, 'Crandor');
  assert.equal(placeName(l[1], [], l[1].way), 'Crandor');
});

test('Beste grondstof is de hoogste die je kunt en die een plek heeft', () => {
  const d = { Mining: { 'Copper rock': { spots: [[1, 1, 1]] }, 'Runite rock': { spots: [[2, 2, 1]] }, 'Banite rock': { spots: [[3, 3, 1]] } } };
  assert.equal(bestResource('Mining', 53, d)[0], 'Runite rock');
  assert.equal(bestResource('Mining', 1, d)[0], 'Copper rock');
  assert.ok(SKILL_SPOTS.Mining.every(([, l]) => l > 0));
});

test('Rocks bij elkaar worden één plek, ondergronds telt apart', () => {
  const r = (x, y, mapid = 28, plane = 0) => ({ x: [x], y: [y], plane, mapid });
  const c = clusterSpots([r(100 + 2500, 3000), r(2604, 3002), r(2900, 3000), r(3000, 9700), r(2600, 3000, 18)]);
  assert.deepEqual(c, { spots: [[2602, 3001, 2], [2900, 3000, 1]], under: 2 });
});

test('Elke boss heeft een plek of een uitleg', () => {
  for (const b of RS3_BOSSES) assert.ok(b.where, b.key);
  assert.ok(RS3_BOSSES.filter((b) => b.loc).length >= 28);
});
