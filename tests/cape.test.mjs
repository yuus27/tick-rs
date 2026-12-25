import test from 'node:test';
import assert from 'node:assert/strict';
import { ACCOUNTS, DATA } from './fixtures/accounts.mjs';
import { judgeAch } from '../web/src/lib/rs3ach.js';
import { questStatus } from '../web/src/lib/wiki.js';
import { capeGoals, mainGoal, nearKills, petShelf, nearbyAch, openedBy, cleanText } from '../web/src/lib/cape.js';
import { capeArt, petArt, setReward } from '../web/src/lib/capeart.js';
import { townAt } from '../web/src/lib/areas.js';
import { planRoute, questHours } from '../web/src/lib/questroute.js';
import { questPlanFor } from '../web/src/lib/rs3plans.js';
import { doneWith } from '../web/src/lib/hall.js';
import { buyList } from '../web/src/lib/rs3cost.js';
import { digSites, digAt } from '../web/src/lib/rs3arch.js';
import { compactAchievements } from '../server/rs3wiki.js';
import { ideas } from '../web/src/lib/home.js';

const judge = (p, asDone = null) => judgeAch(DATA.ach, { levels: Object.fromEntries(p.skills.map((s) => [s.name, s.level])), quest: (t) => (t === asDone ? 'done' : questStatus(p.quests, t)), syncedIds: p.achIds });
const ids = (f) => DATA.ach.filter(f).map((a) => a.id);

test('comp cape: 102 en 89 eisen, en wat uit de game is telt niet mee', () => {
  const g = capeGoals(judge(ACCOUNTS.nieuw()));
  assert.equal(g.comp.total, 102); assert.equal(g.trim.total, 89);
  const row = (o) => ({ page_name: 'X', name: 'X', id: 1, json: JSON.stringify({ description: 'Doe [[iets]].', ...o }) });
  assert.deepEqual(compactAchievements([row({ comp: true, trimmed: true })], [])[0], { n: 'X', p: 'X', id: 1, c1: 'Overig', c2: '', c3: '', rs: 0, d: 'Doe iets.', cc: 1, ct: 1 });
  assert.equal(compactAchievements([row({ active: false })], []).length, 0);
});
test('je grote doel past bij je account', () => {
  const nieuw = mainGoal(capeGoals(judge(ACCOUNTS.nieuw())));
  assert.equal(nieuw.kind, 'set'); assert.equal(nieuw.tier, 0); assert.ok(nieuw.ready >= nieuw.total * 0.9);
  for (const make of Object.values(ACCOUNTS)) { const g = mainGoal(capeGoals(judge(make()))); if (g) { assert.ok(g.left.length > 0); assert.equal(g.done + g.left.length, g.total); } }
  // Alles behalve tien van de trimmed: dan gaat het over de trimmed cape
  const p = ACCOUNTS.maxed(), miss = new Set(ids((a) => a.ct && !a.cc).slice(0, 10)); p.achIds = p.achIds.filter((i) => !miss.has(i));
  const t = mainGoal(capeGoals(judge(p))); assert.equal(t.id, 'trim'); assert.equal(t.left.length, 10); assert.equal(t.done, 79);
  // De helft van de comp cape: dan is dat je doel
  const half = ACCOUNTS.maxed(), c = ids((a) => a.cc); half.achIds = half.achIds.filter((i) => !c.slice(0, 30).includes(i));
  assert.equal(mainGoal(capeGoals(judge(half))).id, 'comp');
  assert.equal(mainGoal(capeGoals(judge(ACCOUNTS.maxed()))), null);
});
test('alle eisen van beide capes hebben een plaatje', () => {
  const l = DATA.ach.filter((a) => (a.cc || a.ct)), zonder = l.filter((a) => !capeArt(a.id)).map((a) => a.n);
  assert.deepEqual(zonder, []); assert.ok(l.every((a) => /\.(png|jpg)$/.test(capeArt(a.id).file)));
  assert.equal(petArt('Tess'), 'Tess pet.png'); assert.equal(petArt('Ahrim Bobblehead'), null); assert.equal(setReward('Lumbridge', 0), "Explorer's ring 1"); assert.equal(setReward('Daemonheim', 2), null);
});
test('bosses waar je bijna bent: nooit een trede die je al hebt', () => {
  const j = judge({ ...ACCOUNTS.gemiddeld(), achIds: ids((a) => /^Defeat TzKal-Zuk\. \(X\/(1|5)\)$/.test(a.d)) });
  const z = nearKills(j, {}, 20).find((x) => x.key === 'zuk'); assert.deepEqual([z.have, z.to, z.left], [5, 10, 5]);
  assert.equal(nearKills(j, { zuk: 8 }, 20).find((x) => x.key === 'zuk').left, 2);
  assert.equal(nearKills(judge(ACCOUNTS.nieuw()), {}).length, 0);
  assert.equal(nearKills(judge(ACCOUNTS.maxed()), {}).length, 0);
});
test('boss pets: meest gedode boss vooraan, eigen vinkjes tellen mee', () => {
  const j = judge(ACCOUNTS.nieuw()), s = petShelf(j, { telos: 50 });
  assert.equal(s.got, 0); assert.equal(s.missing[0].n, 'Tess'); assert.equal(petShelf(j, {}, new Set(['tess'])).got, 1);
  assert.equal(s.missing.find((p) => p.n === 'Little Zuk').key, 'zuk');
});
test('tijdens een quest: wat er in de buurt ligt en wat er vrijkomt', () => {
  assert.equal(townAt({ x: 2677, y: 3087, mapId: -1 }), 'Yanille'); assert.equal(townAt({ x: 100, y: 100 }), null); assert.equal(townAt({ x: 2677, y: 3087, mapId: 5 }), null);
  const j = judge(ACCOUNTS.gemiddeld()), l = nearbyAch(j, 'Yanille');
  assert.ok(l.length > 0 && l.length <= 3); assert.ok(l.every((a) => /Yanille/.test(a.d) && a.status === 'ready'));
  assert.equal(nearbyAch(judge(ACCOUNTS.maxed()), 'Yanille').length, 0);
  const o = openedBy(judge(ACCOUNTS.gemiddeld(), 'The Grand Tree'), 'The Grand Tree').map((a) => a.n);
  assert.ok(o.includes('Falling With Style')); assert.equal(cleanText('Kill 5. (X/5)'), 'Kill 5.');
});
test('quest route op tijd: past erin, en nooit een quest die nog niet kan', () => {
  for (const make of [ACCOUNTS.beginner, ACCOUNTS.gemiddeld, ACCOUNTS.ironman]) for (const hours of [0.5, 1.15, 3.1, 8]) {
    const p = make(), r = questPlanFor({ player: p, questMap: p.quests, quests: DATA.quests, hours, count: 14 });
    assert.ok(r.hours <= hours + 1e-9); assert.ok(r.route.every((q) => questHours(q.len) <= hours));
  }
  assert.equal(planRoute([], { skills: [], qp: 0, statusOf: () => 'none' }).hours, 0);
});
test('in één keer afvinken neemt eerdere quests mee, zonder in een rondje te lopen', () => {
  const l = doneWith('Dragon Slayer', DATA.quests); assert.equal(l[0], 'Dragon Slayer');
  assert.deepEqual(doneWith('A', [{ n: 'A', q: [{ n: 'B' }, { n: 'C', part: 1 }] }, { n: 'B', q: [{ n: 'A' }] }, { n: 'C' }]).sort(), ['A', 'B']);
  assert.deepEqual(doneWith('Bestaat niet', DATA.quests), []);
});
test('invention: de lijst houdt zich aan de GE-limiet', () => {
  const rows = [{ n: 'x', each: 0.5, price: 10, lim: 10 }, { n: 'y', each: 0.2, price: 8, lim: null }];
  assert.deepEqual(buyList(rows, 4).list, [{ n: 'x', q: 8, price: 10 }]);
  const b = buyList(rows, 6); assert.deepEqual(b.list.map((x) => [x.n, x.q]), [['x', 10], ['y', 5]]); assert.equal(b.cost, 140); assert.equal(b.short, false);
  assert.equal(buyList([rows[0]], 6).short, true);
});
test('archaeology: dig sites op level, en de zwaarste plek die je aankunt', () => {
  const s = digSites({ hotspots: [{ n: 'Laag', l: 5, x: 1, d: 'A Dig Site', art: ['q'] }, { n: 'Hoog', l: 40, x: 9, d: 'A Dig Site', art: ['r'] }, { n: 'Material cache (x)', l: 1, x: 24, d: 'B Dig Site', art: [] }, { n: 'B1', l: 2, x: 3, d: 'B Dig Site', art: ['z'] }], artefacts: [{ n: 'Beker', d: 'A Dig Site' }] }, { Beker: { l: 5 } });
  assert.deepEqual(s.map((x) => [x.n, x.l]), [['B', 2], ['A', 5]]); assert.equal(digAt(s[1], 20).n, 'Laag'); assert.equal(digAt(s[1], 1), null); assert.equal(s[1].art.length, 1);
});
test('Overview: de cape en een bijna gehaalde boss doen mee als idee', () => {
  const l = ideas({ game: 'rs3', cape: { id: 'trim', done: 79, total: 89, left: 10, next: 'X' }, near: [{ key: 'vorago', name: 'Vorago', left: 4, have: 1, to: 5, ach: 'Y' }] });
  assert.match(l[0].title, /Nog 10 achievements tot je trimmed cape/); assert.ok(l.some((x) => x.id === 'kills:vorago'));
  assert.ok(!ideas({ game: 'rs3', cape: { left: 0 } }).length);
});
