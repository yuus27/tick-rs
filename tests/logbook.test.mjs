// Sessions als logboek, Wrapped als verhaal en Titles in groepen
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readLog, eventsIn, sessionTitle, sessionScene, placeEvents, playDays, records, levelsOf } from '../web/src/lib/logbook.js';
import { story, clockOf, climbOf } from '../web/src/lib/story.js';
import { titleGroups, titleFrom } from '../web/src/lib/titles.js';
import { mergeLog } from '../web/src/lib/advlog.js';
import { xpText } from '../web/src/lib/poster.js';
import { ART } from '../server/art.js';

const F = JSON.parse(fs.readFileSync(new URL('./fixtures/logbook.json', import.meta.url)));
const EV = readLog(F.log), H = 36e5, at = (...a) => new Date(2026, ...a).getTime();
const S = (o) => ({ id: 'x', game: 'rs3', start: at(5, 1, 20), end: at(5, 1, 22), xp: 0, skills: [], quests: [], ...o });

test('log lezen: levels, quests, kills, drops en total level', () => {
  const l = readLog([
    { type: 'rs_plog_levelup_count', date: '2026-12-20T10:00:00Z', text: 'Levelled up Prayer.', details: 'I levelled my Prayer skill, I am now level 73.' },
    { type: 'rs_plog_levelup_count', date: '2026-12-20T11:00:00Z', text: '1000 Total levels gained', details: 'x' },
    { type: 'rs_plog_npc_defeat', date: '2026-12-20T09:00:00Z', text: 'I killed  Hermod, the Spirit of War.', details: '' },
    { type: 'rs_plog_npc_defeat', date: '2026-12-20T08:00:00Z', text: 'I killed 5 Kalphite Queens.', details: '' },
    { type: 'rs_plog_quest', date: '2026-12-20T07:00:00Z', text: 'Quest complete: Lost City', details: '' },
    { type: 'rs_plog_quest', date: '2026-12-20T07:00:00Z', text: '70 Quest Points obtained', details: '' },
    { type: 'rs_plog_item_drop', date: '2026-12-20T06:00:00Z', text: "I found Guthan's platebody.", details: '' },
    { type: 'rs_plog_item_drop', date: '2026-12-20T05:00:00Z', text: 'I found a Noxious scythe.', details: '' },
    { date: 'kapot', text: 'x' }, null]);
  assert.deepEqual(l.map((e) => e.text), ['Noxious scythe', "Guthan's platebody", 'Lost City', '5× Kalphite Queen', '1× Hermod', 'Prayer 73', 'Total level 1000']);
  assert.deepEqual(l.filter((e) => e.boss).map((e) => e.boss), ['kq', 'hermod']);
  assert.deepEqual(readLog(null), []);
});

test('elke sessie krijgt een naam en een plek die de server kent', () => {
  const t = F.history.map((s) => { const ev = eventsIn(s, EV); const sc = sessionScene(s, ev); assert.ok(ART[sc.img.slice(9)], sc.key); return sessionTitle(s, ev); });
  assert.equal(t[0], 'Prayer van 56 naar 73');
  assert.ok(t.includes('King Black Dragon en Hermod verslagen') || t.includes('Hermod en King Black Dragon verslagen'));
  assert.ok(t.every((x) => x && !/undefined|NaN|null/.test(x)));
  assert.equal(sessionTitle(S({ xp: 5, skills: [{ skill: 'Mining', xp: 5, from: 99, to: 99 }] })), 'Mining getraind');
  assert.equal(sessionTitle(S({ skills: [{ skill: 'Mining', xp: 5, from: 98, to: 99 }] })), 'Mining 99 gehaald');
  assert.equal(sessionTitle(S({ quests: ['Lost City'] })), 'Lost City uitgespeeld');
  assert.equal(sessionTitle(S({})), 'Even rondgelopen');
});

test('tijdlijn: labels overlappen nooit en blijven binnen beeld, op elke breedte', () => {
  for (const s of F.history) for (const w of [320, 390, 700, 1100, 1500]) {
    const ev = eventsIn(s, EV), { items, rows } = placeEvents(s, ev, w);
    assert.ok(rows <= 3); if (ev.length) assert.ok(items.length, `${s.id} ${w}`);
    const box = items.map((e) => { const b = e.text.length * 9.2 + 72; return [e.right ? e.x - b : e.x, e.right ? e.x : e.x + b, e.lane]; });
    for (const [i, a] of box.entries()) { assert.ok(a[0] >= 0 && a[1] <= w + 0.5); for (const b of box.slice(i + 1)) assert.ok(a[2] !== b[2] || a[1] < b[0] || a[0] > b[1]); }
  }
});

test('dagen: een sessie over middernacht staat op beide dagen', () => {
  const d = playDays([S({ start: at(5, 1, 22), end: at(5, 2, 3) })]);
  assert.equal(d.length, 2); assert.equal(d[0].at, at(5, 2)); assert.equal(d[0].blocks[0].left, 0); assert.ok(Math.abs(d[0].blocks[0].width - 12.5) < 1e-6); assert.ok(Math.abs(d[1].blocks[0].left - 91.6667) < 0.01);
  // Zomertijd gaat in (dag van 23 uur): nog steeds binnen de balk
  for (const x of playDays([S({ start: at(2, 28, 20), end: at(2, 30, 1) })])) assert.ok(x.blocks[0].left >= 0 && x.blocks[0].left + x.blocks[0].width <= 100.001);
  assert.deepEqual(playDays([S({ end: at(5, 1, 20) })]), []);
  const r = Object.fromEntries(records(F.history).map((x) => [x.id, x])); assert.equal(r.xp.v, 907338); assert.equal(r.levels.v, 68); assert.equal(levelsOf(r.levels.s), 68); assert.ok(r.rate.v > 4e5);
  assert.deepEqual(records([S({ end: at(5, 1, 20) })]), []);
});

const clean = (l) => { for (const c of l) assert.ok(!/undefined|NaN|"null"/.test(JSON.stringify(c)), c.id); return l; };
test('Wrapped: het verhaal klopt met de sessies en het log', () => {
  const l = clean(story({ hist: F.history, events: EV, year: 2026, total: 1012, now: at(11, 22) })), g = (id) => l.find((c) => c.id === id);
  assert.deepEqual(l.map((c) => c.id), ['begin', 'xp', 'skill', 'day', 'clock', 'quests', 'bosses', 'type', 'poster']);
  assert.deepEqual([g('begin').from.n, g('begin').from.to], [400, 1012]);
  assert.equal(g('xp').xp, 3210034); assert.ok(Math.abs(g('xp').slices.reduce((a, s) => a + s.part, 0) - 1) < 1e-9); assert.equal(g('xp').slices.length, 8);
  assert.equal(g('skill').skill, 'Necromancy'); assert.deepEqual([g('skill').climb[0][1], g('skill').climb.at(-1)[1]], [5, 74]);
  assert.equal(Math.round(g('day').part * 100), 28); assert.equal(g('day').ups[0].skill, 'Prayer');
  assert.equal(g('quests').names.length, 40); assert.equal(g('bosses').n, 17); assert.equal(g('bosses').list.length, 3);
  assert.ok(Math.abs(g('clock').hours.reduce((a, b) => a + b, 0) - 50.36) < 0.01);
  for (const c of l) assert.ok(ART[c.scene.img.slice(9)], c.id);
});

test('Wrapped werkt voor elk account: één sessie, gemaxt, alleen skillen, geen log', () => {
  const one = clean(story({ hist: [S({ xp: 500, levels: 1, skills: [{ skill: 'Fishing', xp: 500, from: 1, to: 5 }] })], year: 2026, now: at(5, 2) }));
  assert.deepEqual(one.map((c) => c.id), ['begin', 'xp', 'skill', 'type', 'poster']); assert.equal(one[2].climb, null); assert.match(one[3].type, /visser$/);
  const max = clean(story({ hist: Array.from({ length: 40 }, (_, i) => S({ id: i, start: at(2, 1 + i, i % 24), end: at(2, 1 + i, (i % 24) + 2), xp: 1e6, skills: [{ skill: 'Slayer', xp: 1e6, from: 120, to: 120 }] })), year: 2026, now: at(5, 1) }));
  assert.ok(!max.some((c) => c.id === 'quests' || c.id === 'bosses')); assert.equal(max.find((c) => c.id === 'type').type, 'De onvermoeibare Slayer'); assert.ok(!max.at(-1).facts.some(([, x]) => /level/.test(x)));
  assert.equal(story({ hist: [S({})], year: 2026 }), null); assert.equal(story({ hist: [], year: 2026 }), null);
  // Een oud jaar vergelijkt niet met je total level van nu
  assert.equal(story({ hist: F.history, events: EV, year: 2026, total: 2000, now: new Date(2027, 1, 1).getTime() })[0].from, null);
  assert.equal(xpText(3210034), '3,2M XP'); assert.equal(xpText(950562), '950.562 XP');
});

test('uren en levels: hele uren, over middernacht, en alleen omhoog', () => {
  const c = clockOf([S({ start: at(5, 1, 22, 30), end: at(5, 2, 1) })]); assert.deepEqual([c.hours[22], c.hours[23], c.hours[0], c.hours[1]], [0.5, 1, 1, 0]);
  assert.deepEqual(climbOf('Magic', [S({ skills: [{ skill: 'Magic', xp: 1, from: 5, to: 9 }] })], [{ k: 'level', name: 'Magic', n: 7, t: at(5, 1, 21) }]).map((p) => p[1]), [5, 7, 9]);
});

test('titles: vijf groepen, niets kwijt; het log bewaart genoeg voor een jaar', () => {
  const t = [['Quest'], ['Gameplay'], ['Minigames / D&Ds'], ['Holiday / Seasonal'], ["Solomon's General Store"], [''], [undefined]].map(([src]) => ({ src }));
  const g = titleGroups(t); assert.equal(g.reduce((a, x) => a + x.list.length, 0), t.length); assert.deepEqual(g.map((x) => x.list.length), [1, 1, 1, 1, 3]);
  assert.equal(titleFrom({ how: 'Rune Mysteries completed' }), 'Rune Mysteries'); assert.equal(titleFrom({ how: '', src: 'Other' }), 'Other');
  assert.equal(mergeLog([], Array.from({ length: 2500 }, (_, i) => ({ date: new Date(i * H).toISOString(), text: `t${i}` }))).length, 2000);
});
