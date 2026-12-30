// De lijn naar je volgende boss: gear, geld, training en de boss passen bij elkaar
import test from 'node:test';
import assert from 'node:assert/strict';
import { chainOf, rankBuys } from '../web/src/lib/chain.js';

const ring = { slot: 'ring', it: { n: "Occultist's ring", s: 'ring', b: [0, 0, 0, 24.7] }, from: { n: 'Ring of death', b: [0, 0, 0, 20] }, cost: 7.2e6 };
const wand = { slot: 'mh', it: { n: 'Death guard (tier 80)', s: 'mh', t: 80, ad: 1200 }, from: { ad: 1000, t: 70 }, cost: 30e6 };
const next = (o = {}) => ({ ok: true, x: { b: { key: 'kril', n: "K'ril Tsutsaroth" }, quests: [], skills: [] }, a: { verdict: 'ready', no: [], soft: [] }, ...o });
const money = { name: 'Making urns', profit: 7e6, real: { gp: 7e6 } }, set = { tier: 80, items: { torso: { missing: [{ skill: 'Necromancy', level: 80 }], make: [], price: 1 } } };
const go = (o) => chainOf({ next: next(), gear: { better: [wand, ring], next: set }, cash: 36e6, money, levels: { Necromancy: 76 }, ...o });
const step = (c, k) => c.steps.find((s) => s.kind === k);

test('gear: eerst wat het meeste doet binnen de helft van je cash', () => {
  assert.equal(rankBuys([wand, ring], 'necromancy', 36e6)[0].it.n, "Occultist's ring");
  assert.equal(rankBuys([wand, ring], 'necromancy', 90e6)[0].it.n, 'Death guard (tier 80)');
  assert.deepEqual(rankBuys(null, 'necromancy'), []);
});
test('geld en training horen bij diezelfde keuze', () => {
  const c = go();
  assert.deepEqual(c.steps.map((s) => s.kind), ['gear', 'money', 'skill', 'boss']);
  assert.equal(step(c, 'gear').title, "Occultist's ring"); assert.match(step(c, 'money').text, /genoeg.*terugverdiend/); assert.equal(step(c, 'skill').title, 'Necromancy 80');
  assert.match(step(go({ cash: 7e6 }), 'money').text, /^Nog 32 minuten sparen/); // 7,2M kost de helft van 14,4M; op 7M mis je 3,7M
});
test('kun je de boss nog niet aan, dan traint tick. wat hij vraagt', () => {
  const c = go({ next: next({ ok: false, a: { verdict: 'no', no: [{ skill: 'Strength', need: 70, have: 61 }], soft: [], checks: [] } }) });
  assert.equal(step(c, 'skill').title, 'Strength 70'); assert.match(step(c, 'skill').text, /K'ril/); assert.match(step(c, 'boss').text, /nog niet/);
});
test('weinig gegevens geeft geen gok', () => {
  assert.equal(chainOf({ next: null }), null);
  assert.equal(step(go({ gear: { better: null, next: null } }), 'gear').title, 'Vink je gear af');
  assert.equal(step(go({ gear: { better: [{ ...ring, cost: null }], next: null } }), 'gear').title, 'Nu niets te koop'); // wel beter, maar alleen als drop
  assert.equal(step(go({ gear: { better: [], next: null }, money: null }), 'gear').title, 'Koop nu niets');
});
