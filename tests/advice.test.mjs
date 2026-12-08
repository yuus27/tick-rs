// Trainingsadvies, goedkoopste route en het samenvoegen van back-ups
import test from 'node:test';
import assert from 'node:assert/strict';
import { advise, missingFor } from '../web/src/lib/training.js';
import { cheapestPath } from '../web/src/lib/rs3cost.js';
import { mergeById } from '../web/src/lib/merge.js';

const m = (id, from, to, kind, extra = {}) => ({ id, from, to, kind, title: id, iron: true, xph: [100000], src: [{ wiki: 'x' }], ...extra });
const data = (skill, methods) => ({ version: 1, game: 'rs3', skills: { [skill]: { skill, checked: '2026-12-07', status: 'geverifieerd', methods } } });
const done = (...qs) => Object.fromEntries(qs.map((q) => [q, 'done']));

test('advies: op de max wint de methode die óp dat level begint', () => {
  // Cooking is in RS3 max 99: een methode tot 99 en een van 99+ matchen allebei op 99
  const d = data('Cooking', [m('fish80', 80, 99, 'best'), m('sailfish', 99, 110, 'best')]);
  assert.equal(advise(d, { game: 'rs3', skill: 'Cooking', level: 99, levels: { Cooking: 99 }, quests: {} }).main.id, 'sailfish');
  assert.equal(advise(d, { game: 'rs3', skill: 'Cooking', level: 90, levels: { Cooking: 90 }, quests: {} }).main.id, 'fish80');
});

test('advies: de geblokkeerde beste methode staat niet ook nog in de andere keuzes', () => {
  const d = data('Attack', [
    m('top', 70, 99, 'best', { req: { quests: ['Lastige quest'] } }),
    m('afk', 70, 99, 'afk'),
    m('ook', 70, 99, 'alt'),
  ]);
  const a = advise(d, { game: 'rs3', skill: 'Attack', level: 75, levels: { Attack: 75 }, quests: { 'Lastige quest': 'not started' } });
  assert.equal(a.blocked?.id, 'top');
  assert.notEqual(a.main.id, 'top');
  assert.ok(!a.picks.some((p) => p.m.id === 'top'), 'top staat dubbel');
  assert.ok(!a.picks.some((p) => p.m.id === a.main.id), 'hoofdkeuze staat dubbel');
});

test('advies: een main krijgt geen ironman-methode als beste haalbare keuze', () => {
  const d = data('Attack', [
    m('top', 50, 60, 'best', { req: { quests: ['Enter the Abyss'] } }),
    m('ironpick', 50, 60, 'iron'),
    m('gewoon', 50, 60, 'alt'),
  ]);
  const q = { 'Enter the Abyss': 'not started' };
  const main = advise(d, { game: 'rs3', skill: 'Attack', level: 55, levels: { Attack: 55 }, quests: q, iron: false });
  assert.equal(main.main.id, 'gewoon');
  assert.ok(!main.picks.some((p) => p.m.kind === 'iron'));
  const iron = advise(d, { game: 'rs3', skill: 'Attack', level: 55, levels: { Attack: 55 }, quests: q, iron: true });
  assert.ok([iron.main.id, ...iron.picks.map((p) => p.m.id)].includes('ironpick'));
});

test('advies: een onbekend skill-level telt niet stilletjes als gehaald', () => {
  const meth = m('cryst', 70, 93, 'alt', { req: { skills: { Magic: 88 } } });
  assert.deepEqual(missingFor(meth, { levels: {}, quests: done() }), [{ type: 'skill', skill: 'Magic', need: 88, unknown: true }]);
  assert.deepEqual(missingFor(meth, { levels: { Magic: 90 }, quests: done() }), []);
  assert.deepEqual(missingFor(meth, { levels: { Magic: 80 }, quests: done() }), [{ type: 'skill', skill: 'Magic', need: 88, have: 80 }]);
});

test('goedkoopste route: XP die over blijft telt mee voor het volgende level', () => {
  // 2.000 XP per actie, 1 gp per actie; levels van 100 XP: 1 → 30 = 2.900 XP = 2 acties (niet 29)
  const ms = [{ name: 'Groot', level: 1, xp: 2000, net: 1, perXp: 1 / 2000 }];
  const p = cheapestPath(ms, { fromXp: 0, fromLevel: 1, toLevel: 30, xpFor: (l) => (l - 1) * 100 });
  assert.equal(p.blocked, null);
  assert.equal(p.steps.length, 1);
  assert.equal(p.steps[0].actions, 2);
  assert.equal(p.total, 2);
});

test('goedkoopste route: wisselt van methode zodra een goedkopere kan', () => {
  const ms = [
    { name: 'Duur', level: 1, xp: 10, net: 10, perXp: 1 },
    { name: 'Goedkoop', level: 3, xp: 10, net: 1, perXp: 0.1 },
  ];
  const p = cheapestPath(ms, { fromXp: 0, fromLevel: 1, toLevel: 5, xpFor: (l) => (l - 1) * 100 });
  assert.deepEqual(p.steps.map((s) => [s.m.name, s.from, s.to, s.actions]), [['Duur', 1, 3, 20], ['Goedkoop', 3, 5, 20]]);
  assert.equal(p.total, 20 * 10 + 20 * 1);
});

test('back-up terugzetten: doelen samenvoegen op id', () => {
  const huidig = [{ id: 'a', owner: 'osrs:speler', level: 70 }, { id: 'b', owner: 'osrs:alt', level: 50 }];
  const backup = [{ id: 'a', owner: 'osrs:speler', level: 80 }, { id: 'c', owner: 'osrs:speler', level: 60 }];
  assert.deepEqual(mergeById(huidig, backup), [{ id: 'a', owner: 'osrs:speler', level: 80 }, { id: 'b', owner: 'osrs:alt', level: 50 }, { id: 'c', owner: 'osrs:speler', level: 60 }]);
  assert.deepEqual(mergeById(null, backup), backup);
  assert.deepEqual(mergeById(huidig, null), huidig);
});
