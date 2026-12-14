// AI-koppeling: rechten per onderwerp (met migratie), wijzigingen toepassen en terugdraaien, en de JSON-import
import test from 'node:test';
import assert from 'node:assert/strict';
import { permsFrom, AI_TOPICS, TOOL_TOPIC } from '../server/shared/aiperms.js';
import { aiOps } from '../web/src/lib/aiops.js';
import { jsonImportOps, kindOfFile } from '../web/src/lib/backupImport.js';

const run = (ops, state) => { const s = structuredClone(state); for (const [k, fn] of ops) s[k] = fn(s[k]); return s; };

test('migratie: de oude schakelaar "AI mag toevoegen" wordt alles aan of alles uit', () => {
  assert.ok(Object.values(permsFrom({ write: true })).every((v) => v === true));
  assert.ok(Object.values(permsFrom({ write: false })).every((v) => v === false));
  assert.ok(Object.values(permsFrom({})).every((v) => v === false));
  const p = permsFrom({ write: true, perms: { goals: true, onbekend: true } });
  assert.equal(p.goals, true);
  assert.equal(p.pins, false, 'nieuwe perms gaan voor de oude schakelaar');
  assert.ok(!('onbekend' in p));
  assert.deepEqual(Object.keys(p).sort(), AI_TOPICS.map(([k]) => k).sort());
});

test('elke schrijf-tool hoort bij een onderwerp', () => {
  const topics = new Set(AI_TOPICS.map(([k]) => k));
  for (const [tool, t] of Object.entries(TOOL_TOPIC)) assert.ok(topics.has(t), `${tool} → ${t}`);
  assert.equal(Object.keys(TOOL_TOPIC).length, 15);
});

test('AI-wijzigingen: toepassen en daarna terugdraaien geeft de oude stand', () => {
  const start = {
    goals: [{ id: 'a', type: 'quest', title: 'A' }],
    watchlist: { rs3: [] }, journal: [], pathway: {}, pins: { rs3: [] }, rs3log: { 'rs3:x': { achDone: ['Oud'] } }, lodestones: {},
    sessions: { active: null, history: [] },
    wealth: { 'rs3:x': { cash: 1000, cashAt: 1, adj: [], holdings: [{ id: 5, name: 'Rune bar', qty: 2 }], hist: [] } },
  };
  const evs = [
    { key: 'goals', game: 'rs3', value: { id: 'g', type: 'quest', title: 'Nieuw' } },
    { key: 'goals', game: 'rs3', value: { op: 'complete', id: 'a', doneAt: 5 } },
    { key: 'goals', game: 'rs3', value: { op: 'remove', id: 'a', goal: start.goals[0], index: 0 } },
    { key: 'watchlist', game: 'rs3', value: { id: 9, name: 'Rune bar' } },
    { key: 'journal', game: 'rs3', value: { id: 'j1', name: 'Rune bar' } },
    { key: 'pathway', game: 'rs3', value: { pk: 'rs3:x|g', stepId: 's1' } },
    { key: 'pins', game: 'rs3', value: { id: 'p1', name: 'Pin' } },
    { key: 'rs3log', game: 'rs3', value: { acct: 'rs3:x', field: 'achDone', names: ['Nieuw'] } },
    { key: 'lodestones', game: 'rs3', value: { acct: 'rs3:x', ids: [1, 2], prev: null } },
    { key: 'wealth', game: 'rs3', value: { op: 'cash', acct: 'rs3:x', cash: 5000, cashAt: 9, prev: { cash: 1000, cashAt: 1 } } },
    { key: 'wealth', game: 'rs3', value: { op: 'hold', acct: 'rs3:x', id: 5, name: 'Rune bar', qty: 10, prev: 2 } },
    { key: 'sessions', game: 'rs3', value: { op: 'start', active: { startedAt: 7, game: 'rs3' } } },
  ];
  for (const ev of evs) {
    const ops = aiOps(ev);
    assert.ok(ops, `geen ops voor ${ev.key}/${ev.value.op || 'add'}`);
    const after = run(ops.apply, start);
    assert.notDeepEqual(after, start, `${ev.key} veranderde niets`);
    const back = run(ops.undo, after);
    // Afvinken + terugdraaien laat soms lege velden achter; vergelijk wat ertoe doet
    assert.deepEqual(JSON.parse(JSON.stringify(back)), JSON.parse(JSON.stringify(start)), `${ev.key}/${ev.value.op || 'add'} niet goed teruggedraaid`);
  }
  assert.equal(aiOps({ key: 'onbekend', value: {} }), null);
});

test('JSON-import: doelen samenvoegen, de rest vervangen, en geen vreemde bestanden', () => {
  const ops = jsonImportOps({ goals: [{ id: 'b', title: 'B' }, { id: 'a', title: 'A2' }], journal: [{ id: 1 }], settings: { rs3Name: 'X' } });
  const s = run(ops, { goals: [{ id: 'a', title: 'A' }, { id: 'c', title: 'C' }], journal: [{ id: 0 }], settings: { game: 'rs3' } });
  assert.deepEqual(s.goals.map((g) => g.id).sort(), ['a', 'b', 'c']);
  assert.equal(s.goals.find((g) => g.id === 'a').title, 'A2');
  assert.deepEqual(s.journal, [{ id: 1 }]);
  assert.deepEqual(s.settings, { game: 'rs3', rs3Name: 'X' });
  assert.throws(() => jsonImportOps({ foo: 1 }), /geen tick/);
  assert.throws(() => jsonImportOps([1, 2]), /geen tick/);
  assert.equal(kindOfFile({ name: 'tick-backup-2026-12-01.json' }), 'json');
  assert.equal(kindOfFile({ name: 'tick-2026-12-01.db' }), 'db');
  assert.equal(kindOfFile({ name: 'foto.png' }), null);
});
