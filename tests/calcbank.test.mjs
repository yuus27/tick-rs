import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { plansFor, dryChance, prayerPlans, REAL } from '../web/src/lib/calcplan.js';
import { ROWS, POUCH, readEvaluator, applyCount, moveItem, needsCount, checkPrices, moves, everyOf, totalOf } from '../web/src/lib/count.js';
import { trainNow } from '../web/src/lib/trainnow.js';
import { fine } from '../web/src/lib/stages.js';
import { propose } from '../web/src/lib/propose.js';
import { lastDay } from '../web/src/lib/lastday.js';
import { xpFor } from '../web/src/lib/xp.js';
import { GAMES, skillMax } from '../web/src/lib/games.js';

const data = JSON.parse(fs.readFileSync(new URL('../data/training/rs3.json', import.meta.url)));
const mk = (o, rel = 'ok') => { const rows = Object.entries(o).map(([name, price], i) => ({ id: i + 1, name, price, realSell: price * 0.98, rel, vol: 1e6, limit: 10000 })); return { byName: Object.fromEntries(rows.map((r) => [r.name.toLowerCase(), r])), byId: Object.fromEntries(rows.map((r) => [r.id, r])) }; };
const bones = { 'Dragon bones': 960, 'Infernal ashes': 271, 'Dinosaur bones': 12908, 'Big bones': 155, 'Powder of burials': 461918 };
const all = (n) => Object.fromEntries(GAMES.rs3.skills.map((s) => [s, n]));

test('Calculators: elke skill geeft een plan, voor nieuw, midden en maxed, ook voor ironman', () => {
  const book = mk(bones);
  for (const lv of [1, 45, 80, 99]) for (const iron of [false, true]) for (const s of GAMES.rs3.skills) {
    const levels = all(lv), target = lv === 99 ? skillMax('rs3', s) : 99;
    if (target <= lv) continue;
    const plans = plansFor({ data, recipes: [], book, skill: s, xp: xpFor(lv, s), target, levels, quests: {}, iron });
    if (s === 'Prayer' && iron) continue;
    assert.ok(plans?.length, `${s} vanaf ${lv}${iron ? ' (ironman)' : ''} heeft geen plan`);
    assert.doesNotMatch(JSON.stringify(plans), /NaN|undefined/, `${s} ${lv}`);
    for (const p of plans) { assert.ok(p.title); if (p.hours != null) assert.ok(p.hours > 0 && p.hours < 5000, `${s} ${lv}: ${p.hours} uur`); }
  }
});
test('Prayer: duurder is sneller, en zonder betrouwbare prijs blijft de pagina niet leeg', () => {
  const p = prayerPlans({ need: 12e6, con: 30, book: mk(bones) });
  assert.ok(p.length >= 2); assert.ok(p.at(-1).hours <= p[0].hours); assert.ok(p.at(-1).gp >= p[0].gp);
  assert.ok(prayerPlans({ need: 12e6, con: 30, book: mk(bones, 'onbetrouwbaar') }).length, 'laatst bekende prijs telt als er niks beters is');
  assert.deepEqual(prayerPlans({ need: 12e6, con: 30, book: mk({}) }), []);
  assert.deepEqual(prayerPlans({ need: 0, con: 30, book: mk(bones) }), []);
  assert.ok(Object.keys(REAL).length >= 5);
});
test('drop dry', () => { assert.ok(Math.abs(dryChance(512, 700) - 0.2545) < 0.001); assert.equal(dryChance(1, 3), 0); assert.equal(dryChance(1, 0), 1); });

const EV = `Backpack 1,284,500\nWorn equipment: 14,310,200\nBanlk 46,918,740\nGrand exchange offers 2,4OO,000\nMoney pouch 38,204,116\nTotal 103,117,556`;
test('wealth evaluator: alleen goed als de som klopt met het totaal', () => {
  const r = readEvaluator(EV);
  assert.equal(r.ok, true); assert.equal(r.total, 103117556); assert.equal(r.v[POUCH], 38204116); assert.equal(r.v[2], 46918740); assert.equal(r.v[12], 0);
  const bad = readEvaluator(EV.replace('46,918,740', '46,918,140'));
  assert.equal(bad.ok, false); assert.equal(bad.v[12], null);
  assert.equal(readEvaluator('Hallo wereld 12').found, 0); assert.equal(readEvaluator('').ok, false); assert.equal(ROWS.length, 13);
});
test('tellen: dure items gaan van de rest af, en het totaal blijft gelijk', () => {
  const book = mk({ Lance: 9e6, Ring: 4e6 }), v = ROWS.map(() => 0); v[2] = 50e6; v[POUCH] = 10e6;
  let w = applyCount({ holdings: [{ id: 1, name: 'Lance', qty: 1 }] }, v, book, 1000);
  assert.equal(w.cash, 10e6); assert.equal(w.other, 41e6); assert.equal(totalOf(v), 60e6);
  w = moveItem(w, book.byId[2], 2, book); assert.equal(w.other, 33e6); assert.equal(w.holdings.length, 2);
  w = moveItem(w, book.byId[2], 0, book); assert.equal(w.other, 41e6); assert.equal(w.holdings.length, 1);
  const zonder = moveItem({ holdings: [] }, book.byId[1], 1, book); assert.equal(zonder.other, undefined);
  assert.equal(needsCount(w, 2000), false); assert.equal(needsCount(w, 8 * 864e5), true); assert.equal(needsCount({}), true);
});
test('prijscontrole: zo vaak als je kiest, van elk uur tot één keer per dag', () => {
  const H = 36e5, t0 = 1e12, w0 = { holdings: [{ id: 1, name: 'Lance', qty: 2 }] };
  assert.equal(everyOf({}), 6); assert.equal(everyOf({ priceHours: 24 }), 24); assert.equal(everyOf({ priceHours: 5 }), 6);
  let w = checkPrices(w0, mk({ Lance: 9e6 }), 1, t0); assert.equal(w.checks.length, 1);
  assert.equal(checkPrices(w, mk({ Lance: 9.5e6 }), 1, t0 + 0.5 * H), null, 'te vroeg');
  w = checkPrices(w, mk({ Lance: 9.5e6 }), 1, t0 + H); assert.equal(w.checks.length, 2);
  assert.equal(checkPrices(w, mk({ Lance: 9.5e6 }), 24, t0 + 20 * H), null, 'bij 24 uur nog niet');
  const m = moves(w, mk({ Lance: 9.5e6 }), t0 + H); assert.equal(m.sum, 1e6); assert.equal(m.up, 1); assert.equal(m.by[1].step, 5e5);
  // Nieuw item erbij: meteen een prijs, zonder een nieuwe controle
  const b2 = mk({ Lance: 9.6e6, Ring: 4e6 }), w2 = checkPrices({ ...w, holdings: [...w.holdings, { id: 2, name: 'Ring', qty: 1 }] }, b2, 1, t0 + 1.2 * H);
  assert.equal(w2.checks.length, 2); assert.equal(w2.checks.at(-1).px[2], 4e6); assert.equal(w2.checks.at(-1).px[1], 9.5e6);
  let l = w; for (let i = 2; i < 24 * 90; i++) l = checkPrices(l, mk({ Lance: 9e6 + i }), 1, t0 + i * H) || l;
  assert.ok(l.checks.length < 115, `${l.checks.length} controles bewaard`);
  assert.equal(checkPrices({ holdings: [] }, b2, 1), null); assert.equal(checkPrices(w0, null, 1), null);
  assert.ok(moves(l, mk({ Lance: 9e6 }), t0 + 90 * 24 * H).day);
});

test('trainen: per level een eigen methode bij Mining, en een seintje bij iets beters', () => {
  const l = fine('Mining', data.skills.Mining.methods), at = (n) => trainNow(l, { skill: 'Mining', level: n, xp: xpFor(n, 'Mining'), levels: all(n), quests: {} });
  assert.match(at(31).m.title, /Mithril/i); assert.equal(at(31).to, 40); assert.ok(at(31).hours > 0);
  assert.notEqual(at(45).m.title, at(31).m.title);
  for (const s of GAMES.rs3.skills) for (const n of [1, 30, 70, 99]) { const x = trainNow(data.skills[s]?.methods, { skill: s, level: n, xp: xpFor(n, s), levels: all(n), quests: {} }); if (x) assert.doesNotMatch(JSON.stringify(x), /NaN/, `${s} ${n}`); }
});
test('Goals: voorstellen passen bij je account', () => {
  const acc = (n) => GAMES.rs3.skills.map((name) => ({ name, level: n, xp: xpFor(n, name) }));
  for (const n of [1, 40, 75, 99]) {
    const l = propose({ skills: acc(n), training: data, ladder: null });
    assert.ok(l.length, `level ${n} heeft geen voorstel`); assert.doesNotMatch(JSON.stringify(l), /NaN|undefined/);
    for (const x of l.flat()) if (x.type === 'skill') assert.ok(x.level > n, `${x.name} is al gehaald`);
  }
  const boss = { status: 'open', b: { key: 'mole', n: 'Giant mole', t: 3 } };
  assert.ok(!JSON.stringify(propose({ skills: acc(20), training: data, ladder: { next: boss, styleLevel: 20, list: [] } })).includes('"type":"boss"'), 'geen boss die te zwaar is');
});
test('Progress: de laatste dag uit het Adventurer\'s Log', () => {
  const d = new Date(2026, 11, 20, 12).getTime();
  assert.equal(lastDay([]), null);
  const r = lastDay([{ k: 'quest', name: 'Oud', t: d - 3 * 864e5 }, { k: 'kill', name: 'Araxxor', boss: 'araxxor', n: 2, t: d }, { k: 'kill', name: 'Araxxor', boss: 'araxxor', n: 3, t: d + 1 }, { k: 'level', name: 'Magic', n: 50, t: d + 2 }, { k: 'level', name: 'Magic', n: 51, t: d + 3 }]);
  assert.equal(r.kills[0].n, 5); assert.deepEqual(r.ups, [['Magic', 51]]); assert.deepEqual(r.quests, []);
});
