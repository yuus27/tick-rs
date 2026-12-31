// OSRS: dezelfde pagina's als RS3, met eigen gegevens. Kleine zelfgemaakte stukjes wiki.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rowsOf, parseReqs, compactQuests, compactRecipe } from '../server/osrswiki.js';
import { readOsrsPage } from '../server/questinfo.js';
import { ART } from '../server/art.js';
import { GAMES, setCurGame } from '../web/src/lib/games.js';
import { placesOf, artUrl } from '../web/src/lib/places.js';
import { skillScene } from '../web/src/lib/world.js';
import { planRoute } from '../web/src/lib/questroute.js';
import { advise } from '../web/src/lib/training.js';
import { bring } from '../web/src/lib/stages.js';
import { plansFor, prayerPlans } from '../web/src/lib/calcplan.js';
import { xpFor } from '../web/src/lib/xp.js';

setCurGame('osrs'); after(() => setCurGame('rs3'));
const training = JSON.parse(fs.readFileSync(new URL('../data/training/osrs.json', import.meta.url), 'utf8'));
const row = (id, ...c) => `<tr data-rowid="${id}">${c.map((x) => `<td>${x}</td>`).join('')}</tr>`;
const head = (...c) => `<tr>${c.map((x) => `<th>${x}</th>`).join('')}</tr>`;

test('quests: lijst, eisen en XP komen samen; delen van een quest vervangen het geheel', () => {
  const listHtml = `<h2>Alle quests</h2><table>${head('#', 'Name', 'Difficulty', 'Length', '')}${row('Kleine quest', '1', 'Kleine quest', 'Novice', 'Short', '1')}${row('Grote quest', '2', 'Grote quest', 'Master', 'Long', '3')}${row('Feest', '3', 'Feest', 'Special', 'Long', '10')}${row('Feest/Deel 1', '3', 'Deel 1', 'Special', 'Short', '1')}</table>`;
  const xpHtml = `<h3>Mining</h3><table>${head('Quest', 'Experience reward')}${row('Kleine quest', 'Kleine quest', '1,300')}</table><h3>Skill choice</h3><table>${head('Quest', 'Experience reward')}${row('Grote quest', 'Grote quest', '20,000 in a skill')}</table>`;
  const lua = "return {\n    ['Grote quest'] = {\n        ['quests'] = { 'Kleine quest', 'Started:Feest/Deel 1', 'Bestaat niet' },\n        ['skills'] = { {'Mining', 40}, {'Quest points', 12} },\n    },\n}";
  const reqs = parseReqs(lua); assert.equal(reqs['Grote quest'].lv.Mining, 40); assert.equal(reqs['Grote quest'].rqp, 12);
  const q = compactQuests({ rows: [], listHtml, xpHtml, reqs, images: {} }), by = Object.fromEntries(q.map((x) => [x.n, x]));
  assert.deepEqual(q.map((x) => x.n), ['Kleine quest', 'Grote quest', 'Feest/Deel 1']);
  assert.equal(by['Kleine quest'].xp.Mining, 1300); assert.equal(by['Kleine quest'].qp, 1); assert.deepEqual(by['Grote quest'].ch, [['vrij', 20000]]);
  assert.deepEqual(by['Grote quest'].q.map((x) => [x.n, !!x.part]), [['Kleine quest', false], ['Feest/Deel 1', true]], 'een onbekende quest mag de route niet blokkeren');
  const r = planRoute(q, { skills: [{ name: 'Mining', level: 1, xp: 0 }], qp: 0, statusOf: () => 'none', count: 5 });
  assert.equal(r.route[0].n, 'Kleine quest'); assert.ok(r.route.every((x) => !x.gates?.length), 'geen RS3-bosses in OSRS');
  assert.equal(rowsOf(listHtml).length, 4);
});

test('recepten: skill, level, grondstoffen en product', () => {
  const r = compactRecipe({ page_name: 'X', production_json: JSON.stringify({ output: { name: 'Ruby', quantity: '1' }, skills: [{ name: 'crafting', level: '34', experience: '85' }], materials: [{ name: 'Uncut ruby', quantity: '1' }], ticks: '2' }) });
  assert.deepEqual([r.o, r.sk[0], r.m[0], r.t], ['Ruby', ['Crafting', 34, 85], ['Uncut ruby', 1], 2]); assert.equal(compactRecipe({ production_json: 'kapot' }), null);
});

test('quest helper: plek, soort en kracht uit de wikitekst', () => {
  const npc = readOsrsPage('A', '{{Infobox NPC\n|name = A\n|map = {{Map|name=A|x=3440|y=9895|mapID=10125|r=3}}\n}}'); assert.equal(npc.k, 'npc'); assert.deepEqual(npc.at, [[3440, 9895, 0, 10125]]);
  const loc = readOsrsPage('B', '{{Infobox Location\n|map = {{Map|mtype=polygon|2941:3525,2975:3525,2975:3490,2941:3490}}\n}}'); assert.deepEqual(loc.at[0].slice(0, 2), [2958, 3508]);
  const mon = readOsrsPage('C', '{{Infobox Monster\n|combat1 = 30\n|combat2 = 45\n|max hit = 13 ([[Magic]]), 5 ([[Melee]])\n|attack style = [[Slash]], [[Magic]]\n|elementalweaknesstype = Fire\n}}\n{{LocLine|x:3213,y:3476|x:2454,y:3247}}');
  assert.deepEqual(mon.m, { lv: [30, 45], at: ['melee', 'magic'], hit: 13, weak: ['fire'] }); assert.equal(mon.at.length, 2);
});

test('elke OSRS-skill heeft een plek, een beeld en trainingsadvies zonder gaten', () => {
  assert.deepEqual(Object.keys(placesOf('osrs')).sort(), [...GAMES.osrs.skills].sort());
  for (const s of GAMES.osrs.skills) {
    assert.ok(ART[skillScene(s).img.slice(9)], s); assert.ok(ART[artUrl('osrs', 'vandaag', s).slice(9)], s);
    const best = training.skills[s].methods.filter((m) => m.kind === 'best').sort((a, b) => a.from - b.from); let at = 1;
    for (const m of best) { assert.ok(m.from <= at, `${s}: gat voor ${m.from}`); at = Math.max(at, m.to); } assert.equal(at, 99, s);
    for (const l of [1, 30, 60, 98]) assert.ok(advise(training, { game: 'osrs', skill: s, level: l, xp: xpFor(l, s), levels: {}, quests: {} })?.main, `${s} ${l}`);
    for (const m of training.skills[s].methods) for (const t of [m.title, m.where, m.why, m.how]) assert.ok(!t || !/lodestone|necromancy|divination/i.test(t), `${s} ${m.id}`);
  }
  assert.equal(bring('Mining', 45, training.skills.Mining.methods.find((m) => m.id === 'granite'))[0][0], 'Rune pickaxe');
});

test('calculators: Prayer met OSRS-bones, en een route voor elke skill', () => {
  const byName = { 'dragon bones': { price: 2500, limit: 7500 }, 'superior dragon bones': { price: 9000 }, 'big bones': { price: 250 } }, need = xpFor(99, 'Prayer') - xpFor(52, 'Prayer');
  const p = prayerPlans({ need, book: { byName } }), wild = p.find((x) => x.how === 'wild'), home = p.find((x) => x.bone === wild.bone && x.how === 'open');
  assert.ok(wild && p.some((x) => x.how === 'open')); if (home) assert.ok(wild.gp < home.gp);
  assert.ok(prayerPlans({ need, book: { byName }, iron: true }).every((x) => x.gp === null));
  for (const s of GAMES.osrs.skills.filter((x) => x !== 'Prayer')) assert.ok(plansFor({ data: training, book: { byName: {} }, recipes: [], skill: s, xp: xpFor(50, s), target: 70, levels: Object.fromEntries(GAMES.osrs.skills.map((k) => [k, 50])), quests: {} }).length, s);
});
