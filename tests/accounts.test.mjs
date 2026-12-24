import test from 'node:test';
import assert from 'node:assert/strict';
import { ACCOUNTS, DATA, account } from './fixtures/accounts.mjs';
import { checkAccount } from '../web/src/lib/accountcheck.js';
import { questPlanFor, bossPlanFor } from '../web/src/lib/rs3plans.js';
import { judgeAch } from '../web/src/lib/rs3ach.js';
import { unlockTracks } from '../web/src/lib/unlocks.js';
import { hallOf } from '../web/src/lib/hall.js';
import { rs3Combat } from '../web/src/lib/xp.js';
import { questStatus } from '../web/src/lib/wiki.js';
import { buildReport, issueUrl, scrub, pageText } from '../web/src/lib/report.js';
import { skillMax } from '../web/src/lib/games.js';

const levelsOf = (p) => Object.fromEntries(p.skills.map((s) => [s.name, s.level]));
const plans = (p, quests = DATA.quests) => {
  const levels = levelsOf(p), questMap = p.quests;
  return { player: p, levels, questMap, quests, questPlan: questMap ? questPlanFor({ player: p, questMap, quests }) : null, bossPlan: bossPlanFor({ player: p, levels, questMap, ach: DATA.ach }) };
};
const clean = (o) => { const s = JSON.stringify(o, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? 'KAPOT' : v)); assert.ok(!/KAPOT/.test(s), 'NaN of oneindig in een plan'); };

for (const [name, make] of Object.entries(ACCOUNTS)) {
  test(`account "${name}": tick. spreekt de bronnen nergens tegen`, () => {
    const c = plans(make());
    assert.deepEqual(checkAccount(c), []);
    clean(c.questPlan); clean(c.bossPlan); clean(hallOf(c.bossPlan));
    const cb = rs3Combat(c.levels); assert.ok(cb >= 3 && cb <= 152, `combat ${cb}`);
    const t = unlockTracks({ quests: DATA.quests, missing: c.questPlan?.missing || {}, bosses: c.bossPlan.list, methods: [], levels: c.levels });
    clean(t);
    for (const x of c.bossPlan.list) if (x.status === 'locked') assert.ok(x.miss.length, `${x.b.key} zit dicht zonder reden`);
    for (const a of judgeAch(DATA.ach, { levels: c.levels, quest: (q) => questStatus(c.questMap, q), syncedIds: c.player.achIds })) assert.ok(a.gap >= 0);
  });
}
test('maxed: alles is klaar, en dat zegt tick. ook', () => {
  const c = plans(ACCOUNTS.maxed());
  assert.equal(c.questPlan.open, 0); assert.equal(c.questPlan.route.length, 0); assert.equal(c.bossPlan.next, null);
  assert.ok(c.bossPlan.done >= c.bossPlan.list.length - 1);
  assert.ok(c.player.skills.every((s) => s.level === skillMax('rs3', s.name)));
});
test('nieuw account krijgt een route en een boss die echt kan', () => {
  const c = plans(ACCOUNTS.nieuw());
  assert.ok(c.questPlan.route.length >= 5); assert.ok(c.questPlan.route[0].now);
  assert.ok(!c.bossPlan.next || !c.bossPlan.next.miss.length);
});
test('de controle ziet de fouten van vroeger', () => {
  const ids = (x) => checkAccount(x).map((r) => r.id);
  const max = plans(ACCOUNTS.maxed());
  // Een quest die uit de game is, of die de bron nog niet kent
  const extra = plans(max.player, [...DATA.quests, { n: "Doric's Quest", qp: 1, xp: { Mining: 1300 }, lv: {} }]);
  assert.ok(ids(extra).includes('quest-open') && ids(extra).includes('quest-unknown'));
  // Achievements niet gelezen: verslagen bosses die open blijven staan
  assert.ok(ids({ ...max, bossPlan: { ...max.bossPlan, list: max.bossPlan.list.map((x) => ({ ...x, status: 'open' })) } }).includes('boss-done'));
  // Verkeerde max of een level dat niet bij de XP hoort
  const p = account({ base: 50 });
  assert.ok(ids({ player: { ...p, skills: p.skills.map((s) => (s.name === 'Mining' ? { ...s, level: 120, xp: 1e8 * 1.1 } : s)) } }).includes('level-max'));
  assert.ok(ids({ player: { ...p, skills: p.skills.map((s) => (s.name === 'Magic' ? { ...s, level: 60 } : s)) } }).includes('level-xp'));
  assert.ok(ids({ player: p, levels: { ...levelsOf(p), Magic: 12 } }).includes('level-app'));
});
test('bericht van "Klopt dit niet?": je naam alleen als jij dat wilt, en geen vermogen', () => {
  const c = plans(ACCOUNTS.maxed()), base = { version: '1.0.0', hash: "#/quests/Doric's%20Quest", game: 'rs3', ui: 'v3', player: c.player, levels: c.levels, questMap: c.questMap, plan: c.questPlan, bosses: c.bossPlan, findings: [{ id: 'x', text: 'Mist iets voor Test Naam' }], text: 'Hoi test_naam', note: 'Klopt niet\nregel 2', rsn: 'Test Naam' };
  const r = buildReport(base);
  assert.match(r, /Pagina: quests\/Doric's Quest/); assert.match(r, /Dit viel tick\. zelf op/); assert.ok(!/test.naam/i.test(r)); assert.match(r, /nog 0 quests open/);
  assert.match(buildReport({ ...base, withName: true }), /RSN: Test Naam/);
  for (const h of ['#/wealth', '', '#/', '#/goals?x=1', '#/settings?deel=look', '#/ge/item']) assert.ok(!/Hoi/.test(buildReport({ ...base, hash: h })), h);
  assert.match(r, /Hoi/);
  const u = issueUrl('é'.repeat(9000), 'Klopt niet\nx'); assert.ok(u.length < 6400); assert.match(u, /title=Klopt%20niet&/);
  assert.equal(scrub('a+b van Test%20Naam', ['Test Naam', '']), 'a+b van (RSN)');
  assert.equal(pageText({ innerText: 'A\n\nA\n  B  c ' }), 'A\nB c');
});
