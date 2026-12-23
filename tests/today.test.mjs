import test from 'node:test';
import assert from 'node:assert/strict';
import { goalScene, wallOrder, wallTitle, planTitle, bossBlock, blockScene, verdict, upsIn, killsIn } from '../web/src/lib/today.js';

const name = (r) => r.title;
const H = 36e5, T = Date.parse('2026-12-20T20:00:00+01:00');
test('goals: elk soort goal heeft een beeld, ook zonder plaatje van de wiki', () => {
  for (const g of [{ type: 'skill', skill: 'Magic' }, { type: 'gp' }, { type: 'item' }, { type: 'quest', title: 'X' }, { type: 'plan', title: 'Versla Vorago' }, { type: 'plan', title: 'Iets', steps: [{ skill: 'Mining' }] }, { type: 'plan', title: 'Iets', steps: [] }]) assert.ok(goalScene(g).img, JSON.stringify(g));
  assert.match(goalScene({ type: 'plan', title: 'Versla Vorago' }).key, /vorago/i);
  assert.match(goalScene({ type: 'quest', title: 'X' }, 'https://x/y.png').img, /y\.png/);
});
test('goals: wat je nu kunt doen staat vooraan, daarna het dichtst bij de finish', () => {
  const rows = [{ id: 1, prog: 0.2 }, { id: 2, prog: 0.9 }, { id: 3, prog: 1, ready: true }];
  assert.deepEqual(wallOrder(rows).map((r) => r.id), [3, 2, 1]);
});
test('goals: de kop zegt alleen iets wat klopt', () => {
  assert.equal(wallTitle([], name), 'Waar wil je naartoe?');
  assert.equal(wallTitle([{ title: '100M', prog: 0.8 }], name), '100M is bijna binnen');
  assert.equal(wallTitle([{ title: 'Versla Vorago', prog: 0.5 }], name), 'Je bent het dichtst bij Vorago');
  // Van een quest waarvan we de eisen niet kennen, zeggen we niet dat hij bijna klaar is
  assert.doesNotMatch(wallTitle([{ title: 'Q', type: 'quest', prog: 0.9 }], name), /bijna/);
  assert.equal(wallTitle([{ title: 'Q', type: 'quest', known: true, ready: true, prog: 1 }], name), 'Q kun je nu doen');
});
test('play now: kop en boss uit je eigen log', () => {
  assert.match(planTitle(3, T), /^Drie dingen voor van/);
  const ev = [{ boss: 'kq', name: 'Kalphite Queen', n: 10, t: T - H }, { boss: 'kq', name: 'Kalphite Queen', n: 20, t: T - 2 * H }, { boss: 'kq', name: 'Kalphite Queen', n: 5, t: T - 30 * H }, { boss: 'kbd', name: 'King Black Dragon', n: 1, t: T - H }];
  const b = bossBlock(ev, T, 45);
  assert.equal(b.boss, 'kq'); assert.equal(b.last, 30); assert.equal(b.exp, 8); // 10 kills in een uur → 45 min
  assert.equal(bossBlock(ev, T + 40 * 24 * H), null);
  assert.equal(bossBlock([ev[0]], T).exp, null);
  for (const k of [b, { kind: 'quest', title: 'X' }, { kind: 'skill', skill: 'Fishing' }, { kind: 'money', title: 'Smithing rune bars' }, { kind: 'ge', title: 'GE' }]) assert.ok(blockScene(k).img);
});
const P = { kind: 'week', cur: 100, curName: 'Deze week', prevName: 'Vorige week', vsShort: 'vorige week' };
const c = (o) => ({ P, cur: 5000, prev: 20000, prevSoFar: 5000, perSkill: [{ skill: 'Slayer', cur: 2000, prev: 1900 }], ...o });
test('progress: één conclusie die bij de cijfers past', () => {
  assert.equal(verdict(c({ cur: 0, perSkill: [] }), {}).head, 'Deze week moet nog beginnen');
  assert.equal(verdict(c({}), { week: { start: 100 } }).head, 'Je beste week tot nu toe');
  assert.equal(verdict(c({ cur: 30000 }), {}).head, 'Je bent vorige week al voorbij');
  assert.equal(verdict(c({ perSkill: [{ skill: 'Slayer', cur: 4000, prev: 100 }] }), {}, { ups: { Slayer: [51, 60] } }).head, 'Dit werd je Slayer-week');
  assert.match(verdict(c({}), {}, { ups: { Slayer: [51, 60] } }).text, /Slayer ging van level 51 naar 60/);
  assert.equal(verdict(c({ prevSoFar: 20000 }), {}).head, 'Een rustige week');
  assert.equal(verdict(c({ prevSoFar: 3000 }), {}).head, 'Je loopt voor op vorige week');
});
test('progress: levels en kills binnen de periode', () => {
  assert.deepEqual(upsIn([{ end: 150, skills: [{ skill: 'Magic', from: 10, to: 12 }] }, { end: 250, skills: [{ skill: 'Magic', from: 12, to: 20 }] }], [{ k: 'level', name: 'Magic', n: 14, t: 180 }], 100, 200), { Magic: [10, 14] });
  assert.equal(killsIn([{ boss: 'a', name: 'A', n: 2, t: 150 }, { boss: 'b', name: 'B', n: 5, t: 160 }, { boss: 'a', name: 'A', n: 9, t: 250 }], 100, 200).key, 'b');
});
