// Boss prep: met echte wiki-gegevens (december 2026) voor zes soorten accounts
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parsePvm, compactMonster, mergeMonsters, compactLog } from '../server/rs3wiki.js';
import { ladder, RS3_BOSSES } from '../web/src/lib/bosses.js';
import * as P from '../web/src/lib/bossprep.js';

const F = JSON.parse(fs.readFileSync(new URL('./fixtures/bossprep.json', import.meta.url)));
const lv = (base, o = {}) => ({ ...Object.fromEntries(['Attack', 'Strength', 'Defence', 'Constitution', 'Ranged', 'Magic', 'Necromancy', 'Prayer', 'Summoning', 'Herblore', 'Agility', 'Slayer', 'Archaeology', 'Dungeoneering', 'Crafting'].map((s) => [s, base])), ...o });
const NECRO = ['Deathwarden hood (tier 70)', 'Deathwarden robe top (tier 70)', 'Deathwarden robe bottom (tier 70)', 'Deathwarden gloves (tier 70)', 'Deathwarden boots (tier 70)', 'Death guard (tier 70)', 'Skull lantern (tier 70)'];
const ACC = {
  necro: { levels: lv(30, { Defence: 70, Constitution: 64, Prayer: 73, Ranged: 57, Magic: 28, Necromancy: 74 }), own: NECRO },
  melee: { levels: lv(50, { Attack: 75, Strength: 72, Defence: 75, Constitution: 80, Prayer: 70 }), own: [] },
  ranged: { levels: lv(40, { Ranged: 85, Defence: 82, Constitution: 85, Prayer: 75 }), own: [] },
  magic: { levels: lv(40, { Magic: 82, Defence: 80, Constitution: 82, Prayer: 80 }), own: [] },
  begin: { levels: lv(12, { Constitution: 15 }), own: [], quest: false },
  max: { levels: lv(99), own: [] },
};
const price = (n) => (/^Bandos (h|c|t|g|b)/.test(n) ? 500000 : null);
function run(name, key, { style = null, own = null, tally = [], quest, iron = false } = {}) {
  const acc = ACC[name], owned = new Set(own || acc.own), done = quest !== undefined ? quest : acc.quest !== false;
  const l = ladder({ levels: acc.levels, questDone: () => done, tally });
  const x = l.list.find((y) => y.b.key === key), prep = F.prep[key];
  const options = P.styleOptions(x.b, prep, acc.levels), st = P.pickStyle(options, style), rec = P.recOf(x.b, prep);
  const items = P.styleGear(F.gear, st, { levels: acc.levels, questDone: () => done, price, cost: (r) => ({ cost: 0, missing: r.m }), upkeep: () => null });
  const doll = P.gearDoll({ items, owned, rec, iron, level: P.styleLevel(acc.levels, st), style: st });
  const a = P.assess({ x, prep, levels: acc.levels, style: st, doll, owned });
  return { x, l, st, options, rec, items, doll, a, loot: (ev = null) => P.lootUpgrades({ items, drops: F.drops[key], log: prep.log, doll, rec, ev, price }), st1: (id) => a.checks.find((c) => c.id === id)?.st };
}

test('wiki-advies: sjabloon met geneste links en opmerkingen', () => {
  assert.deepEqual(parsePvm('x {{PvM recommendations\n|combat = 65 <!-- |combat = 1 -->\n|weapon=70|protect = All|slayer_task=[[Black dragons (Slayer assignment)|black]]\n|custom_require = {{Fancy|name=a|prayer=99}}|potion=overload|antifire=1|magic_level=80}} |prayer=1'), { combat: 65, weapon: 70, protect: 'all', overload: 1, antifire: 1, levels: { Magic: 80 } });
  assert.equal(parsePvm('geen sjabloon'), null);
});

test('monster: normale versie, vormen zonder vaste zwakte, en altijd-dood is geen schade', () => {
  const m = (v, o) => ({ version_anchor: v, attack_style_text: ['melee'], melee_max_hit: 10, weakness_text: ['none'], ...o });
  assert.deepEqual(compactMonster([m('Hard mode', { melee_max_hit: 99 }), m('Normal', { special_max_hit: 50 })]), { at: ['melee'], hit: 10, sp: 50, weak: [], sus: [] });
  assert.equal(compactMonster([m('Normal', { special_max_hit: 32000 })]).sp, undefined);
  assert.deepEqual(compactMonster([m('Melee', { weakness_text: ['fire'] }), m('Magic', { weakness_text: ['arrows'], melee_max_hit: 30 })]).weak, []);
  assert.equal(mergeMonsters([compactMonster([m('')]), compactMonster([m('', { special_max_hit: 70 })])]).sp, 70);
  assert.equal(compactMonster([]), null);
  assert.deepEqual(compactLog(JSON.stringify({ item10: 'C', item2: 'B', drop2: 'Ei', item1: 'A' })), [['A'], ['B', 'Ei'], ['C']]);
});

test('elke boss heeft voorbereiding, een log en een tip', () => {
  for (const b of RS3_BOSSES) { assert.ok(P.BOSS_PREP[b.key]?.tip, b.key); if (b.key !== 'mimic') assert.ok(F.prep[b.key].log.length, b.key); if (b.key !== 'mimic' && !b.skill) assert.ok(F.prep[b.key].rec, b.key); }
  // En rekent voor elk account zonder fouten, met een geldig oordeel
  for (const who of Object.keys(ACC)) for (const b of RS3_BOSSES) { const r = run(who, b.key); assert.ok(P.VERDICT[r.a.verdict]); assert.ok(!/undefined|NaN/.test(P.whyText(r.a, r.x) + JSON.stringify(r.a.checks)), `${who} ${b.key}`); assert.ok(!r.options.find((o) => o.s === r.st).off); }
});

test('Necromancy: klaar voor Hermod, vijf plates tot Deathdealer', () => {
  const r = run('necro', 'hermod');
  assert.equal(r.st, 'Necromancy'); assert.equal(r.a.verdict, 'ready'); assert.equal(r.doll.weaponTier, 70); assert.equal(r.doll.armourTier, 70);
  assert.equal(r.st1('salve'), 'ask');
  const u = r.loot();
  assert.equal(u.via, 'Hermodic plate'); assert.equal(u.plates, 5); assert.equal(u.tier, 70); assert.equal(Math.round(u.all), 50); assert.deepEqual(u.unlock.tasks, ["Kili's Knowledge V (power)"]);
  // Heb je Deathdealer 70 al, dan is tier 80 de volgende stap (level 80 nog niet gehaald)
  const v = run('necro', 'hermod', { own: NECRO.map((n) => n.replace('Deathwarden', 'Deathdealer')) }).loot();
  assert.equal(v.tier, 80); assert.ok(v.missing.some((m) => m.level === 80));
});

test('melee: Graardor, en een harde eis die mist', () => {
  const r = run('melee', 'graardor');
  assert.equal(r.st, 'Melee'); assert.equal(r.a.verdict, 'check'); assert.equal(r.options.find((o) => o.s === 'Ranged').off, true);
  const u = r.loot(20000);
  assert.deepEqual(u.list.map((l) => l.it.n), ['Bandos helmet', 'Bandos chestplate', 'Bandos tassets', 'Bandos gloves', 'Bandos boots']);
  assert.equal(Math.round(u.all), 731); assert.equal(u.buyKills, 125);
  // Draag je het al, dan is het geen upgrade meer
  const own = [...u.list.map((l) => l.it.n), 'Bandos godsword'];
  const w = run('melee', 'graardor', { own }); assert.equal(w.a.verdict, 'ready'); assert.ok(!w.loot()?.list.some((l) => /^Bandos/.test(l.it.n)));
  const n = run('necro', 'graardor'); assert.equal(n.a.verdict, 'no'); assert.match(P.whyText(n.a, n.x), /Strength 70/);
  const alt = P.alternative(n.l.list, 'graardor', (y) => run('necro', y.b.key).a.verdict); assert.equal(alt.b.key, 'hermod');
});

test('ranged en magic: immuun, zwakte en de juiste stijl', () => {
  assert.equal(run('ranged', 'kree').st, 'Ranged'); assert.equal(run('ranged', 'kree').options[0].off, true);
  assert.notEqual(run('ranged', 'graardor').st, 'Ranged');
  assert.equal(run('ranged', 'prime').a.verdict, 'check');
  const k = run('magic', 'kril'); assert.equal(k.st, 'Magic'); assert.ok(k.options.find((o) => o.s === 'Magic').weak.includes('fire'));
  assert.ok(P.bagFor({ rec: k.rec, prep: F.prep.kril, levels: ACC.magic.levels, style: 'Magic' }).some((b) => b.n === 'Fire rune'));
  // Rex is zwak voor Magic, maar met Magic 28 ben je niet klaar, ook al noemt de wiki geen tier
  const x = run('necro', 'rex'); assert.equal(x.st, 'Magic'); assert.equal(x.a.verdict, 'no');
  // Eigen keuze telt, behalve als de boss er immuun voor is
  assert.equal(run('max', 'kril', { style: 'Ranged' }).st, 'Ranged'); assert.equal(run('max', 'hermod', { style: 'Melee' }).st, 'Necromancy');
  // De Kalphite Queen vraagt met één gewone stijl om een tweede
  assert.equal(run('magic', 'kq').options.find((o) => o.s === 'Magic').split, true);
});

test('beginner, onbekende quests en al verslagen bosses', () => {
  const b = run('begin', 'mole'); assert.equal(b.a.verdict, 'no'); assert.equal(P.alternative(b.l.list, 'mole', () => 'ready'), null);
  const q = run('necro', 'hermod', { quest: null }); assert.equal(q.a.verdict, 'check'); assert.equal(q.st1('quest:The Spirit of War'), 'ask');
  assert.equal(run('necro', 'hermod', { quest: null, own: [...NECRO, P.questKey('The Spirit of War')] }).a.verdict, 'ready');
  // Kills tellen zwaarder dan het advies, niet zwaarder dan een echte eis
  assert.equal(run('ranged', 'kq', { tally: [{ name: 'Kalphite Queen', n: 8 }] }).a.verdict, 'ready');
  assert.equal(run('necro', 'graardor', { tally: [{ name: 'General Graardor', n: 1 }] }).a.verdict, 'no');
});

test('gear: geen Daemonheim-, bane- of dubbele items in het voorstel', () => {
  const n = run('max', 'mole', { style: 'Melee' }).items.map((x) => x.n);
  for (const bad of ['Fractite 2h sword', 'Dragon bane longsword', 'Rune platebody (Bandos)']) assert.ok(!n.includes(bad), bad);
  assert.ok(n.includes('Rune platebody') && n.includes('Deathwarden hood (tier 70)') === false);
  assert.ok(!run('melee', 'supreme').loot()?.list.some((l) => /hatchet/.test(l.it.n)));
});

test('gear: het voorstel is één set, geen losse stukken', () => {
  const names = (r) => P.ARMOUR_SLOTS.map((s) => r.doll[s].it && P.setName(r.doll[s].it.n));
  const n = run('necro', 'hermod', { own: [] });
  assert.equal(new Set(names(n)).size, 1); assert.match(n.doll.torso.it.n, /^Deathwarden robe top \(tier 70\)$/);
  assert.match(run('necro', 'hermod', { own: [], iron: true }).doll.torso.it.n, /^Deathwarden/); // Deathdealer vraagt drops van Hermod zelf
  assert.equal(new Set(names(run('melee', 'graardor'))).size, 1);
  // Al stukken van een set? Dan vult tick. die set aan
  const mix = run('necro', 'hermod', { own: ['Deathdealer hood (tier 70)', 'Deathdealer boots (tier 70)'] });
  assert.deepEqual(names(mix), Array(5).fill('deathdealer'));
  assert.equal(P.setName('Garb of subjugation'), P.setName('Gloves of subjugation')); assert.notEqual(P.setName('Bandos boots'), P.setName('Armadyl boots'));
  assert.ok(!run('max', 'kril', { style: 'Magic' }).items.some((x) => /^(Golden|Forsaken)/.test(x.n)));
});

test('collection: kansen, afvinken, Adventurer\'s Log en de gedeelde kings', () => {
  assert.equal(P.kills95(0.1), 29); assert.equal(P.kills95(1 / 2000), 5990); assert.equal(P.killsForAll([0.5, 0.5]).toFixed(2), '3.00'); assert.equal(P.killsForAll([0.1, null]), null);
  const by = (k) => RS3_BOSSES.find((b) => b.key === k);
  const ev = (text, details) => ({ type: 'rs_plog_item_drop', date: '2026-12-01', text, details });
  const auto = P.collFromLog([
    ev('I found a pair of Bandos boots.', 'After killing a General Graardor, it dropped a pair of Bandos boots.'),
    ev('I found a Dragon chainbody.', 'After killing a Kalphite Queen, it dropped a Dragon chainbody.'),
    ev('I found a Dragon 2h sword.', 'I found it somewhere.'), // zit in meer logs: niet gokken
    ev("I found a Hermod's armour spike.", ''),
    ev('I found a godsword shard 3', 'After killing a Flockleader Geerin, it dropped a godsword shard 3.'), // van een bodyguard
  ], RS3_BOSSES, F.prep);
  assert.deepEqual([...auto].sort(), ['graardor:Bandos boots', 'hermod:Herman', 'kq:Dragon chainbody', 'kree:Godsword shard 3']);
  const c = P.collectionOf({ b: by('hermod'), prep: F.prep.hermod, drops: F.drops.hermod, manual: new Set(['hermod:Hermodic plate']), auto, kills: 32 });
  assert.equal(c.found, 2); assert.equal(c.total, 3); assert.equal(c.items[2].pet, true); assert.ok(c.items[1].prog > 0.1);
  const k = P.collectionOf({ b: by('rex'), prep: F.prep.rex, drops: F.drops.rex, others: [{ b: by('prime'), drops: F.drops.prime, kills: 4 }, { b: by('supreme'), drops: F.drops.supreme }] });
  assert.equal(k.items.find((i) => i.n === "Seers' ring").from, 'Dagannoth Prime'); assert.equal(k.items.find((i) => i.n === 'Berserker ring').from, null);
  assert.equal(P.collId('prime', 'X'), P.collId('rex', 'X'));
});
