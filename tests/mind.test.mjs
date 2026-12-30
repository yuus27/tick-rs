import test from 'node:test';
import assert from 'node:assert/strict';
import { mindOf } from '../web/src/lib/mind/talk.js';
import { ladder } from '../web/src/lib/bosses.js';
import { RS3_BOSSES } from '../server/shared/rs3bosses.js';
import { xpFor } from '../web/src/lib/xp.js';

const SK = ['Attack', 'Strength', 'Defence', 'Constitution', 'Ranged', 'Magic', 'Prayer', 'Necromancy', 'Herblore', 'Agility', 'Slayer', 'Summoning', 'Mining'];
function make(over = {}) {
  const levels = Object.fromEntries(SK.map((s) => [s, 60])), xp = Object.fromEntries(SK.map((s) => [s, xpFor(60, s)])), done = new Set(['Priest in Peril']);
  const quests = [{ n: 'Priest in Peril', len: 'Short', qp: 1, xp: {}, lv: {} }, { n: 'Nature Spirit', len: 'Short', qp: 2, xp: { Defence: 2000 }, lv: {}, q: [{ n: 'Priest in Peril' }] }, { n: 'Desert Treasure', len: 'Long', qp: 3, xp: { Magic: 20000 }, lv: { Magic: 65 }, q: [{ n: 'Nature Spirit' }] }];
  const me = { levels, xp, qp: 1, status: (n) => (done.has(n) ? 'done' : quests.some((q) => q.n === n) ? 'none' : null), cash: 5e6, owned: new Set(), goals: [{ type: 'quest', title: 'Desert Treasure', game: 'rs3' }], list: ladder({ levels, tally: [], manual: ['mole'], questDone: (q) => (done.has(q) ? true : quests.some((x) => x.n === q) ? false : null) }).list, ...over };
  return mindOf({ ...over.d, quests, recipes: [{ o: 'Test potion', oq: 1, sk: [['Herblore', 70, 100]], m: [['Test herb', 1]] }], ach: [], titles: [], prep: {}, bosses: {} }, me, (n) => ({ 'Test potion': 1000, 'Test herb': 400 })[n] ?? null);
}
test('brein: rekent de hele weg naar een quest uit, met training ertussen', () => {
  const r = make().ask('Hoe kom ik bij Desert Treasure?');
  assert.deepEqual(r.rows.map((x) => x.t), ['Nature Spirit', 'Magic 60 naar 65', 'Desert Treasure']);
});
test('brein: snapt typefouten, afkortingen en Engels', () => {
  const M = make();
  for (const q of ['hoe kom ik bij desert tresure', 'how do i get to desert treasure', 'Desert Treasure']) assert.match(M.ask(q).t, /Desert Treasure/, q);
  assert.match(M.ask('hoe train ik herb').t, /Herblore/); assert.match(M.ask('kan ik kq aan').t, /Kalphite Queen/);
});
test('brein: vervolgvragen gaan over het vorige antwoord', () => {
  const M = make(), a = M.ask('kan ik kq aan'), b = M.ask('en nex?', a.ctx), c = M.ask('hoe versla ik hem', b.ctx);
  assert.match(b.t, /Nex/); assert.match(c.t, /versla je Nex/); assert.ok(M.ask('waarom?', M.ask('Wat moet ik nu doen?').ctx).p[0].length > 20);
});
test('brein: elke boss, skill en quest geeft op elke vraag een heel antwoord', () => {
  const M = make(), all = [...RS3_BOSSES.flatMap((b) => [`Kan ik ${b.n} aan?`, `Hoe versla ik ${b.n}?`, `Wat dropt ${b.n}?`, `Waar vind ik ${b.n}?`]), ...SK.flatMap((s) => [`Hoe train ik ${s}?`, `Wat heb ik aan 80 ${s}?`, `Hoelang duurt 99 ${s}?`]), ...M.start, 'Ik heb 30 minuten', 'Waarom niet Desert Treasure?', 'Hoe maak ik Test potion?', 'Waar geef ik 2M aan uit?'];
  for (const q of all) { const r = M.ask(q, null, 1), s = JSON.stringify([r.t, r.p, r.rows.map((x) => [x.t, x.s]), r.facts]); assert.ok(!r.miss, `geen antwoord: ${q}`); assert.ok(!/undefined|NaN|\[object/.test(s), `${q}: ${s.slice(0, 200)}`); }
});
test('brein: wat je afvinkt telt meteen mee, en wat hij niet weet zegt hij', () => {
  const M = make(); M.did({ q: 'Nature Spirit' }); assert.equal(M.ask('Wat moet ik nu doen?').rows[0].t, 'Magic 60 naar 65');
  assert.ok(M.ask('wat is de hoofdstad van frankrijk').miss);
});
test('brein: "waar is de dichtstbijzijnde" zoekt op de kaart, en korte Engelse vragen zijn geen itemnamen', () => {
  const M = make({ d: { points: [['rs3_bank', 3185, 3436, 0, 28, 'Varrock west bank'], ['rs3_bank', 3208, 3220, 2, 28, 'Lumbridge Castle bank']], teles: [{ kind: 'lodestone', name: 'Lumbridge lodestone', x: 3233, y: 3221 }] } });
  const r = M.ask('Waar is de bank in Lumbridge?'); assert.match(r.t, /^Lumbridge Castle bank/); assert.equal(r.link.map.y, 3220);
  assert.equal(M.ask('What stands out?').t, M.ask('Wat valt je op?').t); assert.equal(M.ask('Which boss makes me the most money?').t, M.ask('Welke boss levert mij het meeste op?').t);
});
