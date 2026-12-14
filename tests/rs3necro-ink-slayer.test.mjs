// Necromancy-overzicht, ghostly ink-calculator met koop-limiet, en de Slayer-takenvergelijking
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { necroOverview, unlockOf, necroPiece, missingText } from '../web/src/lib/rs3necro.js';
import { inkCalc, inkRecipe, INKS, limitState, activeLimits, dueResets, LIMIT_MS, pruneBuys } from '../web/src/lib/rs3ink.js';
import { parseUnlock, eligibility, slayerCompare, parseSlayerTable, missingLabel } from '../web/src/lib/rs3slayer.js';

// ---------- Necromancy ----------
test('necroPiece en unlockOf: lijnen, tiers en Kili-taken', () => {
  assert.deepEqual(necroPiece('Deathwarden robe top (tier 70)'), { line: 'warden', piece: 'robe top', tier: 70 });
  assert.deepEqual(necroPiece('Deathdealer hood (tier 90)'), { line: 'dealer', piece: 'hood', tier: 90 });
  assert.deepEqual(necroPiece('Skull lantern (tier 40)'), { line: 'skull', piece: 'Skull lantern', tier: 40 });
  assert.equal(necroPiece('Rune platebody'), null);
  assert.deepEqual(unlockOf('warden', 10), { quests: [], tasks: [] });
  assert.deepEqual(unlockOf('warden', 20), { quests: ['Kili Row'], tasks: [] });
  assert.deepEqual(unlockOf('skull', 60), { quests: [], tasks: ["Kili's Knowledge IV"] });
  assert.deepEqual(unlockOf('warden', 70), { quests: ['The Spirit of War'], tasks: ["Kili's Knowledge V"] });
  assert.deepEqual(unlockOf('dealer', 80), { quests: ['The Spirit of War'], tasks: ["Kili's Knowledge VI (power)"] });
  assert.deepEqual(unlockOf('skull', 90).tasks, ["Kili's Knowledge VII", "Kili's Knowledge VII (power)"]);
});

const gear = {
  items: [
    { n: 'Death guard (tier 50)', s: 'mh', t: 50, tr: 1, r: [['Necromancy', 50]] },
    { n: 'Death guard (tier 60)', s: 'mh', t: 60, tr: 1, r: [['Necromancy', 60]] },
    { n: 'Skull lantern (tier 60)', s: 'ohw', t: 60, tr: 1, r: [['Necromancy', 60]] },
    { n: 'Skull lantern (tier 50)', s: 'ohw', t: 50, tr: 1, r: [['Necromancy', 50]] },
    { n: 'Deathwarden robe top (tier 70)', s: 'torso', t: 70, tr: 1, r: [['Necromancy', 70], ['Defence', 70]] },
    { n: 'Rune platebody', s: 'torso', t: 50, tr: 1 },
  ],
  make: {
    'Death guard (tier 60)': [{ sk: [['Smithing', 55, 300]], m: [['Death guard (tier 50)', 1], ['Necronium bar', 10]], oq: 1 }],
    'Skull lantern (tier 60)': [{ sk: [['Smithing', 55, 300]], m: [['Skull lantern (tier 50)', 1], ['Necronium bar', 6], ['Onbekend ding', 1]], oq: 1 }],
    'Deathwarden robe top (tier 70)': [{ sk: [['Crafting', 65, 500]], m: [['Spider silk', 20]], oq: 1, f: 'Soul forge' }],
  },
};
const prices = { 'Necronium bar': 2000, 'Spider silk': 100, 'Death guard (tier 60)': 900000, 'Skull lantern (tier 60)': 800000, 'Deathwarden robe top (tier 70)': 3000000, 'Death guard (tier 50)': 300000, 'Skull lantern (tier 50)': 250000 };
const cost = (r) => { let c = 0; const missing = []; for (const [n, q] of r.m) { if (prices[n] == null) missing.push(n); else c += prices[n] * q; } return { cost: c, missing }; };

test('necroOverview: nu, volgende stap, upgradekosten zonder het vorige stuk en wat er mist', () => {
  const done = new Set(["Kili's Knowledge III"]);
  const o = necroOverview(gear, {
    levels: { Necromancy: 62, Smithing: 50, Defence: 60, Crafting: 70 },
    questDone: (q) => (q === 'The Spirit of War' ? false : true),
    taskDone: (t) => (done.has(t) ? true : t === "Kili's Knowledge IV" ? null : false),
    crafted: new Set(['Death guard (tier 50)', 'Skull lantern (tier 50)']),
    price: (n) => prices[n] ?? null, cost,
  });
  const sk = o.skull;
  assert.deepEqual(sk.rows.map((r) => r.tier), [50, 60]);
  assert.equal(sk.now.tier, 50, 'tier 50 zelf gemaakt en draagbaar');
  assert.equal(sk.next.tier, 60);
  const t60 = sk.next;
  assert.equal(t60.status, 'nog-niet', 'Smithing 50 < 55 om te maken');
  assert.ok(t60.missing.some((m) => m.kind === 'level' && m.skill === 'Smithing' && m.level === 55 && m.why === 'maken'));
  assert.ok(t60.missing.some((m) => m.kind === 'task' && m.unknown), 'Kili IV onbekend → afvinken');
  // Upgradekosten: vorig stuk telt niet; lantern heeft een grondstof zonder prijs → telt toch de rest
  const guard = t60.pieces.find((p) => p.piece === 'Death guard');
  assert.equal(guard.craft.cost, 20000);
  assert.equal(guard.prev, 'Death guard (tier 50)');
  const lantern = t60.pieces.find((p) => p.piece === 'Skull lantern');
  assert.equal(lantern.craft.cost, 12000);
  assert.deepEqual(lantern.craft.missingPrices, ['Onbekend ding']);
  assert.equal(t60.upgradeCost, 32000);
  assert.equal(t60.buyCost, 1700000);
  // Deathwarden 70: Defence te laag om te dragen, Spirit of War niet gedaan
  const w = o.warden.next;
  assert.equal(w.tier, 70);
  assert.equal(w.unlockOk, false);
  assert.ok(w.missing.some((m) => m.kind === 'level' && m.skill === 'Defence' && m.why === 'dragen'));
  assert.ok(w.missing.some((m) => m.kind === 'quest' && m.n === 'The Spirit of War'));
  assert.equal(o.warden.now, null);
  assert.ok(missingText(w.missing.find((m) => m.kind === 'quest')).includes('The Spirit of War'));
  assert.equal(o.dealer.rows.length, 0);
});

test('necroOverview: alles gehaald maar nog niet zelf gemaakt → "maken"', () => {
  const o = necroOverview(gear, {
    levels: { Necromancy: 99, Smithing: 99, Defence: 99, Crafting: 99 },
    questDone: () => true, taskDone: () => true, crafted: new Set(['Death guard (tier 50)', 'Skull lantern (tier 50)', 'Death guard (tier 60)']), price: () => null, cost,
  });
  assert.equal(o.skull.rows[1].status, 'maken', 'lantern 60 nog niet gemaakt');
  assert.equal(o.skull.now.tier, 50);
  assert.equal(o.skull.rows[1].buyCost, null, 'zonder prijzen geen totaal');
  // Levels oké, maar de Kili-taak is onbekend → eerst afvinken, niet "kun je maken"
  const o2 = necroOverview(gear, { levels: { Necromancy: 99, Smithing: 99 }, questDone: () => true, taskDone: () => null, cost });
  assert.equal(o2.skull.rows[1].status, 'controleren');
  assert.equal(o2.skull.rows[1].unlockOk, null);
});

// ---------- Ghostly ink ----------
const book = (rows) => ({ byName: Object.fromEntries(Object.entries(rows).map(([n, o]) => [n.toLowerCase(), { name: n, price: o.p, buy: o.buy ?? o.p, sell: o.p, realSell: o.real ?? o.p, limit: o.limit ?? null, vol: o.vol ?? null, rel: o.rel || 'ok', relWhy: [] }])) });

test('inkCalc: kosten (instant buy), winst (realistische verkoop), per uur, GP/XP en de koop-limiet', () => {
  const b = book({
    'Lesser necroplasm': { p: 30, buy: 32, limit: 50000 }, 'Vial of water': { p: 10, limit: 10000 }, Ashes: { p: 40, limit: 10000 },
    'Regular ghostly ink': { p: 1000, real: 900, limit: 10000, vol: 5000 },
    'Greater necroplasm': { p: 100, limit: 50000 }, 'Greater ghostly ink': { p: 1500 },
  });
  const [reg, gr, pow] = inkCalc(b, { levels: { Necromancy: 65 }, perHour: 2600 });
  assert.equal(reg.cost, 20 * 32 + 10 + 40);
  assert.equal(reg.sell, 900);
  assert.equal(reg.profit, 900 - 690);
  assert.equal(reg.profitPerHour, 210 * 2600);
  assert.equal(reg.xpPerHour, 21 * 2600);
  assert.ok(Math.abs(reg.gpPerXp - -10) < 1e-9, 'winst = negatieve kosten per XP');
  assert.equal(reg.limitInks, 2500, '50.000 necroplasm / 20 per inkt');
  assert.ok(Math.abs(reg.limitMinutes - (2500 / 2600) * 60) < 1e-9);
  assert.equal(reg.profitPerWindow, 210 * 2500);
  assert.equal(reg.can, true);
  assert.equal(gr.can, true);
  assert.equal(pow.can, false);
  assert.equal(pow.profit, null, 'geen prijzen → geen winst');
  assert.deepEqual(pow.missing.sort(), ['Powerful necroplasm']);
});

test('inkRecipe: wiki-recept gaat voor', () => {
  const r = inkRecipe(INKS[0], [{ o: 'Regular ghostly ink', oq: 1, sk: [['Necromancy', 20, 21]], m: [['Lesser necroplasm', 20], ['Vial of water', 1], ['Ashes', 1]] }]);
  assert.equal(r.fromWiki, true);
  assert.equal(inkRecipe(INKS[2], []).fromWiki, false);
  assert.deepEqual(inkRecipe(INKS[2], []).m[0], ['Powerful necroplasm', 20]);
});

test('koop-limiet: venster van 4 uur vanaf de eerste aankoop, meldingen één keer', () => {
  const t0 = 1_000_000_000_000;
  const buys = [{ item: 'Lesser necroplasm', qty: 30000, at: t0 }, { item: 'Lesser necroplasm', qty: 15000, at: t0 + 3600e3 }, { item: 'Ashes', qty: 100, at: t0 + 600e3 }];
  const s = limitState(buys, 'Lesser necroplasm', 50000, t0 + 2 * 3600e3);
  assert.deepEqual([s.used, s.left, s.resetAt, s.active], [45000, 5000, t0 + LIMIT_MS, true]);
  assert.equal(limitState(buys, 'Lesser necroplasm', 50000, t0 + LIMIT_MS).active, false, 'na 4 uur vrij');
  // Nieuwe aankoop ná het venster begint een nieuw venster
  const s2 = limitState([...buys, { item: 'Lesser necroplasm', qty: 1000, at: t0 + LIMIT_MS + 60e3 }], 'Lesser necroplasm', 50000, t0 + LIMIT_MS + 120e3);
  assert.deepEqual([s2.used, s2.left], [1000, 49000]);
  const act = activeLimits(buys, { 'Lesser necroplasm': 50000 }, t0 + 2 * 3600e3);
  assert.deepEqual(act.map((x) => x.item), ['Lesser necroplasm', 'Ashes']);
  assert.equal(act[1].left, null, 'zonder bekende limiet');
  // Meldingen
  assert.deepEqual(dueResets(buys, new Set(), t0 + 3600e3), []);
  const due = dueResets(buys, new Set(), t0 + LIMIT_MS + 700e3);
  assert.deepEqual(due.map((d) => d.item).sort(), ['Ashes', 'Lesser necroplasm']);
  assert.deepEqual(dueResets(buys, new Set(due.map((d) => `${d.item}@${d.start}`)), t0 + LIMIT_MS + 700e3), []);
  assert.equal(pruneBuys(buys, t0 + 25 * 3600e3).length, 0);
});

// ---------- Slayer ----------
test('parseUnlock: skills, combat, quests, "of" en Morytania', () => {
  const u = parseUnlock("68 Slayer, 75 combat level, 60 Magic, Morytania access");
  assert.deepEqual(u.skills, { Slayer: 68, Magic: 60 });
  assert.equal(u.combat, 75);
  // Morytania is geen quest-eis meer (Priest in Peril is sinds 2012 niet nodig): alleen een opmerking
  assert.deepEqual(u.quests, []);
  assert.deepEqual(u.other.map((o) => o.n), ['Morytania']);
  assert.equal(eligibility(u, { levels: { Slayer: 68, Magic: 60 }, combat: 80 }).ok, true);
  const v = parseUnlock('65 Slayer, What Lies Below or partial completion of Desert Treasure');
  assert.deepEqual(v.anyOf[0], [{ n: 'What Lies Below', partial: false }, { n: 'Desert Treasure', partial: true }]);
  assert.deepEqual(parseUnlock('42 Slayer, partial completion of Rum Deal').quests, [{ n: 'Rum Deal', partial: true }]);
  assert.deepEqual(parseUnlock('Slayer 40, Defence 20').skills, { Slayer: 40, Defence: 20 });
  assert.equal(parseUnlock('80 Combat').combat, 80);
  assert.deepEqual(parseUnlock(''), { skills: {}, combat: 0, quests: [], anyOf: [], other: [] });
});

test('eligibility: ok, mist, onbekend', () => {
  const qs = { 'Cabin Fever': 'done', 'Rum Deal': 'started', 'What Lies Below': 'none', 'Desert Treasure': 'none' };
  const ctx = { levels: { Slayer: 60 }, combat: 90, questStatus: (n) => qs[n] ?? null };
  assert.equal(eligibility(parseUnlock('58 Slayer, Cabin Fever'), ctx).ok, true);
  assert.equal(eligibility(parseUnlock('42 Slayer, partial completion of Rum Deal'), ctx).ok, true);
  const dd = eligibility(parseUnlock('65 Slayer, What Lies Below or partial completion of Desert Treasure'), ctx);
  assert.equal(dd.ok, false);
  assert.equal(dd.missing.length, 2);
  assert.ok(missingLabel(dd.missing[1]).startsWith('één van'));
  assert.equal(eligibility(parseUnlock('Legends\' Quest'), ctx).ok, null, 'quest zonder status');
  assert.equal(eligibility(parseUnlock('80 combat level'), { ...ctx, combat: null }).ok, null);
});

test('slayerCompare: kansen, gemiddelde XP per taak, blokkeren en overslaan', () => {
  const tasks = [
    { n: 'A', a: [100, 100], xp: [10, 10], u: '', w: 10 },
    { n: 'B', a: [100, 100], xp: [100, 100], u: '', w: 10 },
    { n: 'C', a: [50, 50], xp: [200, 200], u: '80 Slayer', w: 20 },
    { n: 'D', a: [100, 100], xp: [0, 50], u: '', w: 20 },
  ];
  const r = slayerCompare(tasks, { levels: { Slayer: 60 } });
  assert.equal(r.poolSize, 3, 'C is te hoog');
  assert.equal(r.totalWeight, 40);
  const by = Object.fromEntries(r.rows.map((x) => [x.n, x]));
  assert.equal(by.C.p, 0);
  assert.equal(by.D.p, 0.5);
  assert.equal(by.D.xpKill, 50, 'min 0 → max');
  assert.equal(by.D.xpGuess, true);
  assert.equal(r.avgXpPerTask, (10 * 1000 + 10 * 10000 + 20 * 5000) / 40);
  assert.equal(r.blockAdvice[0].n, 'A', 'A blokkeren levert het meest op');
  assert.ok(r.blockAdvice[0].gain > 0);
  assert.deepEqual(r.skipAdvice.map((x) => x.n), ['A']);
  // Met A geblokkeerd en D overslaan
  const r2 = slayerCompare(tasks, { levels: { Slayer: 60 }, blocks: ['A'], skips: ['D'], xpKill: { B: 120 }, skipCost: 30 });
  assert.equal(r2.totalWeight, 30);
  assert.equal(r2.avgXpPerTask, 100 * 120);
  assert.ok(Math.abs(r2.skipRate - 20 / 30) < 1e-9);
  assert.ok(Math.abs(r2.skipsPerTask - 2) < 1e-9, 'q/(1-q)');
  assert.ok(Math.abs(r2.pointsPerTask - 60) < 1e-9);
});

test('parseSlayerTable: kolommen, colspan, eis-iconen en de totaalregel', () => {
  const html = `<table class="wikitable"><tr><th rowspan="2">Monster</th><th colspan="2">Amount</th><th colspan="2">Combat level</th><th colspan="2">Slayer experience</th><th rowspan="2">Unlock requirements</th><th rowspan="2">Weighting</th></tr>
  <tr><th>Min</th><th>Max</th><th>Min</th><th>Max</th><th>Min</th><th>Max</th></tr>
  <tr><td><img alt="Aberrant spectre.png" src="x"> <a href="/w/Aberrant_spectre" title="Aberrant spectre">Aberrant spectres</a></td><td>110</td><td>170</td><td>72</td><td>84</td><td>45.4</td><td>123.2</td><td><span class="scp" data-skill="Slayer" data-level="60"><img alt="Slayer-icon.png"></span>, Morytania access</td><td>15</td></tr>
  <tr><td><a>Fire giants</a></td><td>110</td><td>170</td><td>21</td><td>138</td><td colspan="2">161.2</td><td><img alt="Combat"> 50</td><td>10</td></tr>
  <tr><td>Brine rats</td><td>110</td><td>170</td><td colspan="2">43</td><td colspan="2">43.2</td><td>47 Slayer<br><a>Olaf&#39;s Quest</a></td><td>10</td></tr>
  <tr><th colspan="8">Total weight</th><td>35</td></tr></table>`;
  const t = parseSlayerTable(html);
  assert.equal(t.length, 3);
  assert.deepEqual(t[0], { n: 'Aberrant spectres', a: [110, 170], cb: [72, 84], xp: [45.4, 123.2], u: '60 Slayer, Morytania access', w: 15 });
  assert.deepEqual(t[1].xp, [161.2, 161.2]);
  assert.equal(parseUnlock(t[1].u).combat, 50);
  assert.deepEqual(t[2].cb, [43, 43]);
  assert.deepEqual(parseUnlock(t[2].u).quests.map((q) => q.n), ["Olaf's Quest"]);
  assert.deepEqual(parseUnlock(t[2].u).skills, { Slayer: 47 });
  assert.deepEqual(parseSlayerTable('<p>niets</p>'), []);
});

test('meegeleverde Chaeldar-lijst: 35 taken, totaal gewicht 388', () => {
  const d = JSON.parse(fs.readFileSync(new URL('../data/slayer/Chaeldar.json', import.meta.url), 'utf8'));
  assert.equal(d.tasks.length, 35);
  assert.equal(d.tasks.reduce((a, t) => a + t.w, 0), 388);
  assert.equal(d.total, 388);
  for (const t of d.tasks) assert.ok(t.a[0] <= t.a[1] && t.xp[0] <= t.xp[1], t.n);
  const r = slayerCompare(d.tasks, { levels: { Slayer: 99, Magic: 99, Defence: 99 }, combat: 138, questStatus: () => 'done' });
  assert.equal(r.poolSize, 35);
  assert.ok(r.avgXpPerTask > 0);
});
