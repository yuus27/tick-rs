import test from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../server/shared/house.js';
import { ART } from '../server/art.js';
import { ABOUT, CAPE, CAT, ZONE, SOURCE, EXTRA, GOAL, KIND, MIXED, ROOM, SIP, WHERE } from '../web/src/lib/housewords.js';

const lv = (l) => Object.fromEntries(['Construction', 'Magic', 'Herblore', 'Farming', 'Slayer', 'Dungeoneering'].map((s) => [s, l]));
const plan = (level, x = {}) => H.housePlan({ level, levels: lv(level), price: () => 1, ...x });
const inside = (x, y) => H.ROOMS.some(([, a, b]) => x >= a && x < a + 8 && y >= b && y < b + 8);

test('plattegrond: vijf kamers, niets overlapt, alles past op de plot en teleports liggen bij de portal', () => {
  assert.equal(H.ROOMS.length, 5);
  const seen = new Set(), claim = (x, y, w, h, n) => { for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) { assert.ok(i >= 1 && j >= 1 && i <= H.PLOT && j <= H.PLOT, n); assert.ok(!seen.has(`${i},${j}`), `${n} overlapt op ${i},${j}`); seen.add(`${i},${j}`); } };
  claim(...H.PORTAL, 'portal'); for (const f of H.FURNITURE) for (const a of f.at) claim(...a, f.id);
  // Een meubel staat helemaal in één kamer of helemaal buiten; de spirit tree en telescope altijd buiten
  for (const f of H.FURNITURE) for (const [x, y, w, h] of f.at) assert.equal(inside(x, y), inside(x + w - 1, y + h - 1), f.id);
  for (const id of ['tree', 'scope', 'nexus', 'box', 'fairy']) { const [x, y] = H.FURNITURE.find((f) => f.id === id).at[0]; assert.ok(!inside(x, y) && Math.hypot(x - 24, y - 25) < 7, id); }
  // De tegels voor en achter een doorgang blijven vrij
  for (const [x, y, d] of H.DOORS) for (const [a, b] of d === 'v' ? [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] : [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) assert.ok(!seen.has(`${a},${b}`), `doorgang ${x},${y} is dicht`);
});

test('elk level: alleen wat je kunt bouwen, en elk meubel heeft uitleg', () => {
  for (let l = 1; l <= H.MAX_LEVEL; l++) for (const goal of H.GOALS) {
    const p = plan(l, { goal }); assert.ok(p.build.every((f) => f.l <= l), `level ${l}`); assert.ok(p.portals.length <= p.slots && p.portals.every((x) => x.l <= l)); assert.ok(p.potions.length <= 5 && new Set(p.potions).size === p.potions.length);
    for (const k of p.potions) assert.ok(H.POTIONS[k].buy || H.POTIONS[k].h <= l, `${k} op ${l}`);
  }
  assert.equal(plan(1).cost.total, 0); assert.ok(plan(1).next[0].l > 1);
  for (const f of H.FURNITURE) { assert.ok(KIND[f.k]); f.t.forEach((t, i) => { assert.ok(ABOUT[f.id](t), t.n); if (i) assert.ok(t.l > f.t[i - 1].l); }); }
  for (const p of H.PORTALS) assert.ok(WHERE[p.n] && (!p.x || EXTRA[p.x]), p.n);
  assert.ok(Object.keys(H.POTIONS).every((k) => SIP[k]) && H.CAPES.every((c) => CAPE[c.id]) && H.GOALS.every((g) => GOAL[g] && MIXED[g]) && H.ROOMS.every(([k]) => ROOM[k]) && ART['rs3-huis']);
});

test('kosten: afvinken haalt eraf, een upgrade telt alleen wat er nog bij moet', () => {
  const max = plan(110), done = plan(110, { have: { nexus: 'Grandmaster portal nexus' } });
  assert.equal(max.cost.furniture - done.cost.furniture, 15); assert.ok(done.items.find((f) => f.id === 'nexus').done);
  const box = (have) => plan(110, { have }).items.find((f) => f.id === 'box');
  assert.equal(box({}).mats['Gold leaf'], 5); assert.equal(box({ box: 'Fancy jewellery box' }).mats['Gold leaf'], 2); assert.equal(box({ box: 'Fancy jewellery box' }).mats['Combat bracelet (4)'], undefined);
  // Een nexus bouwt niet voort op de vorige: dan betaal je de hele nieuwe
  assert.equal(plan(104, { have: { nexus: 'Portal nexus' } }).items.find((f) => f.id === 'nexus').mats['Marble block'], 5);
  assert.equal(plan(110, { planned: { portals: { Barbarian: true } } }).cost.runes, max.cost.runes - 7000);
  // Zonder prijs komt iets bij "niet op de GE" en telt het niet stiekem als 0 in de lijst
  const p = plan(110, { price: (n) => (n === 'Ring of slaying (8)' ? null : 1) }); assert.deepEqual(p.self.map((b) => b.n), ['Ring of slaying (8)']);
});

test('smart: quests, capes, lodestones en Herblore tellen mee', () => {
  const no = plan(110, { questOf: () => 'none', lodes: ['lode_varrock'] });
  assert.ok(no.portals.every((p) => !p.q) && no.later.some((p) => p.why?.quest === 'Desert Treasure')); assert.deepEqual(no.free.filter((x) => x.lode).map((x) => x.n), ['Varrock']);
  assert.equal(no.items.find((f) => f.id === 'seren').why.quest, "Plague's End");
  assert.equal(plan(90, { questOf: () => 'none', questCape: false }).items.find((f) => f.id === 'stand').why.cape, true);
  assert.equal(H.housePlan({ level: 90, levels: null }).items.find((f) => f.id === 'stand').q, 5);
  assert.deepEqual([107, 99, 97, 96, 80].map((h) => H.potionsFor('pvm', h)[0]), ['eo', 'so', 'os', 'ov', 'pr']);
});

test('kamer per skill: alles staat in zijn eigen kamer, niets overlapt en elke doorgang en het pad blijven vrij', () => {
  const list = H.furnitureOf('skill'), seen = new Map(), put = (x, y, w, h, n) => { for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) { assert.ok(i >= 1 && j >= 1 && i <= H.PLOT && j <= H.PLOT, n); assert.ok(!seen.has(`${i},${j}`), `${n} en ${seen.get(`${i},${j}`)} op ${i},${j}`); seen.set(`${i},${j}`, n); } };
  put(...H.PORTAL_SKILL, 'portal');
  for (const f of list) { assert.ok(f.at?.length, f.id); const z = H.ZONES.find((r) => r.id === H.zoneOf(f)); assert.ok(z, f.id); for (const [x, y, w, h] of f.at) { put(x, y, w, h, f.id); assert.ok(x >= z.x && y >= z.y && x + w <= z.x + z.w && y + h <= z.y + z.h, `${f.id} steekt uit ${z.id}`); } for (const t of f.t) assert.ok(ABOUT[f.id](t) && KIND[f.k], f.id); }
  for (const [x, y, d] of H.DOORS_SKILL) for (const [a, b] of d === 'v' ? [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] : [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) assert.ok(!seen.has(`${a},${b}`), `doorgang ${x},${y}: ${seen.get(`${a},${b}`)}`);
  for (let y = 15; y <= 48; y++) for (const x of [24, 25]) assert.ok(!seen.has(`${x},${y}`), `pad ${x},${y}`);
  assert.equal(new Set(list.map((f) => f.id)).size, list.length); assert.ok(H.ZONES.every((z) => ZONE[z.id] && CAT[z.cat] && list.some((f) => H.zoneOf(f) === z.id)));
  assert.equal(H.SKILL_ROOMS, 16); assert.ok(H.roomLimit(H.SKILL_LEVEL) >= 16 && H.roomLimit(H.SKILL_LEVEL - 1) < 16);
  const p = plan(110, { layout: 'skill' }); assert.ok(p.build.length > plan(110).build.length && p.build.every((f) => f.zone)); assert.equal(plan(110).items.length, H.FURNITURE.length);
  assert.ok(plan(110, { layout: 'skill', price: () => null }).self.filter((b) => /^Bagged|charm$/.test(b.n)).every((b) => SOURCE[b.n]));
});

test('jewellery box en cauldrons: afvinken scheelt, toetsen zijn uniek en vol is 63 potions of 42 flasks', () => {
  assert.equal(H.KEYS.length, 40); const keys = H.KEYS.map((k) => k.k).filter(Boolean); assert.equal(new Set(keys).size, 36); for (const g of Object.values(H.GOOD_KEYS)) assert.ok(g.every((k) => !k || keys.includes(k)));
  const a = plan(110), b = plan(110, { planned: { mats: { 'Fancy jewellery box|Skills necklace (4)': true } } }); assert.equal(a.cost.furniture - b.cost.furniture, 5); assert.equal(b.boxes[1].mats.filter((m) => m.have).length, 1);
  assert.ok(plan(110, { have: { box: 'Fancy jewellery box' } }).boxes.map((x) => x.done).join() === 'true,true,false');
  assert.deepEqual([H.fillFor('sum', 25).n, H.fillFor('eo', 25).n, H.fillFor('plus', 25).n, H.fillFor('sum', 1).n], [63, 42, 2, 3]); assert.ok(H.fillFor('sum', 99).full);
  assert.equal(a.single.cost, 400);
});
