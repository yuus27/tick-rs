// Rekenwerk achter Unlocks en de rondjes op Achievements
import test from 'node:test';
import assert from 'node:assert/strict';
import { unlockTracks, unlockTitle, areaOf, areaRounds, almostAch } from '../web/src/lib/unlocks.js';
import { compactAchievements } from '../server/rs3wiki.js';

const none = { quests: [], qp: 0, levels: [] };
const base = {
  levels: { Thieving: 20, Magic: 28 }, xp: { Thieving: 4472, Magic: 9000 },
  quests: [{ n: 'A' }, { n: 'B' }, { n: 'C' }, { n: 'D' }, { n: 'E', se: 1 }],
  missing: { A: { ...none, levels: [['Thieving', 25, 20]] }, B: { ...none, levels: [['Thieving', 30, 20]] }, C: { ...none, levels: [['Thieving', 30, 20], ['Magic', 40, 28]] }, D: { ...none, levels: [['Magic', 33, 28]], quests: ['A'] }, E: { ...none, levels: [['Magic', 30, 28]] } },
};
test('alleen quests die op één skill wachten tellen als unlock', () => {
  const t = unlockTracks(base);
  assert.deepEqual(t.map((x) => x.skill), ['Thieving']);
  assert.deepEqual(t[0].list.map((x) => [x.title, x.level]), [['A', 25], ['B', 30]]);
  assert.equal(t[0].start, 30);
});
test('money-methodes en bosses gaan mee, maximaal twee methodes per level', () => {
  const m = (name, profit, extra = {}) => ({ status: 'locked', missReq: [{ skill: 'Magic', level: 40 }], missQuests: [], name, title: name, profit, ...extra });
  const t = unlockTracks({ ...base, methods: [m('x', 1e6), m('y', 3e6), m('z', 2e6), m('verlies', -5), m('quest', 9e6, { missQuests: ['Q'] })], bosses: [{ b: { key: 'kbd', name: 'King Black Dragon' }, status: 'locked', skills: [{ s: 'Magic', l: 50, ok: false }], quests: [] }] });
  const magic = t.find((x) => x.skill === 'Magic');
  assert.deepEqual(magic.list.filter((x) => x.type === 'money').map((x) => x.title), ['y', 'z']);
  assert.equal(magic.list.filter((x) => x.type === 'boss').length, 1);
});
test('de titel zegt wat het gekozen level opent', () => {
  const [t] = unlockTracks(base);
  assert.equal(unlockTitle(t, 20), 'Thieving staat nu op 20');
  assert.equal(unlockTitle(t, 22), 'Thieving 22 opent nog niets');
  assert.equal(unlockTitle(t, 25), 'Thieving 25 opent één quest');
  assert.equal(unlockTitle(t, 30), 'Thieving 30 opent twee quests');
});
test('een maxed account heeft geen skills die iets tegenhouden', () => assert.deepEqual(unlockTracks({ levels: { Magic: 99 }, quests: [{ n: 'A' }], missing: { A: { ...none, quests: ['B'] } } }), []));

const ach = (n, c2, status, extra = {}) => ({ n, c1: 'Area Tasks', c2, status, rs: 5, rq: [], ...extra });
test('klusjes worden per plek gebundeld, van makkelijk naar zwaar', () => {
  assert.deepEqual(areaOf({ c1: 'Area Tasks', c2: "Easy Seers' Village" }), { area: "Seers' Village", tier: 1 });
  assert.equal(areaOf({ c1: 'Skills', c2: 'Easy Lumbridge' }), null);
  const r = areaRounds([ach('m', 'Medium Varrock', 'ready'), ach('e', 'Easy Varrock', 'ready'), ach('d', 'Easy Varrock', 'done'), ach('l', 'Easy Falador', 'locked')]);
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].area, r[0].rs, r[0].tasks.map((x) => x.n)], ['Varrock', 10, ['e', 'm']]);
});
test('bijna haalbaar: hooguit drie levels in één skill', () => {
  const s = (l, have) => [{ t: 's', n: 'Agility', l, have, ok: have >= l }];
  const r = almostAch([ach('een', '', 'locked', { rq: s(31, 30) }), ach('ver', '', 'locked', { rq: s(50, 30) }), ach('quest', '', 'locked', { rq: [...s(31, 30), { t: 'q', n: 'Q', ok: false }] })]);
  assert.deepEqual(r.map((x) => x.n), ['een']);
});
test('een afgekapte bronnoot van de wiki komt niet in de tekst', () => {
  const [a] = compactAchievements([{ name: 'T', page_name: 'T', json: JSON.stringify({ description: 'Use the [[stepping stone]] in Shilo village &#91;<span class="fact-text" title="The preceding' }) }], []);
  assert.equal(a.d, 'Use the stepping stone in Shilo village');
});
