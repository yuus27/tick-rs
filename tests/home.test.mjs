// Het dynamische Overzicht: ideeën, afwisseling, "sinds je vorige bezoek", seizoenen en licht
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ideas, tiles, nextBoss, daysOnTop, rememberTop, dayKey, updateFor, sinceVisit, sinceLabel, justDone } from '../web/src/lib/home.js';
import { sinceAtOf } from '../web/src/lib/visit.js';
import { seasonOf, SEASONS, routeScene, skillScene, bossScene, questScene, daylight, particlesFor, worldSettings, seasonTint } from '../web/src/lib/world.js';
import { SKILL_PLACES } from '../web/src/lib/places.js';
import { ART } from '../server/art.js';
import { ladder, RS3_BOSSES } from '../web/src/lib/bosses.js';
import { focusSkill } from '../web/src/lib/focus.js';
import * as P from '../web/src/lib/bossprep.js';
import { compare, lastActive } from '../web/src/lib/progress.js';

const NOW = new Date(2026, 11, 22, 14).getTime(), DAY = 864e5;
const v = (name, shown, prog, toNext, xp = 1000) => ({ name, shown, prog, toNext, xp });
const views = Object.fromEntries([v('Prayer', 73, 0.29, 73542), v('Woodcutting', 40, 0.96, 200), v('Crafting', 65, 0.14, 40213), v('Hunter', 1, 0, 83, 0), v('Magic', 28, 0.67, 424)].map((x) => [x.name, x]));
const day = (days) => ({ days, label: days ? `Je speelde ${days} dagen geleden` : 'Vandaag', top: { skill: 'Prayer', xp: 825760, from: 56, to: 73 }, end: NOW - days * DAY });

test('ideeën: elk idee heeft een titel, een reden en een plek; terug na dagen gaat voor', () => {
  const goalRows = [{ g: { id: 'a', type: 'gp', amount: 1e8 }, prog: 0.77, label: '100M wealth', sub: 'Nog 22,65M GP', to: '#/wealth' }, { g: { id: 'b', type: 'skill', skill: 'Prayer' }, prog: 0.5, label: 'Prayer → 80', sub: 'Nog 9 XP', to: '#/skills/Prayer' }];
  const quest = { n: 'Watchtower', im: 'x.png', jumps: [{ skill: 'Magic', from: 28, to: 36 }] };
  const l = ideas({ game: 'rs3', now: NOW, views, day: day(2), goalRows, quest, wealth: { total: 77e6 }, flip: { id: 4, name: 'Coal', profit: 1e5 } });
  assert.equal(l[0].id, 'skill:Prayer'); assert.match(l[0].title, /Verder waar je bleef/);
  assert.equal(l.filter((x) => x.id === 'skill:Prayer').length, 1); // skill-goal en laatste skill zijn samen één idee
  for (const x of l) { assert.ok(x.title && x.why && x.name && x.sub && x.btn && (x.to || x.path) && x.scene, x.id); assert.ok(!/undefined|NaN|null/.test(JSON.stringify(x)), x.id); }
  assert.match(l.find((x) => x.kind === 'quest').title, /^Speel Watchtower$/);
  assert.ok(!ideas({ game: 'rs3', now: NOW, views, goalRows }).some((x) => x.id === 'goal:a')); // geen cash ingevuld: geen GP-idee
  assert.deepEqual(ideas({ game: 'rs3', now: NOW }), []);
  const t = tiles(l); assert.equal(t.length, 4); assert.equal(new Set(t.map((x) => x.id)).size, 4); assert.ok(t.filter((x) => x.kind === 'skill').length <= 2);
});

test('afwisseling: niet vandaag, en wat dagen bovenaan staat zakt', () => {
  const o = { game: 'rs3', now: NOW, views, day: day(2) };
  assert.notEqual(ideas({ ...o, skip: ['skill:Prayer'] })[0].id, 'skill:Prayer');
  const history = { [dayKey(NOW - DAY)]: 'skill:Prayer', [dayKey(NOW - 2 * DAY)]: 'skill:Prayer', [dayKey(NOW)]: 'skill:Prayer' };
  assert.equal(daysOnTop(history, 'skill:Prayer', NOW), 2); // vandaag telt niet mee, anders verspringt het tijdens gebruik
  assert.notEqual(ideas({ ...o, history })[0].id, 'skill:Prayer');
  const h = rememberTop({}, 'x', NOW); assert.equal(rememberTop(h, 'y', NOW), h); assert.equal(rememberTop(h, 'y', NOW + DAY)[dayKey(NOW + DAY)], 'y');
});

test('volgende boss: na je zwaarste kill, met het oordeel van Boss prep', () => {
  const F = JSON.parse(fs.readFileSync(new URL('./fixtures/bossprep.json', import.meta.url)));
  const base = Object.fromEntries(['Attack', 'Strength', 'Defence', 'Constitution', 'Ranged', 'Magic', 'Necromancy', 'Prayer', 'Summoning', 'Agility', 'Slayer', 'Archaeology', 'Dungeoneering', 'Crafting', 'Herblore'].map((s) => [s, 30]));
  const pick = (levels, tally) => { const l = ladder({ levels, questDone: () => true, tally }); return nextBoss(l.list, (x) => P.quickJudge(x, F.prep[x.b.key], levels)); };
  const me = { ...base, Attack: 40, Strength: 31, Defence: 70, Constitution: 64, Ranged: 57, Necromancy: 74, Prayer: 73 };
  const h = pick(me, [{ name: 'Hermod', n: 1 }]);
  assert.equal(h.x.b.t, 1); assert.equal(h.ok, true); assert.notEqual(h.a.verdict, 'almost'); // even zwaar als je zwaarste kill en ruim te doen gaat voor een krappe Jad
  const jad = P.quickJudge(ladder({ levels: me, questDone: () => true, tally: [] }).list.find((x) => x.b.key === 'jad'), F.prep.jad, me);
  assert.equal(jad.verdict, 'almost'); assert.ok(jad.soft.some((r) => r.id === 'lp')); // één klap is genoeg, dus krap
  const i = ideas({ game: 'rs3', now: NOW, bosses: ladder({ levels: me, questDone: () => true, tally: [{ name: 'Hermod', n: 1 }] }).list }).find((x) => x.kind === 'boss');
  assert.ok(i.title && i.why);
  const beg = pick(base, []); assert.equal(beg.ok, false); assert.ok((beg.x.b.t ?? 0) <= 1); // beginner: nog trainen, voor een lichte boss
  assert.notEqual(pick(Object.fromEntries(Object.keys(base).map((s) => [s, 99])), []).a.verdict, 'no');
  assert.equal(nextBoss([]), null);
});

test('game-update: alleen vers als hij nieuw is, met jouw skills en items', () => {
  const u = [{ n: 'Oud', t: NOW - 9 * DAY, text: '' }, { n: 'Nieuw', t: NOW - DAY, text: "Slayer changes and Archers' ring buff" }];
  const r = updateFor({ updates: u, since: NOW - 2 * DAY, goals: [{ type: 'skill', skill: 'Slayer' }, { type: 'skill', skill: 'Magic' }], items: [{ name: "Archers' ring" }], now: NOW });
  assert.equal(r.n, 'Nieuw'); assert.equal(r.fresh, true); assert.deepEqual([r.skills, r.items], [['Slayer'], ["Archers' ring"]]);
  assert.equal(updateFor({ updates: u, since: NOW - 3600e3, now: NOW }).fresh, false);
  assert.equal(updateFor({ updates: [u[0]], now: NOW }), null);
});

test('sinds je vorige bezoek: alleen wat echt veranderde', () => {
  const since = NOW - 2 * DAY;
  const tl = [{ t: since - 5, xp: { Prayer: 100 } }, { t: NOW, xp: { Prayer: 600 } }];
  const l = sinceVisit({ since, now: NOW, tl, wealthHist: [{ t: since - 5, total: 1e6, px: { 1: 100, 2: 50 } }], wnow: { total: 1.2e6, px: { 1: 90, 2: 51 } }, goals: [{ doneAt: NOW - 5 }], updates: [{ t: since - 1 }, { t: NOW - 5 }], drops: [since - 1], names: { 1: 'Ring' } });
  assert.deepEqual(l.map((x) => x.id), ['xp', 'wealth', 'price', 'goals']); assert.equal(l[0].v, 500); assert.equal(Math.round(l[2].v), -10); assert.equal(l[2].text, 'Ring');
  assert.deepEqual(sinceVisit({ since, now: NOW, tl: [tl[0], { t: NOW, xp: { Prayer: 100 } }], wealthHist: [{ t: since - 5, total: 1e6 }], wnow: { total: 1e6, px: {} } }), []);
  assert.deepEqual(sinceVisit({ since: null }), []);
  assert.match(sinceLabel(NOW - DAY, NOW), /^gisteren/);
  // Kort na elkaar heropenen verschuift het vergelijkpunt niet
  assert.equal(sinceAtOf({ lastVisit: NOW - 3600e3, sinceAt: 5 }, NOW), 5); assert.equal(sinceAtOf({ lastVisit: NOW - 5 * 3600e3, sinceAt: 5 }, NOW), NOW - 5 * 3600e3); assert.equal(sinceAtOf({}, NOW), null);
});

test('net klaar: alleen het eerste uur, en niet na een lege sessie', () => {
  const h = { id: 'a', start: NOW - 9e6, end: NOW - 12e5, xp: 907338, levels: 47, skills: [{ skill: 'Prayer', xp: 9, from: 56, to: 73 }], quests: [] };
  const d = justDone([h], NOW); assert.equal(d.dur, '2 uur en 10 minuten'); assert.match(d.why, /47 levels erbij\. Prayer ging van 56 naar 73\./);
  assert.equal(justDone([{ ...h, end: NOW - 2 * 3600e3 }], NOW), null); assert.equal(justDone([{ ...h, xp: 0 }], NOW), null); assert.equal(justDone([], NOW), null);
});

test('seizoenen dekken elke dag van het jaar', () => {
  const at = (m, d) => seasonOf(new Date(2026, m - 1, d));
  assert.deepEqual([at(12, 22), at(12, 26), at(12, 27), at(1, 1), at(1, 2), at(3, 19), at(3, 20), at(6, 21), at(9, 22), at(10, 18), at(10, 31), at(11, 1), at(12, 5), at(12, 6)], ['kerst', 'kerst', 'nieuw', 'nieuw', 'winter', 'winter', 'lente', 'zomer', 'herfst', 'halloween', 'halloween', 'herfst', 'herfst', 'kerst']);
  for (let i = 0; i < 366; i++) assert.ok(SEASONS[seasonOf(new Date(2028, 0, 1 + i))]);
  for (const s of [...Object.keys(SEASONS), null]) for (const sky of [true, false]) assert.ok(!/NaN|undefined/.test(seasonTint(s, sky, true)));
});

test('plekken: elke skill en boss heeft een beeld dat de server kent; binnen sneeuwt het niet', () => {
  for (const s of Object.keys(SKILL_PLACES)) { const x = skillScene(s); assert.ok(ART[x.img.slice(9)], s); if (x.fig) assert.ok(ART[x.fig.slice(9)], s); }
  for (const b of RS3_BOSSES) { const x = bossScene(b.key); assert.ok(ART[x.img.slice(9)] && ART[x.fig.slice(9)], b.key); assert.match(x.accent + x.ground, /^#[0-9a-f]{6}#[0-9a-f]{6}$/); }
  assert.ok(!particlesFor(bossScene('graardor'), 'winter').some(([t]) => t === 'snow')); assert.ok(particlesFor(skillScene('Woodcutting'), 'winter').some(([t]) => t === 'snow')); assert.ok(particlesFor(skillScene('Mining'), 'kerst').every(([t]) => t !== 'snow'));
  assert.equal(routeScene({ game: 'rs3', parts: ['bosses', 'kril'], skill: 'Prayer' }).key, 'boss:kril'); assert.equal(routeScene({ game: 'rs3', parts: ['skills', 'Magic'] }).key, 'skill:Magic');
  assert.equal(routeScene({ game: 'rs3', parts: ['bosses', 'kril'], skill: 'Prayer', fixed: 'Magic' }).key, 'rs3:avontuur'); assert.equal(routeScene({ game: 'rs3', parts: [''], skill: 'Prayer', fixed: 'Magic' }).key, 'skill:Magic');
  assert.equal(routeScene({ game: 'osrs', parts: ['skills', 'Magic'] }).img, '/api/art/osrs-skill-magic'); assert.equal(routeScene({ game: 'osrs', parts: ['skills', 'Necromancy'] }).key, 'osrs:skills'); assert.equal(questScene('x', null), null);
  // Licht: loopt vloeiend door middernacht, en uit is neutraal
  assert.equal(daylight(0).bright, daylight(24).bright); assert.ok(daylight(2).bright < daylight(12).bright); assert.equal(daylight(null).bright, 1);
  assert.deepEqual(worldSettings({}), { motion: true, seasons: true, daylight: true }); assert.equal(worldSettings({ motion: 'rust' }).motion, false);
});

test('focus volgt wat je doet: nu, de laatste dagen, dan pas je goal', () => {
  const w = { Mining: { name: 'Mining', xp: 5, toNext: 5, prog: 0.5 }, Ranged: { name: 'Ranged', xp: 5, toNext: 5, prog: 0.1 }, Magic: { name: 'Magic', xp: 5, toNext: 5, prog: 0.2 } };
  const hist = [{ start: NOW - DAY, end: NOW - DAY + 5, xp: 10, skills: [{ skill: 'Ranged', xp: 10, from: 1, to: 1 }] }], goals = [{ game: 'rs3', type: 'skill', skill: 'Mining', level: 50 }];
  assert.equal(focusSkill({ game: 'rs3', views: w, hist, goals, now: NOW }), 'Ranged'); assert.equal(focusSkill({ game: 'rs3', views: w, hist, goals, now: NOW + 9 * DAY }), 'Mining'); assert.equal(focusSkill({ game: 'rs3', views: w, hist, goals, live: 'Magic', now: NOW }), 'Magic');
});

test('Progress: een lege week laat je laatste actieve week zien', () => {
  const d = (n, x) => ({ t: NOW - n * DAY, xp: { Prayer: x } });
  const tl = [d(20, 100), d(9, 100), d(5, 5000), d(2, 9000), d(0, 9000)]; tl.gaps = [];
  assert.equal(compare('week', { tl, game: 'rs3', log: null, sessions: [], now: NOW }).cur, 0);
  const l = lastActive('week', { tl, game: 'rs3', log: null, sessions: [], now: NOW });
  assert.equal(l.past, true); assert.equal(l.cur, 8900); assert.equal(l.P.curName, 'Je laatste actieve week');
  assert.equal(lastActive('week', { tl: [d(9, 5), d(0, 5)], game: 'rs3', log: null, sessions: [], now: NOW }), null);
});
