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
  Object.assign(me, over.me);
  return mindOf({ quests, recipes: [{ o: 'Test potion', oq: 1, sk: [['Herblore', 70, 100]], m: [['Test herb', 1]] }], ach: [], titles: [], prep: {}, bosses: {}, ...over.d }, me, (n) => ({ 'Test potion': 1000, 'Test herb': 400 })[n] ?? null);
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
test('brein: korte vragen, tikfouten en werkwoorden die ook een skill zijn', () => {
  const T = (n, c2, rq) => ({ n, id: n.length, c1: 'Area Tasks', c2, d: 'Doe dit.', rs: 5, rq }), lode = (id, name, x, y) => ({ id, kind: 'lodestone', name: `${name} lodestone`, x, y });
  const M = make({ me: { lodes: ['lode_varrock'], combat: 80 }, d: { ach: [T('Lumbridge', 'Beginner Lumbridge'), T('Iron On', 'Easy Lumbridge'), T('Te hoog', 'Easy Lumbridge', [['s', 'Mining', 90]])], teles: [lode('lode_varrock', 'Varrock', 3214, 3376), lode('lode_edgeville', 'Edgeville', 3067, 3505), lode('lode_prifddinas', 'Prifddinas', 2208, 3360)] } });
  const by = (q) => M.ask(q).by;
  assert.equal(by('welke lodestones moet ik nog'), 'lodes'); assert.match(M.ask('lodstones die ik mis').t, /nog 2 lodestones/);
  assert.equal(by('xp farm necromancy'), 'train'); assert.match(M.ask('xp farm necromancy').t, /^Necromancy/);
  assert.equal(by('rop table arch-glacor'), 'drops'); assert.equal(by('droptable nex'), 'drops');
  assert.equal(M.ask('quest guide voor desert treasure').guide, 'Desert Treasure');
  const a = M.ask('welke achievements mis ik voor lumbridge easy'); assert.match(a.t, /1 van de 2/); assert.match(a.rows[1].s, /Mining 90/);
  assert.equal(by('beste slayer master'), 'slayer'); assert.match(M.ask('beste slayer master').t, /Mazchna/);
  assert.equal(by('hoe kom ik in prif'), 'go'); assert.deepEqual(M.ask('zet necromancy 90 als doel').add, { type: 'skill', skill: 'Necromancy', level: 90 });
  assert.equal(by('99 slayer'), 'reach'); assert.equal(by('mijn mining level'), 'level'); assert.ok(M.ask('wanneer is double xp').miss); assert.equal(M.ask('beste familiar').by, 'familiar');
});
test('brein: elk soort goal staat in de lijst, ook een vermogen, een item en een eigen plan', () => {
  const goals = [{ type: 'gp', amount: 1e9, game: 'rs3' }, { type: 'item', name: 'Test potion', itemId: 1, game: 'rs3' }, { type: 'plan', title: 'Mijn robes', game: 'rs3', steps: [{ id: 'a', text: '7x cloth', done: true }, { id: 'b', text: 'Mining 70', skill: 'Mining', level: 70 }] }, { type: 'skill', skill: 'Slayer', targetXp: 1e6, level: 73, game: 'rs3' }, { type: 'quest', title: 'desert treasure' }, { type: 'gp', amount: 5, game: 'osrs' }];
  for (const q of ['wat zijn mijn goals', 'mijn doelen', 'show my goals', 'heb ik goals', 'hoe staat het met mijn doelen']) { const r = make({ me: { goals } }).ask(q); assert.match(r.t, /4 goals/, q); assert.equal(r.rows.length, 5); assert.match(r.rows[1].s, /Mining 70/); assert.equal(r.rows[4].s, 'Gehaald'); }
  for (const g of goals.slice(0, 5)) assert.doesNotMatch(make({ me: { goals: [g] } }).ask('mijn goals').t, /geen goals/, g.type);
  assert.match(make({ me: { goals: [] } }).ask('mijn goals').t, /geen goals/);
});
test('brein: een account zonder gegevens laat geen enkele vraag omvallen', () => {
  const M = make({ me: { levels: {}, xp: {}, list: [], goals: [], cash: null, combat: null, status: () => null }, d: { arch: null, training: null, gear: null } });
  for (const q of ['mijn stats', 'wat vind je van mijn account', 'wat moet ik nu doen', 'mijn goals', 'laagste skill', 'kan ik nex', 'beste gear voor mij', 'welke skill moet ik trainen', 'geld verdienen', 'wanneer ben ik maxed', 'total 1500', 'beste slayer master', 'afk skills']) assert.ok(M.ask(q).t, q);
});
test('brein: "of" in een naam is geen vergelijking', () => {
  const q = ['Priest in Peril', 'Myths of the White Lands'].map((n) => ({ n, len: 'Short', qp: 1, xp: {}, lv: {} })), M = make({ d: { quests: q } });
  assert.equal(M.ask('Hoe kom ik bij Myths of the White Lands?').by, 'quest');
});
test('zoekbalk: een korte vraag gaat naar Ask tick., een naam naar de wiki', async () => {
  const { askFirst } = await import('../web/src/lib/mind/isq.js');
  for (const q of ['xp farm necromancy', 'welke lodestones moet ik nog', 'drop table arch-glacor', 'quest guide voor troll romance', 'beste slayer master', '99 slayer', 'kan ik nex?']) assert.ok(askFirst(q, ['Arch-Glacor', 'Troll Romance', 'Slayer master']), q);
  assert.ok(!askFirst('abyssal whip', ['Abyssal whip'])); assert.ok(!askFirst('abyssal wh', ['Abyssal whip'])); assert.ok(!askFirst('nex', []));
});
test('brein: elke quest en master in de vaste lijstjes klopt met de namen in de game', async () => {
  const { MASTERS, UNLOCK } = await import('../web/src/lib/mind/more.js'), { SLAYER_MASTERS } = await import('../server/shared/rs3slayer.js');
  for (const m of MASTERS.slice(1)) assert.ok(SLAYER_MASTERS.includes(m[0]), m[0]); for (let i = 1; i < MASTERS.length; i++) assert.ok(MASTERS[i][5] >= MASTERS[i - 1][5]); for (const u of UNLOCK) assert.ok(u[2].length > 5);
});
test('brein: "waar is de dichtstbijzijnde" zoekt op de kaart, en korte Engelse vragen zijn geen itemnamen', () => {
  const M = make({ d: { points: [['rs3_bank', 3185, 3436, 0, 28, 'Varrock west bank'], ['rs3_bank', 3208, 3220, 2, 28, 'Lumbridge Castle bank']], teles: [{ kind: 'lodestone', name: 'Lumbridge lodestone', x: 3233, y: 3221 }] } });
  const r = M.ask('Waar is de bank in Lumbridge?'); assert.match(r.t, /^Lumbridge Castle bank/); assert.equal(r.link.map.y, 3220);
  assert.equal(M.ask('What stands out?').t, M.ask('Wat valt je op?').t); assert.equal(M.ask('Which boss makes me the most money?').t, M.ask('Welke boss levert mij het meeste op?').t);
});
