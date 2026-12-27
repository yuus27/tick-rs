import test from 'node:test';
import assert from 'node:assert/strict';
import { compactGear } from '../server/rs3wiki.js';
import { mainOf, setTotals, statKeys, topOf, valueOf } from '../web/src/lib/gearstats.js';
import { weaponSlots } from '../web/src/lib/gearset.js';

const row = (n, slot, cls, t, x = {}, json = {}) => ({ page_name: n, equipment_slot: slot, combat_class: cls, equipment_tier: t, ...x, json: JSON.stringify(json) });
const [guard, lantern, bow, ammo, top] = compactGear([
  row('Guard', 'main hand weapon', 'necromancy', 70, { weapon_damage: '1043', weapon_accuracy: '1486' }, { ability_damage: '672', attack_range: 6 }), row('Lantern', 'off-hand weapon', 'necromancy', 70, { weapon_accuracy: '1486' }, { ability_damage: '336' }),
  row('Bow', '2h weapon', 'ranged', 80, { weapon_damage: '0', weapon_accuracy: '1924' }, { ability_damage: '1152' }), row('Arrow', 'ammo', 'ranged', 40, { weapon_damage: '384' }, { ability_damage: '576' }), row('Top', 'torso', 'necromancy', 70, { equipment_armour: '341.7', equipment_life_points: 1050, prayer_bonus: 1 }),
]);
test('stats per stuk: ability damage en bereik komen uit de json van de wiki', () => {
  assert.deepEqual([guard.ad, guard.a, guard.rg], [672, 1486, 6]);
  assert.deepEqual(statKeys(valueOf(guard, 'necromancy')), ['ad', 'acc']); assert.deepEqual(statKeys(valueOf(ammo, 'ranged')), ['dmg']); assert.deepEqual(statKeys(valueOf(top, 'necromancy')), ['ar', 'lp', 'pray']);
  assert.deepEqual(mainOf(top, 'necromancy'), { k: 'ar', v: 341.7 }); assert.equal(mainOf({ s: 'pocket', b: [0, 0, 0, 0, 0] }, 'melee'), null); assert.equal(topOf([guard, lantern], 'necromancy').ad, 672);
});
test('je set opgeteld, en zwakkere ammo houdt je wapen tegen', () => {
  const a = setTotals({ mh: guard, ohw: lantern, torso: top }, ['mh', 'ohw', 'torso'], 'necromancy'); assert.deepEqual([a.sum.ad, a.sum.acc, a.sum.ar, a.weak], [1008, 1486, 341.7, null]);
  const b = setTotals({ '2h': bow, ammo }, ['2h', 'ammo'], 'ranged'); assert.equal(Math.round(b.sum.ad), 576); assert.equal(b.weak.ammo.n, 'Arrow');
  assert.deepEqual(weaponSlots({ '2h': bow, mh: { s: 'mh', d: 0, ad: 720 } }), ['2h']);
});
