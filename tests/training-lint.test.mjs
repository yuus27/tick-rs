// Inhoudelijke controles op het trainingsadvies (scripts/training-lint.mjs) en de helpers voor tijdelijke content
import test from 'node:test';
import assert from 'node:assert/strict';
import { lintSkill, lintOpen } from '../scripts/training-lint.mjs';
import { activeTemp, recentLog } from '../web/src/lib/training.js';

const m = (id, from, to, kind, extra = {}) => ({ id, from, to, kind, xph: [100000], ...extra });
const skill = (methods, extra = {}) => ({ skill: 'Cooking', checked: '2026-12-01', status: 'geverifieerd', methods, ...extra });
const types = (w) => w.map((x) => x.type).sort();

test('lint: aansluitende "best"-ranges geven geen waarschuwing', () => {
  assert.deepEqual(lintSkill(skill([m('a', 1, 50, 'best'), m('b', 50, 99, 'best')])), []);
});

test('lint: een gat en een ontbrekend einde worden gemeld', () => {
  const w = lintSkill(skill([m('a', 1, 10, 'best'), m('b', 11, 80, 'best')]));
  assert.deepEqual(types(w), ['gat', 'gat']);
  assert.match(w[0].msg, /level 10\b/);
  assert.match(w[1].msg, /vanaf level 80/);
});

test('lint: overlappende "best" alleen als ze voor dezelfde accounts gelden', () => {
  assert.deepEqual(types(lintSkill(skill([m('a', 1, 99, 'best'), m('b', 50, 99, 'best')]))), ['overlap']);
  assert.deepEqual(lintSkill(skill([m('a', 1, 99, 'best'), m('b', 50, 99, 'best', { iron: false })])), []);
});

test('lint: een "best" die trager is dan een alternatief', () => {
  const w = lintSkill(skill([m('a', 1, 99, 'best', { xph: [50000] }), m('b', 40, 99, 'alt', { xph: [200000] }), m('c', 40, 99, 'iron', { xph: [900000] })]));
  assert.deepEqual(types(w), ['trager']);
  assert.match(w[0].msg, /alt b/);
});

test('lint: verlopen tijdelijke content en oude open vragen', () => {
  const w = lintSkill(skill([m('a', 1, 99, 'best')], { temp: [{ title: 'Kerst', until: '2027-01-03' }] }), { today: '2027-01-04' });
  assert.deepEqual(types(w), ['verlopen']);
  assert.equal(lintSkill(skill([m('a', 1, 99, 'best')], { temp: [{ title: 'Kerst', until: '2027-01-03' }] }), { today: '2027-01-03' }).length, 0);
  const open = [{ id: 'x', skill: 'Cooking', sinds: '2026-11-01', status: 'open' }, { id: 'y', skill: 'Cooking', sinds: '2026-11-01', status: 'opgelost' }];
  assert.equal(lintOpen(open, { today: '2026-12-14' }).length, 1);
});

test('app: alleen lopende tijdelijke content, en het logboek nieuwste eerst', () => {
  const s = { temp: [{ title: 'a', until: '2026-12-20' }, { title: 'b', until: '2026-12-01' }, { title: 'c', from: '2026-12-21', until: '2026-12-31' }] };
  assert.deepEqual(activeTemp(s, '2026-12-14').map((t) => t.title), ['a']);
  assert.deepEqual(activeTemp(s, '2026-12-25').map((t) => t.title), ['c']);
  assert.deepEqual(activeTemp({}, '2026-12-14'), []);
  assert.deepEqual(recentLog({ log: [{ date: '3' }, { date: '2' }, { date: '1' }] }).map((l) => l.date), ['3', '2']);
  assert.deepEqual(recentLog({}), []);
});
