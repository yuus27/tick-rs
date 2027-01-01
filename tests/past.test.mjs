// Vragen over wanneer je iets deed: de juiste volgorde, de juiste datum, en eerlijk als die er niet is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { noteSeen, climbs, pastEvents } from '../web/src/lib/pastlog.js';
import { setCurGame } from '../web/src/lib/games.js';
import { world } from './ask-world.mjs';
import { xpFor } from '../web/src/lib/xp.js';

const D = 864e5, now = Date.now();
test('gezien: de eerste keer is het beginpunt, daarna krijgt alles een datum', () => {
  const a = noteSeen(null, { quest: ['A', 'B'], ach: [] }, 1000); assert.deepEqual(a.quest, { base: ['A', 'B'], at: [], c: 1000 }); assert.equal(a.ach, undefined);
  assert.equal(noteSeen(a, { quest: ['A', 'B'] }, 2000), null, 'niets nieuw: niets opslaan');
  assert.equal(noteSeen(a, { quest: [] }, 2000), null, 'een lege lijst is een storing');
  const b = noteSeen(a, { quest: ['A', 'B', 'C'] }, 5000); assert.deepEqual(b.quest.at, [['C', 1000, 5000]]);
  const c = noteSeen(b, { quest: ['A', 'B', 'C', ...Array.from({ length: 40 }, (_, i) => `q${i}`)] }, 9000); assert.equal(c.quest.at.length, 1, 'ineens 40 quests is geen speelsessie');
});
test('momentopnames: levels, kills en clues komen eruit, met de tijd ertussen', () => {
  const c = climbs([{ t: 1, xp: { Slayer: xpFor(50, 'Slayer') }, kc: { Zulrah: 3 } }, { t: 9, xp: { Slayer: xpFor(52, 'Slayer') }, kc: { Zulrah: 5, 'Clue Scrolls (hard)': 1, 'Clue Scrolls (all)': 1 } }]);
  assert.deepEqual(c.list.filter((x) => x.k === 'level').map((x) => x.n), [51, 52]); assert.deepEqual(c.list.filter((x) => x.k !== 'level').map((x) => [x.k, x.name, x.n]), [['kill', 'Zulrah', 2], ['clue', 'hard', 1]]); assert.equal(c.trained[0].name, 'Slayer');
});
test('alles samen: dubbel telt één keer, met de preciesste datum', () => {
  const l = pastEvents({ log: [{ k: 'quest', name: 'Lost City', t: now - D }], sessions: [{ start: now - 2 * D, end: now - D + 5, quests: ['Lost City', 'Nature Spirit'], skills: [] }], seen: { quest: { at: [['Nature Spirit', now - 9 * D, now]] } } }).filter((e) => e.k === 'quest');
  assert.deepEqual(l.map((e) => e.name), ['Nature Spirit', 'Lost City']); assert.equal(l.find((e) => e.name === 'Lost City').a, undefined); assert.ok(!l[0].vague);
});
const LOG = [['Nature Spirit', 1], ['The Dig Site', 3], ['Priest in Peril', 40]].map(([name, d]) => ({ k: 'quest', name, t: now - d * D }));
const mk = (ev, over = {}) => world({ me: { app: { log: () => ev, sessions: () => [], past: () => pastEvents({ log: ev, ...over }) } } });
test('vragen: de laatste quests staan op datum, nieuwste eerst', () => {
  const M = mk([...LOG].reverse());
  for (const q of ['wat zijn de laatste questen dat ik heb gedaan?', 'laatste quests', 'last quests i did', 'mijn recente quests', 'in welke volgorde heb ik mijn quests gedaan']) { const r = M.ask(q); assert.equal(r.by, 'log', q); assert.deepEqual(r.rows.map((x) => x.t), ['Nature Spirit', 'The Dig Site', 'Priest in Peril'], q); assert.match(r.rows[0].s, /Gisteren/); }
  assert.equal(M.ask('laatste 2 quests').rows.length, 2); assert.match(M.ask('mijn voorlaatste quest').t, /The Dig Site/); assert.match(M.ask('wat was mijn eerste quest').t, /Priest in Peril/);
  assert.match(M.ask('wanneer deed ik the dig site').t, /3 dagen geleden/); assert.match(M.ask('welke quest deed ik voor nature spirit').t, /The Dig Site/);
  const a = M.ask('wat was mijn laatste quest'), b = M.ask('en daarvoor?', a.ctx); assert.match(b.t, /The Dig Site/); assert.match(M.ask('en daarvoor?', b.ctx).t, /Priest in Peril/);
});
test('vragen: geen datum bekend is een eerlijk antwoord, geen willekeurige lijst', () => {
  const M = mk([]); for (const q of ['wat zijn mijn laatste quests', 'wat was mijn laatste level', 'laatste boss die ik deed', 'wat was mijn laatste drop', 'laatste achievements', 'wat heb ik als laatste gedaan']) { const r = M.ask(q); assert.equal(r.by, 'log', q); assert.equal(r.rows.length, 0, q); assert.ok(r.p[0].length > 20, q); }
});
test('vragen: vooruitkijken blijft vooruitkijken', () => {
  const M = mk(LOG); for (const q of ['welke quest moet ik als eerste doen', 'welke quests kan ik nu doen', 'wanneer haal ik 99 necromancy', 'wanneer ben ik maxed', 'welke quests moet ik nog doen', 'laatste update']) assert.notEqual(M.ask(q).by, 'log', q);
});
test('vragen: ook zonder Adventurer\'s Log, zoals in Old School', () => {
  setCurGame('osrs'); try {
    const M = mk([], { snaps: [{ t: now - 2 * D, xp: { Slayer: xpFor(50, 'Slayer') }, kc: { 'Giant Mole': 3 } }, { t: now - 1.2 * D, xp: { Slayer: xpFor(51, 'Slayer') }, kc: { 'Giant Mole': 7 } }], seen: { quest: { at: [['Nature Spirit', now - 3 * D, now - 2.9 * D]] } } });
    assert.match(M.ask('wat was mijn laatste quest').t, /Nature Spirit/); assert.match(M.ask('wat was mijn laatste level').t, /Slayer 51/); assert.match(M.ask('welke boss heb ik als laatste gekilld').t, /4× Giant Mole/i); assert.match(M.ask('welke skill heb ik als laatste getraind').t, /Slayer/);
  } finally { setCurGame('rs3'); }
});
