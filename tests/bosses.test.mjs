import test from 'node:test';
import assert from 'node:assert/strict';
import { dropChance, compactBossDrops, compactUpdate, compactTitle } from '../server/rs3wiki.js';
import { ladder, bossValue, killsOf, bestStyle, RS3_BOSSES } from '../web/src/lib/bosses.js';
import { priceMove, mentioned, DAY } from '../web/src/lib/patch.js';
import { sortTitles, titleParts, missText } from '../web/src/lib/titles.js';
import { ART } from '../server/art.js';

const by = (l, k) => l.list.find((x) => x.b.key === k);

test('drops: kans, juiste versie en onbekende kansen', () => {
  assert.equal(dropChance('Always'), 1);
  assert.equal(dropChance('1/1,000'), 0.001);
  assert.equal(dropChance('Varies'), null);
  const d = (n, r, from, lo = 1, hi = lo) => ({ item_name: n, drop_json: JSON.stringify({ 'Dropped item': n, Rarity: r, 'Dropped from': from, 'Quantity Low': lo, 'Quantity High': hi, Rolls: 2 }) });
  const c = compactBossDrops([d('Munt', 'Always', 'X#Normal', 10, 20), d('Helm', '1/100', 'X#Hard Mode'), d('Kap', 'Varies', 'X'), d('undefined', '1/5', 'X')], ['', 'Normal']);
  assert.deepEqual(c, { drops: [{ n: 'Munt', p: 1, q: 30, lo: 10, hi: 20 }], unknown: 1, vary: ['Kap'] });
  assert.equal(bossValue({}, c, () => 2).ev, 60);
  assert.equal(bossValue({ ev: false }, c, () => 2).ev, null);
  assert.equal(bossValue({}, c, () => null).ev, null);
});

test('ladder: eisen, kills, immuniteit en de volgende boss', () => {
  const levels = { Necromancy: 74, Magic: 28, Ranged: 57, Attack: 40, Strength: 31, Constitution: 64, Summoning: 20 };
  assert.deepEqual(bestStyle(levels), ['Necromancy', 74]);
  const l = ladder({ levels, tally: [{ name: 'Giant moles', n: 3 }], questDone: (q) => (q === 'The Spirit of War' ? true : false) });
  assert.equal(by(l, 'mole').status, 'done');
  assert.equal(by(l, 'graardor').status, 'locked');
  assert.deepEqual(by(l, 'graardor').miss, ['Strength 70', 'Troll Stronghold']);
  assert.equal(by(l, 'rex').immune, true);
  assert.equal(l.next.b.key, 'hermod');
  // Zonder de quest is Hermod dicht en is de eerstvolgende open boss aan de beurt
  assert.equal(ladder({ levels, tally: [], questDone: () => false }).next.b.key, 'mole');
  // Laag Necromancy-level: niet naar Hermod sturen
  assert.equal(ladder({ levels: { Necromancy: 30 }, questDone: () => true }).next.b.key, 'mole');
  // Melee kan Hermod niet aanvallen
  assert.equal(by(ladder({ levels: { Attack: 90 }, questDone: () => true }), 'hermod').immune, true);
  // Alles gehad: geen volgende
  assert.equal(ladder({ levels, manual: RS3_BOSSES.map((b) => b.key) }).next, null);
  assert.equal(killsOf(RS3_BOSSES.find((b) => b.key === 'kree'), [{ name: "Kree’arra", n: 2 }]), 2);
  assert.ok(RS3_BOSSES.every((b) => ART[`rs3-boss-${b.key}`]));
});

test('patch-impact: prijs ervoor en erna, en genoemde items', () => {
  const at = Date.UTC(2026, 11, 14), now = at + 5 * DAY;
  const p = (t, v) => ({ t: t / 1000, hi: v, lo: v });
  const m = priceMove([p(at - 5 * DAY, 1), p(at - 2 * DAY, 100), p(at - DAY, 110), p(at - 3600e3, 9999), p(at + DAY, 50), p(now - 3600e3, 121)], at, now);
  assert.equal(m.before, 110); assert.equal(m.after, 121); assert.ok(Math.abs(m.pct - 0.1) < 1e-9);
  assert.equal(priceMove([p(now, 5)], at, now), null);
  assert.deepEqual(mentioned('Onyx bolts and Dragon bolts were changed; coal too.', [{ name: 'Onyx bolts' }, { name: 'Onyx bolts (e)' }, { name: 'Coal' }, { name: 'Dragon bolt' }]).map((x) => x.name), ['Onyx bolts']);
  const u = compactUpdate('Update:Test', 1797249600, '[[File:Test update header.jpg|580px]]\n[[Dragon bolts|bolts]] and [https://x.y the blog]');
  assert.equal(u.n, 'Test'); assert.equal(u.im, 'Test update header.jpg'); assert.match(u.text, /bolts and the blog/);
});

test('titles: kleur, plek, quest en varianten', () => {
  const qs = new Set(['New Foundations', 'Rune Mysteries', 'Stolen Hearts']);
  const mk = (name, position, q, c, title) => compactTitle(JSON.stringify({ name, position, source: 'Quest', notes: `[[${q}]]`, title: title || `<span style="color:${c}">${name}</span> [Name]` }), qs);
  const red = mk('the Red', 'Suffix', 'Rune Mysteries', '#F50202');
  assert.equal(red.c, '#F50202'); assert.equal(red.q, 'Rune Mysteries'); assert.equal(red.pre, undefined);
  const s = sortTitles([red, mk('Duchess', 'Prefix', 'New Foundations', '#c86400'), mk('Duke', 'Prefix', 'New Foundations', '#C86400'), mk('Don', 'Prefix', 'Stolen Hearts', '#C12006')], { questStatus: (q) => (q === 'Stolen Hearts' ? 'none' : 'done'), missing: { 'Stolen Hearts': { levels: [], quests: [], qp: 0 } } });
  assert.equal(s.count, 2); assert.ok(s.wall.some((t) => t.n === 'Duke') && !s.wall.some((t) => t.n === 'Duchess')); assert.equal(s.own.length, 3);
  assert.deepEqual(s.quests.map((q) => [q.q, q.ready]), [['Stolen Hearts', true]]);
  assert.equal(missText({ ready: false, miss: { levels: [['Magic', 60, 28]], quests: ['A', 'B'], qp: 0 } }), 'Je mist nog Magic 60 en A en 1 meer');
  assert.deepEqual(titleParts({ n: 'TzHaar-', pre: 1 }), { before: 'TzHaar-', gap: '', after: '' });
  assert.equal(titleParts({ n: 'the World Guardian', co: 1 }).gap, ', ');
});
