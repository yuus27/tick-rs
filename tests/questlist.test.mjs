import test from 'node:test'; import assert from 'node:assert/strict';
import { questRows, filterRows, groupOf, SORTS } from '../web/src/lib/questlist.js';
import { planRoute } from '../web/src/lib/questroute.js';
const Q = [
  { n: 'A', len: 'Short', qp: 1, xp: { Magic: 5000 }, lv: {} }, { n: 'B', len: 'Long', qp: 3, xp: { Herblore: 100 }, lv: {}, q: [{ n: 'A' }] },
  { n: 'C', len: 'Medium', qp: 1, xp: {}, lv: { Magic: 14 }, df: 'Novice' }, { n: 'D', len: 'Medium', qp: 1, xp: {}, lv: { Magic: 40 } },
  { n: 'E', len: 'Short', qp: 1, xp: {}, lv: {}, q: [{ n: 'B' }] }, { n: 'F', len: 'Short', qp: 2, xp: {}, lv: {} }, { n: 'G', len: 'Short', qp: 0, xp: {}, lv: {}, rqp: 50 },
  { n: 'H', len: 'Short', xp: {}, lv: {}, nr: 1 }, { n: 'Kerst', len: 'Short', xp: {}, lv: {}, se: 1 }];
const skills = [{ name: 'Magic', level: 10, xp: 1154 }], statusOf = (n) => (n === 'F' ? 'done' : 'none');
const plan = planRoute(Q, { skills, qp: 2, statusOf, count: 999 });
const rows = questRows({ quests: Q, plan, statusOf, skills, game: 'rs3' }), at = (n) => rows.find((r) => r.q.n === n);

test('elke quest valt in het goede vak', () => {
  assert.deepEqual(Object.fromEntries(rows.map((r) => [r.q.n, r.g])), { A: 'now', B: 'near', C: 'near', D: 'late', E: 'late', F: 'done', G: 'late', H: 'late' });
  assert.equal(groupOf({ levels: [['Magic', 12, 10]], quests: ['A'], qp: 0 }, false, () => true), 'late'); // levels én een quest is meer dan één stap
});
test('levelwinst en wat een quest opent', () => {
  assert.equal(at('A').jumps[0][0], 'Magic'); assert.equal(at('A').jumps[0][1], 10); assert.ok(at('A').jumps[0][2] > 15); assert.deepEqual(at('A').next, ['B']);
});
test('filteren en sorteren', () => {
  const n = (l) => l.map((r) => r.q.n);
  assert.deepEqual(n(filterRows(rows, { skill: 'Herblore' })), ['B']); assert.deepEqual(n(filterRows(rows, { df: 'Novice' })), ['C']); assert.ok(!n(filterRows(rows, { hours: 0.35 })).includes('B'));
  assert.deepEqual(n(filterRows(rows.map((r) => ({ ...r, series: r.q.n === 'D' ? 'Myreque' : '' })), { q: 'myreq' })), ['D']); assert.equal(n([...rows].sort(SORTS.qp))[0], 'B');
  for (const k of Object.keys(SORTS)) assert.equal([...rows].sort(SORTS[k]).length, 8);
});
test('zonder levels zegt tick. niet wat je kunt doen', () => {
  const l = questRows({ quests: Q, plan: null, statusOf, skills: null, game: 'osrs' });
  assert.deepEqual([...new Set(l.map((r) => r.g))].sort(), ['done', 'late']); assert.ok(l.every((r) => !r.miss && !r.jumps.length));
});
