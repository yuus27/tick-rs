// tick. weet wat jij kunt: één bossoordeel, echte winst, lodestones, levels van nu en eerlijke cijfers
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ladder } from '../web/src/lib/bosses.js';
import * as P from '../web/src/lib/bossprep.js';
import { bossBoard, nextOf, nextSteps, needsOf } from '../web/src/lib/bossboard.js';
import { parsePvm } from '../server/rs3wiki.js';
import { freshSkills } from '../server/fresh.js';
import { lodesOf, lodePlan } from '../server/shared/lodestones.js';
import { sum, parseTables, tableFor, realProfit, worth, bossOfMethod } from '../web/src/lib/realprofit.js';
import { countedBetween, earnedBetween } from '../web/src/lib/progress.js';
import { betterNow } from '../web/src/lib/gearset.js';
import { dayPlan } from '../web/src/lib/dayplan.js';
import { emptyRun } from '../web/src/lib/session.js';
import { xpFor } from '../web/src/lib/xp.js';

const F = JSON.parse(fs.readFileSync(new URL('./fixtures/bossprep.json', import.meta.url))).prep;
const lv = (o, n = 30) => ({ ...Object.fromEntries(['Attack', 'Strength', 'Defence', 'Constitution', 'Ranged', 'Magic', 'Necromancy', 'Prayer', 'Summoning', 'Agility', 'Slayer', 'Archaeology', 'Dungeoneering', 'Herblore'].map((s) => [s, n])), ...o });
const boardOf = (levels, { done = [], quests = () => true } = {}) => { const l = ladder({ levels, questDone: quests, manual: done }).list; return { l, b: bossBoard(l, (x) => P.quickJudge(x, F[x.b.key], levels)) }; };
const keys = (l) => l.map((y) => y.x.b.key);

test('bosses: wie nog te zwak is, krijgt niet te horen dat hij klaar is', () => {
  const me = lv({ Defence: 70, Constitution: 67, Necromancy: 76, Prayer: 73, Strength: 44, Agility: 35 }), { l, b } = boardOf(me, { done: ['hermod'] });
  for (const k of ['zuk', 'kerapac', 'vorago', 'solak', 'zamorak', 'crassian', 'raksha']) assert.ok(keys(b.later).includes(k), `${k} hoort bij nog niet`);
  for (const k of ['nex', 'kree', 'kril', 'graardor']) assert.ok(keys(b.locked).includes(k), `${k} hoort op slot`);
  assert.deepEqual(keys(b.tight).filter((k) => k === 'jad'), ['jad']); // zijn klap is groter dan je life points
  assert.match(b.locked.find((y) => y.x.b.key === 'nex').x.miss.join(), /Strength of Agility 60|Agility of Strength 60/);
  assert.equal(Object.values(b).flat().length, l.length); // elke boss staat ergens, en maar één keer
  const s = nextSteps(b, () => null, 3); assert.equal(s.length, 3); assert.ok(s.every((x) => x.skills.length + x.quests.length + Object.keys(x.gear).length > 0));
  const all = boardOf(lv({}, 99)); assert.deepEqual(keys(all.b.later.filter((y) => !y.x.b.skill)), []); assert.equal(nextOf(all.l, all.b).ok, true);
  const none = boardOf(lv({}, 5)); assert.equal([...none.b.now, ...none.b.tight].filter((y) => !y.x.b.skill).length, 0); assert.equal(nextOf(none.l, none.b).ok, false);
});
test('bosses: draag je een te lage tier en mag je de hogere nog niet dragen, dan staat het level erbij', () => {
  const levels = lv({ Necromancy: 74, Defence: 70, Constitution: 70, Prayer: 73 }), x = ladder({ levels, questDone: () => true }).list.find((y) => y.b.key === 'zemou');
  const a = P.assess({ x, prep: F.zemou, levels, style: 'Necromancy', doll: { weaponTier: 70, armourTier: 70, canWeapon: 74, canArmour: 70 } });
  assert.equal(needsOf({ x, a }).skills.find((s) => s.skill === 'Necromancy').level, 90);
});
test('wiki-advies: solo en gewone modus gaan voor trash, story en hard mode', () => {
  const b = (n) => `{{PvM recommendations\n|combat = ${n}\n|weapon = ${n}\n}}`;
  assert.equal(parsePvm(`<tabber>\nDuo/Trio (trash)=\n${b(70)}\n|-|\nSolo (full)=\n${b(99)}\n</tabber>`).combat, 99);
  assert.equal(parsePvm(`<tabber>\nStory mode=\n${b(80)}\n|-|\nNormal mode (group)=\n${b(90)}\n|-|\nNormal mode (solo)=\n${b(99)}\n</tabber>`).combat, 99);
  assert.equal(parsePvm(`<tabber>\nNormal mode=\n${b(80)}\n|-|\nHard mode=\n${b(99)}\n</tabber>`).combat, 80);
  assert.equal(parsePvm(`tekst\n${b(65)}`).combat, 65);
});

test('money: rekent met cash, buy limit en wat er echt wordt verhandeld', () => {
  assert.equal(Math.round(sum('{{#expr:(3600 / (86 + 36) * 28) round 0}}')), 826); assert.equal(sum('2500*25/100 + 5000*15/100'), 1375); assert.equal(sum('alert(1)'), null);
  const t = parseTables('<tabber>\nRegular=\n{{Mmgtable\n|Version = Regular\n|isperkill = y\n|kph = 2500\n|Skill = {{mmgreq|Necromancy|20}}\n|Input1 = Lesser necroplasm\n|Input1num = 20\n|Output1 = Regular ghostly ink\n}}\n|-|\nGreater=\n{{Mmgtable\n|Version = Greater\n|isperkill = y\n|kph = 2500\n|Input1 = [[Greater necroplasm]]\n|Input1num = 20\n|Output1 = Greater ghostly ink\n|Output1num = 1\n}}</tabber>');
  const g = tableFor({ name: 'Making ghostly ink (Greater)' }, t); assert.equal(g.version, 'Greater'); assert.equal(g.inputs[0].q, 50000); assert.equal(g.inputs[0].n, 'Greater necroplasm');
  const P2 = { 'Greater necroplasm': { id: 1, buy: 345, limit: 50000, vol: 10700 }, 'Greater ghostly ink': { id: 2, sell: 8900, vol: 9000 } }, price = (o = {}) => (n) => ({ ...P2, ...o })[n] || null;
  const r = realProfit(g, { price: price(), cash: 36.4e6 }); assert.equal(r.state, 'supply'); assert.ok(r.gp > 3.7e6 && r.gp < 4e6); assert.equal(Math.round(r.share * 100), 41); assert.ok(worth(r));
  const poor = realProfit(g, { price: price(), cash: 5e5 }); assert.equal(poor.state, 'cash'); assert.equal(worth(poor), false);
  const dead = realProfit(g, { price: price({ 'Greater ghostly ink': { id: 2, sell: 8900, vol: 0 } }), cash: 1e9 }); assert.equal(dead.state, 'unsold'); assert.equal(dead.gp, 0); assert.equal(worth(dead), false);
  assert.equal(realProfit(g, { price: price({ 'Greater ghostly ink': { id: 2, sell: 100, vol: 9000 } }) }).state, 'loss');
  assert.equal(realProfit(g, { price: () => null }), null); // geen prijs: niet gokken
  const luck = realProfit({ kph: 80, inputs: [{ n: 'Token', q: 80 }], outputs: [{ n: 'Scrim', q: 6.4 }] }, { price: (n) => (n === 'Token' ? { id: 3, buy: 1e5, vol: 900 } : { id: 4, sell: 2e6, vol: 40 }), cash: 5e7 }); assert.equal(luck.state, 'luck');
  assert.deepEqual(['Killing Nex: Angel of Death', 'Killing Nex (solo)', 'Making ghostly ink', 'Killing zombie spiders'].map((n) => bossOfMethod(n)?.key), ['aod', 'nex', undefined, undefined]);
});

test('lodestones: uit je achievements, plus wat je zelf afvinkt; alle 29 bestaan', () => {
  const T = JSON.parse(fs.readFileSync(new URL('../data/teleports/rs3.json', import.meta.url))).teleports.filter((t) => t.kind === 'lodestone');
  assert.equal(T.length, 29); assert.ok(T.some((t) => t.id === 'lode_city_of_um'));
  assert.equal(lodesOf(null, []), null); assert.deepEqual(lodesOf(['lode_yanille'], null), ['lode_yanille']);
  assert.deepEqual(lodesOf(['lode_yanille'], [1957, 1959, 5]).sort(), ['lode_lumbridge', 'lode_taverley', 'lode_yanille']);
  const p = lodePlan(T, lodesOf(null, [1957, 1959]), (q) => (q === 'Regicide' ? 'started' : 'none')), by = (id) => p.find((r) => r.l.id === id);
  assert.equal(by('lode_burthorpe').near.name, 'Taverley'); assert.equal(by('lode_burthorpe').near.dist, 104); assert.equal(by('lode_burthorpe').ok, true);
  assert.equal(by('lode_lunar_isle').ok, false); assert.equal(by('lode_tirannwn').ok, true); assert.equal(by('lode_lumbridge').have, true);
});

test('levels van nu: je log telt als hij voorloopt, nooit als hij achterloopt', () => {
  const s = [{ name: 'Thieving', level: 25, xp: 8000 }, { name: 'Magic', level: 50, xp: 101333 }];
  const r = freshSkills(s, { thieving: { level: 26, fine_xp: 87400 } }, [{ text: 'Levelled up Thieving.', details: 'I levelled my Thieving skill, I am now level 30.' }, { details: 'I levelled my Magic skill, I am now level 42.' }]);
  assert.equal(r[0].level, 30); assert.equal(r[0].xp, xpFor(30, 'Thieving')); assert.equal(r[0].live, true); assert.deepEqual(r[1], s[1]);
  assert.deepEqual(freshSkills(s, null, []), s);
});

test('eerlijke cijfers: je bank invullen is geen winst, een drop erna wel', () => {
  const D = 864e5, h = (d, total, q = {}, px = {}) => ({ t: d * D, total, q, px });
  const w = { counts: [{ t: 2.5 * D }], hist: [h(1, 36e6), h(2, 37e6), h(3, 127e6), h(4, 130e6)] };
  assert.equal(countedBetween(w, 1 * D, 5 * D), 90e6); assert.equal(earnedBetween(w, 1 * D, 5 * D), 4e6);
  assert.equal(countedBetween(w, 3 * D, 5 * D), 0); assert.equal(earnedBetween({ hist: [] }, 0, 1), null);
  // Een item erbij zetten telt niet als winst; kocht je het met je cash, dan verandert er niets
  assert.equal(earnedBetween({ hist: [h(1, 10e6), h(2, 17e6, { 5: 1 }, { 5: 7e6 })] }, 1 * D, 3 * D), 0);
  assert.equal(earnedBetween({ hist: [h(1, 10e6), h(2, 9.9e6, { 5: 1 }, { 5: 7e6 })] }, 1 * D, 3 * D), -0.1e6);
  assert.equal(emptyRun({ xp: 0, levels: 0, quests: [], flips: 0, kills: [] }), true); assert.equal(emptyRun({ xp: 0, levels: 0, quests: ['A'], flips: 0 }), false);
});

test('gear: draag je al het beste, dan hoef je niets te kopen', () => {
  const it = (n, s, t, x = {}) => ({ n, s, t, d: 0, b: [], missing: [], cost: 1e6, ...x }), core = ['head', 'torso', 'legs', 'hands', 'feet'];
  const mine = Object.fromEntries(core.map((k) => [k, it(`a ${k}`, k, 70)])), plan = Object.fromEntries(core.map((k) => [k, { now: mine[k], ups: [] }]));
  assert.deepEqual(betterNow(plan, mine, 'melee'), []); assert.equal(betterNow(plan, {}, 'melee'), null);
  assert.deepEqual(betterNow({ ...plan, head: { now: it('b', 'head', 80), ups: [] } }, mine, 'melee').map((x) => x.it.n), ['b']);
});

test('plan voor vandaag: elke stap heeft een reden, en een gok of te dure methode komt er niet in', () => {
  const m = (name, gp, o = {}) => ({ name, profit: gp * 2, status: 'ok', category: 'Processing', real: { gp, hours: 0.9, cost: 1e6, share: 0.1, state: 'ok', limit: null, ...o } });
  const { l, b } = boardOf(lv({ Necromancy: 76, Defence: 70, Constitution: 67, Prayer: 73 }), { done: ['hermod'] });
  const r = dayPlan({ lodes: [{ l: { id: 'x', x: 0, y: 10 }, name: 'Burthorpe', have: false, ok: true, near: { l: { x: 0, y: 0 }, name: 'Taverley', dist: 104 } }], knownLodes: true, quest: { n: 'Fishing Contest', len: 'Short', jumps: [{ skill: 'Fishing', from: 25, to: 27 }] }, money: [m('Gok', 9e6, { state: 'luck' }), m('Duur', 8e6, { share: 0.9 }), m('Ink', 3e6)], next: nextOf(l, b), board: b, cash: 1e7 });
  assert.deepEqual(r.steps.map((s) => s.kind), ['lode', 'quest', 'money', 'boss']); assert.equal(r.steps[2].title, 'Ink');
  for (const s of r.steps) { assert.ok(s.why.length && s.to && s.btn, s.id); assert.ok(!/undefined|NaN|null/.test(JSON.stringify(s)), JSON.stringify(s)); }
  assert.ok(r.skip.some(([n]) => n === 'Gok')); assert.deepEqual(dayPlan({}).steps, []);
});
