import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gpMarks, timeText, methodsFor, weekLine } from '../web/src/lib/purse.js';
import { methodArt, skillPath } from '../web/src/lib/methodart.js';

test('gp-doelen: je eigen goals eerst, anders ronde bedragen', () => {
  assert.deepEqual(gpMarks(70e6, []).map((x) => x.v), [100e6, 250e6]);
  assert.deepEqual(gpMarks(70e6, [{ game: 'rs3', type: 'gp', amount: 80e6 }, { game: 'osrs', type: 'gp', amount: 75e6 }, { game: 'rs3', type: 'gp', amount: 90e6, doneAt: 1 }]), [{ v: 80e6, own: true }, { v: 250e6, own: false }]);
  assert.equal(gpMarks(0, [])[0].v, 1e6); assert.deepEqual(gpMarks(9e11, []), []);
});
test('tijd en week in gewone taal', () => {
  assert.equal(timeText(2.8), '2 uur en 48 minuten'); assert.equal(timeText(0.5), '30 minuten'); assert.equal(timeText(1), '1 uur'); assert.equal(timeText(1.999), '2 uur'); assert.equal(timeText(40.4), '40 uur'); assert.equal(timeText(Infinity), null);
  const s = (v) => `${v / 1e6}M`;
  assert.equal(weekLine({ span: 7, delta: 5e6, flips: 1e6, ge: 0, prices: 0, rest: 4e6 }, s), 'Er kwam de afgelopen week 5M bij, vooral door spelen.');
  assert.equal(weekLine({ span: 1, delta: -2e6, flips: 0, ge: 0, prices: -2e6, rest: 0 }, s), 'Er ging sinds gisteren 2M af, vooral door de prijzen van je items.');
  assert.match(weekLine(null, s), /morgen/);
});
test('methodes: alleen wat je kunt, met de juiste aandacht', () => {
  const J = [{ name: 'a', profit: 1, status: 'ok', intensity: 'Low' }, { name: 'b', profit: 5, status: 'locked', intensity: 'Low' }, { name: 'c', profit: 3, status: 'stretch', intensity: 'Moderate' }, { name: 'd', profit: -3, status: 'ok' }];
  assert.deepEqual(methodsFor(J).map((m) => m.name), ['c', 'a']); assert.deepEqual(methodsFor(J, 'Low').map((m) => m.name), ['a']);
});
test('skill guide: elke skill heeft een pad zonder gaten, met jouw plek erop', () => {
  const d = JSON.parse(fs.readFileSync(new URL('../data/training/rs3.json', import.meta.url), 'utf8'));
  for (const [k, s] of Object.entries(d.skills)) for (const lv of [1, 50, 98]) {
    const p = skillPath(s.methods, lv, 99); assert.ok(p.length, k);
    for (let i = 1; i < p.length; i++) assert.equal(p[i].from, p[i - 1].to, `${k} ${i}`);
    assert.equal(p.filter((x) => x.now).length, 1, `${k} ${lv}`);
  }
  assert.equal(methodArt('Magic', { id: 'bandits' }).page, 'Bandit Camp (Kharidian Desert)'); assert.equal(methodArt('Thieving', { id: 'bandits' }).bg, null); assert.deepEqual(methodArt('X', { id: 'nieuw' }), { fig: null, bg: null, page: null });
});
