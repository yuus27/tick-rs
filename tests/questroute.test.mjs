import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuestReqs, compactQuests } from '../server/rs3wiki.js';
import { planRoute } from '../web/src/lib/questroute.js';
import { wrapped, wrappedYears, wrappedText, bigXp } from '../web/src/lib/wrapped.js';

const sp = (s, x, b = 'false') => `<span class="xpreward" data-skill="${s}" data-xp="${x}" data-bonus="${b}">x</span>`;

test('vereiste quests uit de wiki-module', () => {
  const r = parseQuestReqs('["A"] = {},\n["B"] = {"A", "Partial:C", "Misc:Ability to enter [[Morytania]]"},\n["Follows:B"] = {"D"},\n["Full:B"] = {"E"},');
  assert.deepEqual(r.A, { q: [], m: [] });
  assert.deepEqual(r.B, { q: [{ n: 'A' }, { n: 'C', part: 1 }, { n: 'D' }], m: ['Ability to enter Morytania'] });
});

test('quests: XP, keuze-lampen, quest points, deelquests en seizoensquests', () => {
  const q = compactQuests(
    [{ page_name: 'Set' }, { page_name: 'Set: Deel 1' }, { page_name: 'X', official_length: 'Long', requirement_skill_level: ['Magic:15', 'quest points:33'] }],
    [{ page_name: 'X', quest_points: 2, rewards: sp('Magic', '2812.4') + sp('Combat', '18400') + sp('Skill', '10000', 'true') }],
    { X: { q: [], m: [] } }, new Set(['Set: Deel 1']), { X: 'X.png' });
  assert.deepEqual(q.map((x) => x.n), ['Set: Deel 1', 'X']);
  assert.equal(q[0].se, 1);
  assert.deepEqual(q[1], { n: 'X', len: 'Long', qp: 2, xp: { Magic: 2812 }, lv: { Magic: 15 }, ch: [['combat', 18400]], rqp: 33, im: 'X.png' });
});

test('route: alleen wat kan, XP telt door en quests spelen elkaar vrij', () => {
  const quests = [
    { n: 'Start', len: 'Short', qp: 1, xp: { Magic: 15250 }, lv: {} },
    { n: 'Vervolg', len: 'Long', qp: 1, xp: { Agility: 5000 }, lv: { Magic: 35 }, q: [{ n: 'Start' }] },
    { n: 'Te hoog', len: 'Short', qp: 1, xp: { Magic: 9e6 }, lv: { Magic: 90 }, },
    { n: 'QP', len: 'Short', qp: 1, xp: { Magic: 9e6 }, lv: {}, rqp: 50 },
    { n: 'Pasen', len: 'Short', xp: { Cooking: 9e6 }, lv: {}, se: 1 },
    { n: 'Onbekende eisen', len: 'Short', xp: { Cooking: 9e6 }, lv: {}, nr: 1 },
    { n: 'Klaar', len: 'Short', xp: { Cooking: 9e6 }, lv: {} },
  ];
  const r = planRoute(quests, { skills: [{ name: 'Magic', level: 28, xp: 11088 }, { name: 'Agility', level: 25, xp: 8397 }], qp: 10, statusOf: (n) => (n === 'Klaar' ? 'done' : 'none') });
  assert.deepEqual(r.route.map((x) => x.n), ['Start', 'Vervolg']);
  assert.deepEqual([r.route[0].now, r.route[1].now, r.ready], [true, false, 1]);
  assert.deepEqual(r.route[0].jumps[0], { skill: 'Magic', xp: 15250, from: 28, to: 36 });
  assert.deepEqual(r.qp, [10, 12]);
});

test('wrapped: telt op, vindt de beste dag en laat lege dagen staan', () => {
  const at = (d, h = 12) => new Date(2026, 11, d, h).getTime();
  const h = [
    { start: at(20), end: at(20, 14), xp: 900, levels: 17, skills: [{ skill: 'Prayer', xp: 900, from: 56, to: 73 }] },
    { start: at(20, 9), end: at(20, 10), xp: 100, levels: 1, skills: [{ skill: 'Prayer', xp: 100, from: 55, to: 56 }] },
    { start: at(18), end: at(18, 13), xp: 50, levels: 0, skills: [{ skill: 'Mining', xp: 50, from: 5, to: 5 }], quests: ['A'] },
    { start: new Date(2025, 5, 1).getTime(), end: new Date(2025, 5, 1, 1).getTime(), xp: 5, levels: 0, skills: [] },
  ];
  assert.deepEqual(wrappedYears(h), [2026, 2025]);
  const w = wrapped(h, 2026);
  assert.deepEqual([w.xp, w.levels, w.days, w.sessions, w.quests, w.ms], [1050, 18, 2, 3, 1, 4 * 36e5]);
  assert.deepEqual(w.bars.map((b) => b.xp), [50, 0, 1000]);
  assert.deepEqual([w.best.jump.from, w.best.jump.to], [55, 73]);
  assert.match(wrappedText(w), /zondag 20 december ging Prayer van 55 naar 73/);
  assert.equal(wrapped(h, 2024), null);
  assert.equal(bigXp(3210034), '3,2 miljoen XP');
});

test('route: XP in je zwakste skill gaat voor XP in je sterkste', () => {
  const quests = [{ n: 'Sterk', len: 'Short', xp: { Necromancy: 20000 }, lv: {} }, { n: 'Zwak', len: 'Long', xp: { Magic: 15250 }, lv: {} }];
  const r = planRoute(quests, { skills: [{ name: 'Necromancy', level: 74, xp: 1115459 }, { name: 'Magic', level: 28, xp: 11088 }], qp: 0, statusOf: () => 'none' });
  assert.equal(r.route[0].n, 'Zwak');
});
