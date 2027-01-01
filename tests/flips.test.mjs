// Flips in stappen, de kosten van een bond en de watchlist in groepen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanGroup, flipDone, flipFee, flipProfit, flipTax, grouped, isBond, moveFlip, openFlips, stepOf } from '../web/src/lib/flips.js';
import { buildItems } from '../web/src/lib/market.js';
import { flipStats, wealthNow } from '../web/src/lib/wealth.js';
import { diff, snapshot } from '../web/src/lib/session.js';
import { sellValue } from '../web/src/lib/pricebook.js';

const S = { rs3TaxPct: 2 }, now = Date.now();
test('stappen: van gepland naar klaar en terug, oude flips zijn klaar', () => {
  let j = { id: 1, step: 'plan', at: 1 }; const seen = [stepOf(j)];
  for (let i = 0; i < 4; i++) { j = moveFlip(j, 1, 5 + i); seen.push(stepOf(j)); }
  assert.deepEqual(seen, ['plan', 'buy', 'sell', 'done', 'done']); assert.equal(j.at, 7, 'klaar blijft klaar, de datum ook');
  assert.equal(stepOf(moveFlip(j, -1)), 'sell'); assert.equal(stepOf(moveFlip({ step: 'plan' }, -1)), 'plan'); assert.ok(flipDone({ id: 9 })); assert.ok(flipDone({ step: 'onzin' }));
});
test('winst: alleen een flip die klaar is telt mee', () => {
  const base = { game: 'rs3', name: 'Rune bar', qty: 100, buy: 1000, sell: 1100, at: now }, l = [{ ...base, id: 'a' }, { ...base, id: 'b', step: 'plan' }, { ...base, id: 'c', step: 'buy' }, { ...base, id: 'd', step: 'sell' }];
  assert.equal(flipProfit('rs3', base, S), 7800);
  const f = flipStats(l, 'rs3', S); assert.equal(f.count, 1); assert.equal(f.total, 7800); assert.equal(f.taxPaid, 2200);
  assert.equal(wealthNow({ cash: 1000, cashAt: 1, holdings: [] }, l, 'rs3', 'rs3:x', S, { byId: {} }).cashNow, 8800);
  const o = openFlips(l, 'rs3', S); assert.deepEqual(o.open.map((x) => x.id), ['d', 'c', 'b']); assert.equal(o.expect, 23400); assert.equal(o.tied, 200000, 'gepland kost nog niets');
});
test('sessie: een flip die tijdens de sessie klaar komt telt mee', () => {
  const j = { id: 'x', game: 'rs3', name: 'Coal', qty: 10, buy: 100, sell: 200, step: 'sell' }, p = { skills: [] }, start = snapshot('rs3', p, {}, [j]);
  assert.equal(diff('rs3', start, snapshot('rs3', p, {}, [j]), {}, [j], S).flips, 0);
  const d = diff('rs3', start, snapshot('rs3', p, {}, [j]), {}, [moveFlip(j, 1)], S); assert.equal(d.flips, 1); assert.equal(d.gp, 960);
});
test('bond: geen GE-tax, wel 10% om hem tradeable te maken', () => {
  for (const x of [{ id: 29492 }, { itemId: 13190 }, { name: 'Bond' }, { name: 'old school bond' }]) assert.ok(isBond(x)); for (const x of [{ name: 'Bonds of war' }, { id: 1, name: 'Ring' }, null]) assert.ok(!isBond(x));
  const j = { name: 'Bond', qty: 1, buy: 128e6, sell: 134e6, guide: 131e6 }; assert.equal(flipTax('rs3', j, S), 0); assert.equal(flipFee(j), 13.1e6); assert.equal(flipProfit('rs3', j, S), 6e6 - 13.1e6); assert.equal(flipProfit('rs3', { ...j, owned: true }, S), 6e6);
  const m = [{ id: 29492, name: 'Bond', limit: 150 }, { id: 2363, name: 'Rune bar', limit: 100 }], t = Math.round(now / 1000), p = { high: 134e6, low: 128e6, highTime: t, lowTime: t };
  const [b, r] = buildItems('rs3', m, { 29492: p, 2363: { ...p, high: 1100, low: 1000 } }, {}, S, 130e6); assert.equal(b.fee, 13e6); assert.equal(b.tax, 0); assert.equal(b.margin, -7e6); assert.equal(b.realSell, 128e6); assert.equal(r.margin, 78); assert.equal(r.fee, undefined);
  assert.equal(buildItems('rs3', m, { 29492: p }, {}, S)[0].fee, 13.1e6, 'zonder guide price het midden'); assert.equal(sellValue({ id: 29492, name: 'Bond', sell: 128e6 }, 'rs3', S), 128e6);
});
test('watchlist: groepen op volgorde, onbekende groep valt terug', () => {
  const l = [{ id: 1, g: 'B' }, { id: 2 }, { id: 3, g: 'A' }, { id: 4, g: 'weg' }]; assert.deepEqual(grouped(l, ['A', 'B', 'C']).map((x) => [x.g, x.items.map((i) => i.id)]), [['A', [3]], ['B', [1]], ['C', []], [null, [2, 4]]]);
  assert.deepEqual(grouped([], ['A']).map((x) => x.g), ['A']); assert.equal(cleanGroup('  Nacht   flips '), 'Nacht flips');
});
