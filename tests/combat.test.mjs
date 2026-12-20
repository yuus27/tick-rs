// RS3 combat level volgens de formule op de RuneScape Wiki (pagina "Combat level")
import test from 'node:test';
import assert from 'node:assert/strict';
import { rs3Combat } from '../web/src/lib/xp.js';

test('Necromancy telt mee: account met 74 Necromancy is in-game combat 91', () => {
  const lv = { Attack: 40, Strength: 31, Defence: 70, Constitution: 64, Ranged: 57, Prayer: 56, Magic: 25, Summoning: 20, Necromancy: 74 };
  assert.equal(rs3Combat(lv), 91);
  assert.equal(rs3Combat({ ...lv, Necromancy: 1 }), 80); // de oude, foute uitkomst
});

test('maximum is 152', () => {
  assert.equal(rs3Combat({ Attack: 99, Strength: 99, Necromancy: 120, Defence: 99, Constitution: 99, Prayer: 99, Summoning: 99 }), 152);
});
