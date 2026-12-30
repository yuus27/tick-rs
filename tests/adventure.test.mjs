import test from 'node:test';
import assert from 'node:assert/strict';
import { ownedBest, weaponSlots, nextSet, setCost, setImage } from '../web/src/lib/gearset.js';
import { hallOf, missingLine, lastRun, questGain, questsForBoss, tileOf } from '../web/src/lib/hall.js';

const it = (n, s, t, o = {}) => ({ n, s, t, d: o.d || 0, c: 'melee', ty: 'Power armour', price: o.p ?? null, cost: o.p ?? null, make: o.make || [], missing: o.miss || [], score: t * 1e4, ar: 0, lp: 0 });
test('gear: het plaatje van de set volgt uit het bodystuk', () => {
  assert.equal(setImage('Deathwarden robe top (tier 70)'), 'Deathwarden robe armour (tier 70) equipped (male).png');
  assert.equal(setImage('Bandos chestplate'), 'Bandos armour equipped (male).png');
  assert.equal(setImage('Rune chainbody'), 'Rune armour (light) equipped (male).png');
  assert.equal(setImage('Bane platebody + 2'), 'Bane armour equipped (male).png');
  assert.equal(setImage('Mystic robe top'), 'Mystic robe armour equipped (male).png');
  assert.equal(setImage('Achto Tempest body'), 'Achto Tempest armour equipped.png');
  assert.equal(setImage('High Armour of Hanto cuirass'), 'High Armour of Hanto equipped.png');
  assert.equal(setImage(undefined), null);
});
test('gear: volgende set slaat kleine plusjes over en houdt stukken bij elkaar', () => {
  const at = Object.fromEntries(['head', 'torso', 'legs', 'hands', 'feet'].map((k) => [k, { t: 70 }]));
  const l = [it('Bane helm + 1', 'head', 76), it('Torva helm', 'head', 80, { p: 9 }), it('Goedkoop helm', 'head', 80, { p: 1 }), it('Torva body', 'torso', 80, { p: 5 }), it('Torva legs', 'legs', 80, { p: 5 }), it('Zwaard', 'mh', 80, { p: 3 }), it('Zwaard 90', 'mh', 90)];
  const s = nextSet(l, at, 'melee');
  assert.equal(s.tier, 80); assert.equal(s.items.head.n, 'Torva helm'); assert.equal(s.items.mh.n, 'Zwaard'); assert.equal(s.items.hands, undefined);
  assert.equal(nextSet([], at, 'melee'), null);
});
test('gear: kosten alleen als alles een prijs heeft, eisen samengevoegd', () => {
  const a = it('A', 'head', 80, { p: 5, miss: [{ skill: 'Defence', level: 80 }] }), b = it('B', 'legs', 80, { p: 7, miss: [{ skill: 'Defence', level: 75 }, { quest: 'Q' }] });
  const c = setCost([a, b], { Defence: 70 });
  assert.equal(c.buy, 12); assert.equal(c.make, null); assert.deepEqual(c.need, [{ skill: 'Defence', level: 80, have: 70 }]); assert.deepEqual(c.quests, ['Q']);
  assert.equal(setCost([a, it('C', 'feet', 80)]).buy, null);
});
test('gear: wapens en eigen gear', () => {
  assert.deepEqual(weaponSlots({ '2h': { d: 10 }, mh: { d: 8 }, ohw: { d: 6 } }), ['mh', 'ohw']);
  assert.deepEqual(weaponSlots({ '2h': { d: 20 }, mh: { d: 8 }, ohw: { d: 6 } }), ['2h']);
  assert.deepEqual(weaponSlots({ mh: { d: 8 }, oh: {} }), ['mh', 'oh']);
  assert.deepEqual(weaponSlots({}), []);
  const items = [{ n: 'X', s: 'head', c: 'melee', t: 50, ty: 'Tank armour', b: [0, 0, 0, 0], ar: 1, lp: 0 }];
  assert.equal(ownedBest(items, 'melee', new Set(['X']), () => true).head.n, 'X'); assert.deepEqual(ownedBest(items, 'melee', new Set(['X']), () => false), {});
});
const B = (key, status, kills, o = {}) => ({ b: { key, n: key }, status, kills, miss: o.miss || [], skills: o.skills || [], quests: o.quests || [], immune: false });
test('pvm: zaal, volgende boss en laatste reeks', () => {
  const h = hallOf({ next: null, list: [B('a', 'done', 1), B('b', 'done', 100), B('c', 'locked', 0, { miss: ['x', 'y'] }), B('d', 'locked', 0, { miss: ['x'], skills: [{ s: 'Strength', l: 70, have: 32, ok: false }] })] });
  assert.deepEqual(h.stand.map((x) => x.b.key), ['b', 'a']); assert.equal(h.stand[0].size, 100); assert.equal(h.kills, 101); assert.equal(h.next.b.key, 'd');
  assert.equal(missingLine(h.next), 'Je mist Strength 70, je hebt 32.');
  const H = 36e5, r = lastRun([{ boss: 'a', name: 'A', n: 3, t: 0 }, { boss: 'a', name: 'A', n: 4, t: 5 * H }, { boss: 'b', name: 'B', n: 2, t: 6 * H }]);
  assert.equal(r.n, 6); assert.deepEqual(r.names, ['A', 'B']); assert.equal(lastRun([]), null);
});
test('quests: winst en quests voor een boss', () => {
  assert.equal(questGain({ jumps: [{ skill: 'Magic', from: 28, to: 36, xp: 1 }] }), 'Magic 28 naar 36'); assert.equal(questGain({ qp: 1 }), '1 quest point');
  const none = { levels: [], quests: [], qp: 0 }, quests = [{ n: 'Eis', xp: {} }, { n: 'Voor', xp: {} }, { n: 'Str', xp: { Strength: 500 } }, { n: 'Los', xp: { Magic: 1 } }];
  const l = questsForBoss(B('d', 'locked', 0, { quests: [{ q: 'Eis', ok: false }], skills: [{ s: 'Strength', ok: false }] }), quests, { Eis: { ...none, quests: ['Voor'] }, Voor: none, Str: none, Los: none });
  assert.deepEqual(l.map((q) => q.n), ['Voor', 'Eis', 'Str']);
  assert.equal(tileOf(0, 3), 'a'); assert.equal(tileOf(3, 10), 'w'); assert.equal(tileOf(3, 4), '');
});
