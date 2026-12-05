import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRs3Points, RS3_SETS, stripWiki, fetchRs3Points } from '../server/rs3points.js';

const set = (key) => RS3_SETS.find((s) => s.key === key);
const row = (page_name, x, y, extra = {}) => ({ page_name, type: 'generic', x: [x], y: [y], plane: 0, mapid: 28, ...extra });

test('banken: lijstpagina overslaan, wikipagina meegeven', () => {
  const pts = buildRs3Points([{ set: set('rs3_bank'), rows: [row('Varrock west bank', 3185, 3436), row('List of bank locations', 1, 1)] }]);
  assert.deepEqual(pts, [['rs3_bank', 3185, 3436, 0, 28, 'Varrock west bank', 'Varrock west bank']]);
});

test('bomen van dezelfde soort dicht bij elkaar worden één punt', () => {
  const pts = buildRs3Points([{ set: set('rs3_tree'), rows: [row('Oak tree', 3190, 3240), row('Oak tree', 3195, 3245), row('Oak tree', 3260, 3240)] }]);
  assert.equal(pts.length, 2);
});

test('werkplekken krijgen een Nederlandse naam', () => {
  const pts = buildRs3Points([{ set: set('rs3_station'), rows: [row('Anvil', 3188, 3426), row('Spinning wheel', 3209, 3213)] }]);
  assert.deepEqual(pts.map((p) => p[5]), ['Aambeeld', 'Spinnewiel']);
  assert.equal(pts[0][6], 'Anvil');
});

test('teleport-bestemmingen: samenvoegen per plek, ladingen en locators weg', () => {
  const pts = buildRs3Points([{ set: set('rs3_tele'), rows: [
    row('Games necklace', 2520, 3571, { type: 'teleport destination', title: '[[Barbarian Outpost]] [[File:P2P icon.png|30px|link=Members]]' }),
    row('Games necklace (c)', 2520, 3571, { type: 'teleport destination', title: '[[Barbarian Outpost]]' }),
    row('Superior locator', 3000, 3000, { type: 'teleport destination', title: 'x' }),
  ] }]);
  assert.deepEqual(pts, [['rs3_tele', 2520, 3571, 0, 28, 'Games necklace: Barbarian Outpost', 'Games necklace']]);
});

test('meerdere coördinaten op één rij en ontbrekende mapid', () => {
  const pts = buildRs3Points([{ set: set('rs3_shop'), rows: [{ page_name: 'Winkel', x: [10, 500], y: [20, 600], plane: 1 }] }]);
  assert.deepEqual(pts, [['rs3_shop', 10, 20, 1, -1, 'Winkel', 'Winkel'], ['rs3_shop', 500, 600, 1, -1, 'Winkel', 'Winkel']]);
});

test('wiki-opmaak strippen', () => {
  assert.equal(stripWiki("'''Object''': [[Foo|Bar]]<br>x &#58; y"), 'Object: Bar x : y');
});

test('ophalen: pagineert en gaat door als één set faalt', async () => {
  const calls = [];
  const fetchCached = async (url) => {
    const q = decodeURIComponent(url.split('query=')[1]);
    calls.push(q);
    if (q.includes('Category:Shops')) throw new Error('kapot');
    if (q.includes('Category:Trees') && q.includes('offset(0)')) return { bucket: Array.from({ length: 5000 }, (_, i) => row('Tree', i * 100 + 1, 0)) };
    if (q.includes('Category:Trees')) return { bucket: [row('Tree', 1, 999999)] };
    return { bucket: [] };
  };
  const r = await fetchRs3Points({ fetchCached, api: 'https://runescape.wiki/api.php' });
  assert.equal(r.partial, true);
  assert.ok(calls.some((q) => q.includes('Category:Trees') && q.includes('offset(5000)')));
  assert.equal(r.points.filter((p) => p[0] === 'rs3_tree').length, 5001);
});

test('coördinaat 0,0 is geen echte plek', () => {
  const pts = buildRs3Points([{ set: set('rs3_fish'), rows: [row('Fishing spot (lure, bait)', 0, 0, { mapid: 0 }), row('Fishing spot (lure, bait)', 2600, 9500, { mapid: 0 })] }]);
  assert.deepEqual(pts, [['rs3_fish', 2600, 9500, 0, 0, 'Fishing spot (lure, bait)', 'Fishing spot (lure, bait)']]);
});
