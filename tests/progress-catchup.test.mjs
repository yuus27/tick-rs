// Progressie: XP uit een periode zonder metingen niet zomaar op "vandaag" zetten
import test from 'node:test';
import assert from 'node:assert/strict';
import { anchorTimeline, logAnchors, compare, gainBetween } from '../web/src/lib/progress.js';
import { xpFor } from '../web/src/lib/xp.js';

const T = (s) => new Date(s).getTime();
const X = (l) => xpFor(l, 'Smithing');
// Maandagavond gemeten, daarna stond tick. uit tot donderdagochtend
const tl0 = [
  { t: T('2026-12-07T20:00:00'), xp: { Smithing: X(50), Mining: 1_000_000 } },
  { t: T('2026-12-10T10:00:00'), xp: { Smithing: X(56), Mining: 1_200_000 } },
];
const LOG = [
  { type: 'levelup', date: '2026-12-08T19:00:00', text: 'Levelled up Smithing.', details: 'I levelled my Smithing skill, I am now level 53.' },
  { type: 'levelup', date: '2026-12-09T21:00:00', text: 'Levelled up Smithing.', details: 'I levelled my Smithing skill, I am now level 55.' },
  { type: 'item_drop', date: '2026-12-09T22:00:00', text: 'I found a Rune bar.', details: '' },
];

test('level-ups en XP-mijlpalen uit het log worden ankerpunten', () => {
  const a = logAnchors([...LOG, { type: 'xp_milestone', date: '2026-12-09T23:00:00', text: '50000000XP in Prayer', details: 'I now have at least 50000000 experience points in the Prayer skill.' }]);
  assert.deepEqual(a.map((x) => [x.skill, x.xp]), [['Smithing', X(53)], ['Smithing', X(55)], ['Prayer', 50_000_000]]);
});

test('zonder log: de hele inhaalslag staat als gat, en de dag wordt gemarkeerd', () => {
  const tl = anchorTimeline([...tl0]);
  assert.equal(tl.gaps.length, 1);
  assert.equal(tl.gaps[0].total, X(56) - X(50) + 200_000);
  const now = T('2026-12-10T12:00:00');
  const c = compare('day', { tl, game: 'rs3', log: null, sessions: [], now });
  assert.ok(c.catchUp.cur, 'vandaag moet de markering krijgen');
  assert.equal(c.catchUp.cur.xp, X(56) - X(50) + 200_000);
  assert.deepEqual(c.catchUp.cur.skills.sort(), ['Mining', 'Smithing']);
});

test('met level-ups: de XP komt op de juiste dagen, alleen de rest blijft gemarkeerd', () => {
  const tl = anchorTimeline([...tl0], LOG);
  assert.equal(tl.length, 4, 'twee extra meetpunten op de level-ups');
  // Dinsdag: tot level 53; woensdag: van 53 naar 55; donderdag: alleen het stuk na 55
  assert.equal(gainBetween(tl, T('2026-12-08T00:00:00'), T('2026-12-09T00:00:00')).per.Smithing, X(53) - X(50));
  assert.equal(gainBetween(tl, T('2026-12-09T00:00:00'), T('2026-12-10T00:00:00')).per.Smithing, X(55) - X(53));
  assert.equal(gainBetween(tl, T('2026-12-10T00:00:00'), T('2026-12-10T12:00:00')).per.Smithing, X(56) - X(55));
  const c = compare('day', { tl, game: 'rs3', log: LOG, sessions: [], now: T('2026-12-10T12:00:00') });
  assert.equal(c.catchUp.cur.xp, X(56) - X(55) + 200_000, 'Mining (geen anker) en Smithing na het laatste anker');
});

test('geen markering als je tick. gewoon elke avond opent (24 uur tussen metingen)', () => {
  const tl = anchorTimeline([
    { t: T('2026-12-09T20:00:00'), xp: { Smithing: X(50) } },
    { t: T('2026-12-10T20:00:00'), xp: { Smithing: X(52) } },
  ]);
  const c = compare('day', { tl, game: 'rs3', log: null, sessions: [], now: T('2026-12-10T21:00:00') });
  assert.equal(c.catchUp.cur, null);
});

test('geen markering als er gewoon regelmatig gemeten is', () => {
  const tl = anchorTimeline([
    { t: T('2026-12-10T08:00:00'), xp: { Smithing: X(50) } },
    { t: T('2026-12-10T11:00:00'), xp: { Smithing: X(52) } },
  ]);
  assert.equal(tl.gaps.length, 0);
  const c = compare('day', { tl, game: 'rs3', log: null, sessions: [], now: T('2026-12-10T12:00:00') });
  assert.equal(c.catchUp.cur, null);
});

test('een dag met inhaal-synchronisatie is geen record en geen "beste dag"', async () => {
  const { records, story } = await import('../web/src/lib/progress.js');
  const tl = anchorTimeline([
    { t: T('2026-12-06T10:00:00'), xp: { Smithing: X(40) } },
    { t: T('2026-12-06T20:00:00'), xp: { Smithing: X(42) } },
    { t: T('2026-12-07T20:00:00'), xp: { Smithing: X(43) } },
    { t: T('2026-12-10T10:00:00'), xp: { Smithing: X(56) } },
  ]);
  const now = T('2026-12-10T12:00:00');
  const rec = records(tl, now);
  assert.notEqual(new Date(rec.day.start).getDate(), 10, 'de dag van de inhaalslag is geen record');
  const c = compare('day', { tl, game: 'rs3', log: null, sessions: [], now });
  const st = story(c, rec);
  assert.doesNotMatch(st.headline, /beste dag/);
  assert.match(st.text, /inhaal-synchronisatie/);
});
