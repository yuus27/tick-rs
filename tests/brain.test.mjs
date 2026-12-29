// Het brein: één volgorde voor alle pagina's, voor elke speelstijl
import test from 'node:test';
import assert from 'node:assert/strict';
import { rank, playstyle, goalNeeds, tuneAdvice } from '../web/src/lib/brain.js';
import { opensOf, planRoute } from '../web/src/lib/questroute.js';
import { ladder } from '../web/src/lib/bosses.js';
import { bossBoard, nextOf } from '../web/src/lib/bossboard.js';
import { ideas, daysOnTop, dayKey } from '../web/src/lib/home.js';
import { dayPlan } from '../web/src/lib/dayplan.js';
import { wallLead, wallTitle } from '../web/src/lib/today.js';

const NOW = new Date(2026, 11, 29, 20).getTime(), DAY = 864e5, none = { levels: [], quests: [], qp: 0 };
const quests = [{ n: 'Kort', len: 'Short', xp: { Fishing: 2437 }, lv: {} }, { n: 'Hearts of Sanguine', len: 'Medium', xp: { Magic: 500 }, lv: {} }, { n: 'Ver', len: 'Long', xp: {}, lv: {}, q: [{ n: 'Hearts of Sanguine' }] }];
const statusOf = () => 'none';
const track = { skill: 'Strength', cur: 61, have: 302288, start: 70, score: 1, list: [{ level: 70, type: 'boss', title: 'General Graardor', key: 'graardor' }] };
const x = (key, extra = {}) => ({ b: { key, n: key }, status: 'open', skills: [], quests: [], miss: [], kills: 0, ...extra });
const boss = (v = 'ready') => ({ ok: true, x: x('kril'), a: { verdict: v, no: [], soft: [], checks: [], hit: null } });
const money = { name: 'Making urns', profit: 7e6, status: 'ok', category: 'Crafting', real: { gp: 7e6, cost: 9e5, share: 0.02, hours: 1, state: 'ok' } };
const route = planRoute(quests, { skills: [{ name: 'Fishing', level: 25, xp: 8000 }, { name: 'Magic', level: 28, xp: 11088 }, { name: 'Necromancy', level: 60, xp: 273742 }], qp: 0, statusOf });
const base = { route: route.route, quests, missing: route.missing, tracks: [track], boss: boss(), money: [money], levels: { Strength: 61, Fishing: 25 }, xp: { Strength: 302288 }, now: NOW, onTop: daysOnTop };

test('een quest weet welke quests en bosses op hem wachten', () => {
  const o = opensOf(quests, statusOf).get('Hearts of Sanguine');
  assert.deepEqual([o.opens, o.gates, o.direct], [1, ['Silverquill'], 1]);
  assert.equal(route.route[0].n, 'Hearts of Sanguine'); // opent een boss, dus gaat voor een beetje XP
  assert.deepEqual(planRoute(quests, { skills: [], qp: 0, statusOf }).route.flatMap((q) => q.gates), []); // een beginner hoort niets over bosses die nog ver weg zijn
  assert.equal(planRoute(quests, { skills: [], qp: 0, statusOf, mode: 'kort' }).route[0].n, 'Kort'); // je eigen volgorde blijft werken
});
test('dezelfde invoer geeft hetzelfde antwoord, met bij elke stap een reden', () => {
  const a = rank(base), b = rank(base);
  assert.deepEqual(a.order.map((o) => [o.id, o.score]), b.order.map((o) => [o.id, o.score]));
  assert.deepEqual(new Set(a.order.map((o) => o.kind)), new Set(['quest', 'skill', 'boss', 'money']));
  assert.ok(a.order.every((o) => o.why.length && o.title));
});
test('een goal trekt alles mee wat ervoor nodig is', () => {
  const g = { id: 'g', game: 'rs3', type: 'plan', title: 'Versla General Graardor', steps: [{ skill: 'Strength', level: 70 }] };
  const n = goalNeeds([g], { levels: { Strength: 61 } });
  assert.equal(n.skills.get('Strength').level, 70);
  const r = rank({ ...base, goals: [g] });
  assert.ok(r.of('skill').score > rank(base).of('skill').score); assert.equal(r.of('skill').goal.id, 'g'); assert.match(r.of('skill').why.at(-1), /Graardor/);
  // via via: een quest-goal heeft de quests ervoor nodig
  assert.ok(goalNeeds([{ game: 'rs3', type: 'quest', title: 'Ver' }], { quests, missing: { Ver: { ...none, quests: ['Hearts of Sanguine'] }, 'Hearts of Sanguine': none } }).quests.has('Hearts of Sanguine'));
  assert.equal(goalNeeds([{ ...g, doneAt: 1 }], {}).skills.size, 0);
});
test('je speelstijl duwt, en een nieuwe speler krijgt geen gok', () => {
  assert.equal(playstyle({ hist: [], now: NOW }).main, null);
  const h = (i, o) => ({ start: NOW - i * DAY - 36e5, end: NOW - i * DAY, skills: [], ...o });
  const skiller = playstyle({ hist: [1, 2, 3, 4, 5, 6].map((i) => h(i, { skills: [{ skill: 'Mining', xp: 9 }] })), now: NOW });
  assert.equal(skiller.main, 'skill'); assert.ok(skiller.skill > 1 && skiller.boss < 1);
  const pvm = [1, 2, 3, 4, 5, 6].map((i) => h(i, {})), st = playstyle({ hist: pvm, kills: pvm.map((p) => ({ t: p.start + 5 })), now: NOW });
  assert.equal(st.main, 'boss');
  assert.equal(rank({ ...base, style: st }).next.kind, 'boss');
});
test('de eerste quest is altijd de eerste van je quest route, ook als een goal bij een latere hoort', () => {
  const later = base.route.filter((q) => q.now)[1]; assert.ok(later);
  assert.equal(rank({ ...base, goals: [{ id: 'q', game: 'rs3', type: 'quest', title: later.n }] }).of('quest').title, base.route[0].n);
});
test('"niet vandaag" en dagen achter elkaar bovenaan tellen overal mee', () => {
  const top = rank(base).next.id;
  assert.notEqual(rank({ ...base, skip: [top] }).next.id, top);
  assert.notEqual(rank({ ...base, history: Object.fromEntries([1, 2, 3].map((i) => [dayKey(NOW - i * DAY), top])) }).next.id, top);
});
test('Overview en het plan voor vandaag beginnen met dezelfde stap als het brein', () => {
  for (const extra of [{}, { goals: [{ id: 'g', game: 'rs3', type: 'skill', skill: 'Strength', level: 70 }] }, { boss: null }, { boss: boss('almost') }, { tracks: [], money: [] }]) {
    const brain = rank({ ...base, ...extra }), views = { Strength: { name: 'Strength', shown: 61, prog: 0.1, toNext: 30000, xp: 302288 }, Hunter: { name: 'Hunter', shown: 95, prog: 0.99, toNext: 90, xp: 8e6 } };
    const o = ideas({ game: 'rs3', now: NOW, views, bosses: brain.of('boss') ? [brain.of('boss').boss.x] : null, judge: () => brain.of('boss').boss.a, brain, day: { days: 2, label: 'x', top: { skill: 'Hunter', xp: 5000, from: 94, to: 95 }, end: NOW - 2 * DAY } });
    assert.equal(o[0].id, brain.next.id);
    const p = dayPlan({ quest: brain.of('quest')?.quest, skill: brain.of('skill'), money: extra.money || [money], next: brain.of('boss')?.boss || null, order: brain.order.map((k) => k.kind) });
    assert.equal(p.steps[0].kind, brain.next.kind);
  }
});
test('Play now: wat het brein kiest staat vooraan, en bosses die je niet aankunt vallen weg', () => {
  const brain = rank(base), it = (o) => ({ score: 50, reasons: [], ...o });
  const adv = { ready: true, quests: [it({ questTitle: 'Kort', score: 90 }), it({ questTitle: brain.of('quest').title })], train: [it({ skill: 'Mining', score: 80 }), it({ skill: 'Strength' })], money: [it({ title: 'Killing Zemouregal & Vorkath', score: 99 }), it({ title: 'Making urns' })], runs: [] };
  const t = tuneAdvice(adv, brain, new Set(['zemou']));
  assert.equal(t.quests[0].questTitle, brain.of('quest').title); assert.equal(t.train[0].skill, 'Strength');
  assert.deepEqual(t.money.map((m) => m.title), ['Making urns']);
  const leeg = tuneAdvice({ ready: true, quests: [], train: [], money: [], runs: [] }, brain);
  assert.deepEqual([leeg.quests[0].questTitle, leeg.train[0].skill, leeg.money[0].title], [brain.of('quest').title, 'Strength', 'Making urns']); // kent de adviseur hem niet, dan komt hij erbij
  assert.equal(tuneAdvice(adv, null), adv);
});
test("een zwaardere kill duwt K'ril niet van je lijst: wat ruim kan gaat voor wat krap is", () => {
  const all = Object.fromEntries(['Attack', 'Strength', 'Defence', 'Ranged', 'Magic', 'Prayer', 'Constitution', 'Agility'].map((s) => [s, 72]));
  const l = ladder({ levels: all, questDone: () => true, tally: [{ name: 'Arch-Glacor', n: 1 }] }).list;
  const v = { kril: 'ready', jad: 'almost' }, judge = (y) => ({ verdict: v[y.b.key] || 'no', no: v[y.b.key] ? [] : [{ id: 'weapon', gear: true, need: 90 }], soft: [], checks: [] });
  assert.equal(nextOf(l, bossBoard(l, judge)).x.b.key, 'kril');
});
test('op Goals horen de kop en het beeld bij hetzelfde goal', () => {
  const rows = [{ id: 'q', type: 'quest', title: 'A', known: true, ready: true, prog: 1 }, { id: 's', type: 'skill', title: 'B', prog: 0.4 }], name = (r) => r.title;
  assert.equal(wallLead(rows).id, 'q'); assert.match(wallTitle(rows, name), /^A/);
  assert.equal(wallLead(rows, 's').id, 's'); assert.match(wallTitle(rows, name, wallLead(rows, 's')), /B/);
  assert.equal(wallLead([]), null);
});
