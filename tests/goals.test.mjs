// Doelen: gehaald of niet, afvinken/heropenen/verwijderen (met terugzetten) en plannen met stappen
import test from 'node:test';
import assert from 'node:assert/strict';
import { goalReached, newlyReached, completeGoal, reopenGoal, removeGoal, restoreGoal, toggleStep, parseSteps, stepDone, openCost, stepsFromPath } from '../web/src/lib/goals.js';
import { xpFor } from '../web/src/lib/xp.js';

const SK = ['Crafting', 'Defence', 'Smithing', 'Herblore'];

test('gehaald: skill, quest, GP, item en plan', () => {
  const xpOf = { Smithing: xpFor(55, 'Smithing') };
  assert.ok(goalReached({ type: 'skill', skill: 'Smithing', level: 55 }, { xpOf }));
  assert.ok(!goalReached({ type: 'skill', skill: 'Smithing', level: 56 }, { xpOf }));
  assert.ok(goalReached({ type: 'quest', title: 'Plague\'s End' }, { questStatus: (t) => (t === 'Plague\'s End' ? 'done' : null) }));
  assert.ok(goalReached({ type: 'gp', amount: 40e6 }, { wealth: { total: 41e6, cashNow: 1e6 } }));
  assert.ok(!goalReached({ type: 'gp', amount: 40e6 }, { wealth: null }));
  assert.ok(goalReached({ type: 'item', itemId: 9 }, { wealth: { cashNow: 5e6 }, priceOf: () => 4e6 }));
  assert.ok(!goalReached({ type: 'item', itemId: 9 }, { wealth: { cashNow: 3e6 }, priceOf: () => 4e6 }));
  const plan = { type: 'plan', steps: [{ id: 'a', text: 'x', done: true }, { id: 'b', skill: 'Crafting', level: 55 }] };
  assert.ok(!goalReached(plan, { levels: { Crafting: 54 } }));
  assert.ok(goalReached(plan, { levels: { Crafting: 55 } }));
  assert.ok(!goalReached({ type: 'plan', steps: [] }, {}));
});

test('alleen open doelen van dit account en spel worden afgevinkt', () => {
  const goals = [
    { id: '1', game: 'rs3', owner: 'rs3:a', type: 'gp', amount: 10 },
    { id: '2', game: 'rs3', owner: 'rs3:b', type: 'gp', amount: 10 },
    { id: '3', game: 'rs3', owner: 'rs3:a', type: 'gp', amount: 10, doneAt: 1 },
    { id: '4', game: 'osrs', owner: 'osrs:a', type: 'gp', amount: 10 },
  ];
  assert.deepEqual(newlyReached(goals, { game: 'rs3', owner: 'rs3:a', wealth: { total: 100 } }).map((g) => g.id), ['1']);
});

test('afvinken, heropenen, verwijderen en terugzetten', () => {
  let list = [{ id: 'a', type: 'quest', title: 'A' }, { id: 'b', type: 'quest', title: 'B' }, { id: 'c', type: 'quest', title: 'C' }];
  const c = completeGoal(list, 'b', 1000, 'ai');
  assert.equal(c.list[1].doneAt, 1000);
  assert.equal(c.list[1].manual, true);
  assert.equal(c.list[1].doneBy, 'ai');
  assert.ok(completeGoal(c.list, 'b').already);
  list = reopenGoal(c.list, 'b');
  assert.equal(list[1].doneAt, undefined);
  assert.equal(list[1].manual, undefined);
  const r = removeGoal(list, 'b');
  assert.deepEqual(r.list.map((g) => g.id), ['a', 'c']);
  assert.deepEqual(restoreGoal(r.list, r.goal, r.index).map((g) => g.id), ['a', 'b', 'c']);
  assert.equal(restoreGoal(list, r.goal, r.index), list, 'niet dubbel terugzetten');
  assert.equal(removeGoal(list, 'x').goal, null);
});

test('plan: stappen uit regels, afvinken en wat er nog nodig is', () => {
  const steps = parseSteps('7x Ensouled cloth\n- 5 x Ensouled thread\n125 Spirit rune\nCrafting 55\nDefence 60 om te dragen\nKili-taak doen', SK);
  assert.deepEqual(steps.map((st) => [st.item ?? st.skill ?? null, st.qty ?? st.level ?? null]), [['Ensouled cloth', 7], ['Ensouled thread', 5], ['Spirit rune', 125], ['Crafting', 55], ['Defence', 60], [null, null]]);
  assert.equal(steps[5].text, 'Kili-taak doen');
  const goal = { id: 'g', type: 'plan', steps };
  const prices = { 'Ensouled cloth': 1000, 'Ensouled thread': 200, 'Spirit rune': 50 };
  assert.deepEqual(openCost(goal, (n) => prices[n] ?? null, {}), { gp: 7000 + 1000 + 6250, unknown: 0 });
  const after = toggleStep([goal], 'g', steps[0].id)[0];
  assert.equal(openCost(after, (n) => prices[n] ?? null, {}).gp, 1000 + 6250);
  assert.ok(stepDone(steps[3], { Crafting: 60 }) && !stepDone(steps[3], { Crafting: 54 }));
});

test('een route als plan: per stap de levels, materialen en kosten', () => {
  const path = { steps: [{ from: 46, to: 50, actions: 100, gp: 12345.6, m: { o: 'Adamant platebody', m: [['Adamant bar', 5]] } }] };
  const [st] = stepsFromPath('Smithing', path);
  assert.equal(st.text, '46–50: 100× Adamant platebody');
  assert.deepEqual(st.items, [['Adamant bar', 500]]);
  assert.equal(st.gp, 12346);
  assert.ok(stepDone(st, { Smithing: 50 }) && !stepDone(st, { Smithing: 49 }));
});
