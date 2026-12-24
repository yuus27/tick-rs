import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as L from '../web/src/lib/live.js';
import { readLog } from '../web/src/lib/logbook.js';
import { dropItem, dropFrom } from '../web/src/lib/advlog.js';
import { bossPlanFor } from '../web/src/lib/rs3plans.js';
import { ladder, RS3_BOSSES, BOSS_TIERS } from '../web/src/lib/bosses.js';
import { collFromLog, assess, BOSS_PREP } from '../web/src/lib/bossprep.js';
import { BOSS_PLACES } from '../server/shared/bossplaces.js';
import { compactMonster } from '../server/rs3wiki.js';
import { GAMES } from '../web/src/lib/games.js';

const T0 = Date.parse('2026-12-23T18:00:00Z'), M = 60e3, H = 60 * M, DAY = 24 * H;
const at = (m) => new Date(T0 + m * M).toISOString();
const kill = (m, n, b) => ({ type: 'rs_plog_npc_defeat', date: at(m), text: `I killed ${n} ${b}.`, details: '' });
const lvl = (m, s, n) => ({ type: 'rs_plog_levelup_count', date: at(m), text: `Levelled up ${s}.`, details: `I levelled my ${s} skill, I am now level ${n}.` });
const ivar = (m) => ({ type: 'rs_plog_item_drop', date: at(m), text: "I found an Ivar's magic skull mask", details: "After defeating Ivar, King of Bones, I found an Ivar's magic skull mask" });
const barrows = (m) => ({ type: 'rs_plog_item_drop', date: at(m), text: "I found Guthan's platebody.", details: "While plundering the Barrows, I looted Guthan's platebody." });
const active = (x = {}) => ({ game: 'rs3', startedAt: T0, snap: { skills: { Slayer: { level: 51, xp: 1000 }, Necromancy: { level: 74, xp: 5000 }, Fishing: { level: 30, xp: 100 } } }, ...x });
const now = (m) => T0 + m * M;

test('drops als bewijs: Ivar en de Barrows schrijven geen kills', () => {
  assert.equal(dropItem(ivar(1)), 'Magic skull mask'); assert.equal(dropFrom(ivar(1)), 'Ivar, King of Bones');
  assert.equal(dropItem(barrows(1)), "Guthan's platebody"); assert.equal(dropFrom(barrows(1)), 'Barrows');
  const F = JSON.parse(fs.readFileSync(new URL('./fixtures/bossprep.json', import.meta.url)));
  const p = bossPlanFor({ player: { skills: [{ name: 'Attack', level: 50 }], activities: [ivar(1), barrows(2)] }, levels: { Attack: 50 }, questMap: {} });
  for (const k of ['ivar', 'barrows']) { const x = p.list.find((y) => y.b.key === k); assert.equal(x.status, 'done', k); assert.equal(x.kills, 0); assert.ok(x.proof); }
  assert.equal(p.done, 2);
  const c = collFromLog([ivar(1), barrows(2)], RS3_BOSSES, F.prep);
  assert.ok(c.has('ivar:Magic skull mask')); assert.ok(c.has("barrows:Guthan's platebody"));
});

test('alle bosses: tier, plek, beeld en tip; volgorde per tier', () => {
  assert.equal(RS3_BOSSES.length, 62); assert.equal(new Set(RS3_BOSSES.map((b) => b.key)).size, 62);
  for (const b of RS3_BOSSES) { assert.ok(BOSS_TIERS[b.t], b.key); assert.ok(BOSS_PREP[b.key]?.tip, b.key); assert.ok(b.img, b.key); if (!['osseous', 'glacor', 'mimic'].includes(b.key)) assert.ok(BOSS_PLACES[b.key], b.key); }
  assert.deepEqual(RS3_BOSSES.map((b) => b.t), RS3_BOSSES.map((b) => b.t).sort());
  // Een groepsboss, skilling boss of uitstapje is nooit "je volgende"
  const all = ladder({ levels: Object.fromEntries(['Attack', 'Strength', 'Ranged', 'Magic', 'Agility', 'Constitution', 'Slayer', 'Dungeoneering', 'Summoning', 'Prayer', 'Defence'].map((s) => [s, 99])), questDone: () => true, manual: RS3_BOSSES.filter((b) => !b.team && !b.skill && !b.side).map((b) => b.key) });
  assert.equal(all.next, null); assert.ok(all.list.some((x) => x.status === 'open'));
});

test('skilling boss: alleen skills, geen gear of vechtstijl', () => {
  const x = ladder({ levels: { Mining: 85, Fishing: 75, Hunter: 20, Woodcutting: 80 }, questDone: () => true }).list.find((y) => y.b.key === 'croesus');
  const a = assess({ x, prep: null, levels: { Mining: 85, Fishing: 75, Hunter: 20, Woodcutting: 80 }, style: 'Melee' });
  assert.deepEqual(a.checks.map((c) => c.st), ['ok', 'ok', 'soft', 'no']); assert.equal(a.verdict, 'no');
});

test('monsterversie: Rise of the Six en Giant Mimic nemen hun eigen cijfers', () => {
  const r = [{ version_anchor: 'Normal', melee_max_hit: 100 }, { version_anchor: 'Rise of the Six', melee_max_hit: 900 }];
  assert.equal(compactMonster(r).hit, 100); assert.equal(compactMonster(r, '^Rise of the Six').hit, 900); assert.equal(compactMonster(r, '^Weg$').hit, 100);
});

test('hartslag: welke skill kreeg XP, en alleen als er iets veranderde', () => {
  const s = (sl, xp, f = 100) => [{ name: 'Slayer', level: sl, xp }, { name: 'Necromancy', level: 74, xp: 5000 }, { name: 'Fishing', level: 30, xp: f }];
  const a = L.pulseOf(active(), s(51, 1000), now(1)); assert.deepEqual(a.pulse, []);
  assert.equal(L.pulseOf(a, s(51, 1000), now(6)), null);
  const b = L.pulseOf(a, s(52, 3000), now(6)); assert.deepEqual(b.pulse, [{ t: now(6), xp: { Slayer: 2000 }, up: { Slayer: [51, 52] } }]);
  assert.equal(L.pulseOf({ startedAt: 1 }, s(1, 1)), null);
});

test('wat doe je nu: boss, drop, skill, quest of nog niets', () => {
  const go = (log, m, x = {}) => L.activityOf({ events: readLog(log), active: active(x), focus: 'Necromancy', now: now(m) });
  assert.deepEqual([go([], 1).kind, go([], 1).name], ['start', 'Necromancy']);
  const kq = [kill(20, 8, 'Kalphite Queens'), kill(30, 10, 'Kalphite Queens'), lvl(31, 'Slayer', 53)];
  assert.deepEqual([go(kq, 35).kind, go(kq, 35).key, go(kq, 35).n], ['boss', 'kq', 18]); // combat XP erbij verandert niets
  assert.equal(go(kq, 70, { pulse: [{ t: now(68), xp: { Necromancy: 9e3 } }] }).name, 'Necromancy'); // al lang geen boss meer
  assert.equal(go(kq, 40, { pulse: [{ t: now(38), xp: { Fishing: 9e3 } }] }).name, 'Fishing'); // iets heel anders
  assert.deepEqual([go([ivar(10)], 12).kind, go([ivar(10)], 12).key], ['drop', 'ivar']);
  const q = [{ type: 'rs_plog_quest', date: at(15), text: 'Quest complete: Lost City', details: '' }];
  assert.equal(go(q, 20).kind, 'quest'); assert.equal(go(q, 80).kind, 'start');
  assert.equal(go([kill(-300, 5, 'Kalphite Queens')], 5).kind, 'start'); // van vóór deze sessie
});

test('wat opent een level: het belangrijkste, en eerlijk als er niets is', () => {
  const ctx = { quests: [{ n: 'Roots', lv: { Slayer: 59, Agility: 55 } }, { n: 'Klaar', lv: { Slayer: 60 } }, { n: 'Gehaald', lv: { Slayer: 54 } }], missing: { Roots: { levels: [['Agility', 55, 25]], quests: [], qp: 0 }, Klaar: { levels: [], quests: [], qp: 0 } }, tasks: [{ n: 'Turoth', l: 55 }], bosses: [] };
  assert.equal(L.levelBand('Slayer', 55, ctx).title, 'Turoth kan nu je task zijn');
  const b = L.levelBand('Slayer', 59, ctx); assert.match(b.title, /Roots komt dichterbij/); assert.match(b.text, /Agility 55/);
  assert.match(L.levelBand('Slayer', 60, ctx).title, /Klaar kun je nu doen/);
  const n = L.levelBand('Slayer', 54, ctx); assert.equal(n.title, 'Nog niets nieuws'); assert.match(n.text, /Op 55 krijg je Turoth/);
  assert.equal(L.levelBand('Constitution', 66, ctx).title, '6.600 life points');
  assert.match(L.levelBand('Prayer', 43, {}).title, /Protect from Melee/);
  assert.match(L.levelBand('Fishing', 99, {}).text, /tier|boss-eis|max/);
  // De eis van de wiki die tick. niet kan nagaan (null) belooft niets
  assert.equal(L.opensAt('Slayer', 59, { quests: ctx.quests, missing: { Roots: null } }).length, 0);
});

test('vers moment: nieuwste level of drop, en daarna weer weg', () => {
  const ev = readLog([lvl(10, 'Slayer', 52), ivar(12)]);
  assert.equal(L.freshMoment({ events: ev, active: active(), now: now(15) }).name, 'Magic skull mask');
  assert.equal(L.freshMoment({ events: ev, active: active(), now: now(60) }), null);
  assert.equal(L.freshMoment({ events: [], active: active({ pulse: [{ t: now(5), xp: { Slayer: 1 }, up: { Slayer: [51, 53] } }] }), now: now(6) }).n, 53);
});

const S = (id, a, b, skills, x = {}) => ({ id, game: 'rs3', start: now(a), end: now(b), xp: skills.reduce((t, s) => t + s.xp, 0), skills, quests: [], ...x });
test('verslag: één sessie en de hele avond', () => {
  const s1 = S('a', 0, 116, [{ skill: 'Slayer', xp: 168750, from: 51, to: 60 }, { skill: 'Necromancy', xp: 91630, from: 74, to: 75 }]), s2 = S('b', 298, 464, [{ skill: 'Necromancy', xp: 92370, from: 75, to: 76 }]);
  const ev = readLog([kill(20, 40, 'Kalphite Queens'), kill(30, 38, 'Kalphite Queens'), ivar(300)]);
  const r = L.reportOf([s1], ev, { value: () => 26000 });
  assert.equal(r.title, '78× Kalphite Queen in 2 uur'); assert.match(r.beats[0].text, /2,03M/); assert.equal(r.levels, 10);
  const e = L.eveningOf([s2, s1, S('oud', -3000, -2900, [])]); assert.deepEqual(e.map((x) => x.id), ['a', 'b']);
  const all = L.reportOf(e, ev); assert.match(all.title, /11 levels erbij/); assert.ok(all.beats.some((b) => b.title === 'Magic skull mask')); assert.ok(all.beats.length <= 5);
  assert.equal(L.freshReport([s2, s1], now(500)).list.length, 2); assert.equal(L.freshReport([s2, s1], now(464) + 9 * H), null); assert.equal(L.freshReport([], 1), null);
  assert.equal(L.reportOf([S('leeg', 0, 5, [])], []), null); // niets gebeurd: geen verslag
});

test('goals ordenen zichzelf, en tick. stelt er een voor', () => {
  const rows = [{ g: { id: 1, type: 'skill', skill: 'Archaeology', createdAt: now(0) - 20 * DAY }, prog: 0.4 }, { g: { id: 2, type: 'skill', skill: 'Necromancy', createdAt: now(0) - 20 * DAY }, prog: 0.5 }, { g: { id: 3, type: 'quest', title: 'Dwarf Cannon', createdAt: now(0) - DAY }, prog: 0 }, { g: { id: 4, type: 'gp', createdAt: 0 }, prog: 0.1 }];
  const hist = [S('a', -100, -10, [{ skill: 'Necromancy', xp: 5000, from: 74, to: 74 }])];
  const r = L.sortGoals(rows, { hist, now: now(0), miss: () => ({ levels: [], quests: [], qp: 0 }) });
  assert.deepEqual(r.active.map((x) => x.g.id), [2, 4, 3]); assert.deepEqual(r.still.map((x) => x.g.id), [1]); assert.ok(r.active[2].ready);
  const live = L.sortGoals(rows, { hist, live: { skills: [{ skill: 'Archaeology', xp: 10 }] }, now: now(0) }); assert.equal(live.active[0].g.id, 1); assert.ok(live.active[0].live);
  assert.equal(L.sortGoals(rows, { hist: [], now: now(0) }).still.length, 0); // geen geschiedenis: niets is "stil"
  const p = L.proposeGoal({ skills: [{ skill: 'Slayer', from: 51, to: 60, xp: 9 }, { skill: 'Necromancy', from: 74, to: 75, xp: 99 }], levels: { Slayer: 60 } });
  assert.deepEqual([p.skill, p.level], ['Slayer', 65]);
  assert.equal(L.proposeGoal({ skills: [{ skill: 'Slayer', from: 51, to: 60 }], levels: { Slayer: 60 }, skip: ['Slayer:65'] }), null);
  assert.equal(L.proposeGoal({ skills: [{ skill: 'Slayer', from: 95, to: 97 }], levels: { Slayer: 97 } }).level, 99);
  assert.equal(L.proposeGoal({ skills: [{ skill: 'Slayer', from: 51, to: 60 }], goals: [{ type: 'skill', skill: 'Slayer' }] }), null);
});

test('GE-tax in RS3: standaard 2%, naar beneden afgerond', () => {
  assert.equal(GAMES.rs3.tax(1000, {}), 20); assert.equal(GAMES.rs3.tax(49, {}), 0); assert.equal(GAMES.rs3.tax(1000, { rs3TaxPct: 0 }), 0);
});
