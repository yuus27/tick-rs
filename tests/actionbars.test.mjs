import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import omggif from 'omggif';
import * as A from '../server/shared/actionbars.js';
import { setupArt } from '../server/art.js';
import { GIVES, WHAT } from '../web/src/lib/barwords.js';

const bar = (style, level, x = {}) => A.barFor(style, { level, con: level, ...x }), names = (b) => b.keys.map((k) => k.name);

test('de bar volgt de wiki per level', () => {
  assert.deepEqual(bar('Necromancy', 75).full, ['Conjure Vengeful Ghost', 'Conjure Skeleton Warrior', 'Soul Sap', 'Touch of Death', 'Finger of Death', 'Bloat', 'Volley of Souls', 'Death Skulls']);
  assert.deepEqual(names(bar('Necromancy', 75)), ['Finger of Death', 'Volley of Souls', 'Death Skulls']);
  assert.deepEqual(names(bar('Necromancy', 76)), ['Finger of Death', 'Volley of Souls', 'Death Skulls', 'Living Death']);
  assert.ok(!bar('Necromancy', 45).full.includes('Conjure Vengeful Ghost'), 'tot 52 maar één conjure tegelijk');
  assert.deepEqual(bar('Ranged', 76).full, ['Galeshot', "Death's Swiftness", 'Rapid Fire', 'Deadshot', 'Ricochet', 'Snipe', 'Snap Shot', 'Piercing Shot']);
  assert.deepEqual(bar('Melee', 20).full, ['Rend', 'Overpower', 'Adaptive Strike', 'Assault']);
  assert.ok(bar('Melee', 76, { hands: 'dual' }).full.includes('Flurry') && !bar('Melee', 76).full.includes('Flurry'));
  assert.equal(bar('Necromancy', 70).next, 'Living Death');
});
test('quests, codexes en losse unlocks tellen mee', () => {
  const no = bar('Magic', 80, { questOf: () => false });
  assert.ok(!names(no).includes('Sunshine')); assert.deepEqual(no.quest.map((q) => q.quest), ['The World Wakes']);
  assert.ok(names(bar('Magic', 80, { questOf: () => null })).includes('Sunshine'), 'onbekend: voordeel van de twijfel');
  assert.equal(A.shown('Ricochet', ['Greater Ricochet']), 'Greater Ricochet'); assert.equal(A.shown('Ricochet', []), 'Ricochet');
  assert.ok(!bar('Melee', 95).full.includes('Chaos Roar') && bar('Melee', 95, { own: ['Chaos Roar'] }).full.includes('Chaos Roar'));
  const army = bar('Necromancy', 99, { own: ['Conjure Undead Army'] });
  assert.deepEqual(army.build, ['Conjure Undead Army', 'Soul Sap', 'Touch of Death']);
});
test('wat je aanklikt verandert de bar, en wat je mist valt eraf', () => {
  const me = { level: 75, con: 75 }, b = A.barFor('Necromancy', { ...me, no: ['Conjure Vengeful Ghost'] });
  assert.deepEqual(b.build.slice(0, 2), ['Conjure Skeleton Warrior', 'Conjure Putrid Zombie'], 'de zombie schuift op');
  const line = (st, m) => { const x = A.barFor(st, m); return JSON.stringify([x.full, x.build, x.keys.map((k) => k.name)].map((l) => l.map((n) => A.shown(n, m.own)))); };
  for (const st of A.STYLES) for (const hands of ['2h', 'dual']) for (const w of A.wallOf(st, { level: 99, con: 99, hands })) {
    if (w.kind === 'item') continue;
    const differs = [99, 85, 75].some((level) => [false, true].some((group) => line(st, { level, con: 99, hands, group, own: [w.name], no: [] }) !== line(st, { level, con: 99, hands, group, own: [], no: [w.name] })));
    assert.ok(differs, `${w.name} doet iets`);
    assert.ok(GIVES[w.name] || WHAT[w.name], `${w.name} heeft uitleg`);
  }
  assert.equal(A.wallOf('Magic', { level: 60 }).find((w) => w.name === 'Greater Sunshine').st, 'lock');
});
test('een groep krijgt een andere bar', () => {
  assert.deepEqual(names(bar('Ranged', 80, { group: true })), ['Bombardment', 'Deadshot', "Death's Swiftness"]);
  assert.ok(bar('Necromancy', 75, { group: true }).build.includes('Spectral Scythe') && !bar('Necromancy', 75).build.includes('Spectral Scythe'));
  assert.equal(bar('Ranged', 20, { group: true }).group, false);
});
test('je wapen bepaalt two-handed of dual, en de volgende unlock kijkt naar advies en geld', () => {
  const w = A.weaponsOf([{ n: 'A', s: '2h', c: 'melee', d: 100, t: 70 }, { n: 'B', s: 'mh', c: 'melee', d: 80, t: 75 }, { n: 'C', s: 'ohw', c: 'melee', d: 40, t: 75 }, { n: 'S', s: '2h', c: 'magic', d: 90, t: 60 }]);
  assert.equal(w.Melee.hands, 'dual'); assert.equal(w.Magic.n, 'S'); assert.equal(w.Ranged, undefined);
  const wall = A.wallOf('Magic', { level: 80, con: 80 }), price = (n) => (/Concentrated/.test(n) ? 9e6 : /Sonic/.test(n) ? 1e6 : 5e7);
  assert.equal(A.nextUnlock(wall, { price, cash: 1e7 }).name, 'Greater Concentrated Blast');
  assert.equal(A.nextUnlock(wall, { price, cash: 2e6 }).name, 'Greater Sonic Wave', 'eerst wat je kunt betalen');
  const melee = A.wallOf('Melee', { level: 62, con: 60 });
  assert.equal(A.nextUnlock(melee, { price: () => 388e6, cash: 22e6 }), null, 'geen onbetaalbare tip'); assert.equal(A.nextUnlock(melee, { price: () => 388e6, cash: 9e8 }).name, 'Greater Fury');
  assert.equal(A.nextUnlock(wall.map((x) => ({ ...x, st: 'have' })), { price }), null);
});
test('elke style en elk level: niets op de bar wat je niet kunt, en het gevecht loopt altijd door', () => {
  for (const style of A.STYLES) for (const hands of ['2h', 'dual']) for (const group of [false, true]) for (let l = 1; l <= 120; l++) {
    const b = bar(style, l, { hands, group });
    for (const n of [...b.full, ...b.build, ...names(b)]) assert.ok(A.ABILITIES[n].l <= l, `${n} op ${l}`);
    assert.ok(names(b).every((n) => !b.build.includes(n) && WHAT[n]), 'eigen toets staat niet ook op Revolution, en heeft uitleg');
    if (l % 7 === 0) for (const m of ['auto', 'you']) { const s = A.simulate(b, m, 60); assert.ok(s.log.length >= 33 && s.log.every((e) => e.ad >= 0 && e.ad <= 100)); }
  }
});
test('Finger of Death: 10% goedkoper per Necrosis, en zelf drukken haalt de ultimates wel', () => {
  const S = A.newFight(); assert.equal(A.costOf(S, 'Finger of Death'), 60); S.n = 4; assert.equal(A.costOf(S, 'Finger of Death'), 20); S.n = 9; assert.equal(A.costOf(S, 'Finger of Death'), 0);
  A.cast(S, 'Finger of Death'); assert.equal(S.n, 3);
  for (const style of A.STYLES) { const b = bar(style, 80), a = A.simulate(b, 'auto'), y = A.simulate(b, 'you'); assert.ok(y.ults.every((k) => k.n >= 1), style); assert.ok(y.ults.reduce((t, k) => t + k.n, 0) > a.ults.reduce((t, k) => t + k.n, 0), style); }
});
test('een goed moment: souls vol, en sparen vlak voor Living Death', () => {
  const b = bar('Necromancy', 80), S = A.newFight(); S.s = 2; assert.ok(A.canCast(S, 'Volley of Souls') && !A.goodNow(S, 'e', b)); S.s = 3; assert.ok(A.goodNow(S, 'e', b));
  const L = A.newFight(true); L.s = 3; assert.ok(!A.goodNow(L, 'e', b)); L.s = 5; assert.ok(A.goodNow(L, 'e', b));
  S.ad = 70; assert.ok(!A.goodNow(S, 'u60', b), 'eerst Living Death'); S.ad = 100; A.cast(S, 'Living Death'); S.ad = 60; assert.ok(A.goodNow(S, 'u60', b));
});
test('toetsen: WASD blijft vrij, dubbel kan niet, en wisselen ruilt', () => {
  assert.deepEqual(A.cleanKeys(null), { q: 'Q', e: 'E', u60: 'R', u100: 'F', x: 'C' });
  assert.deepEqual(A.setKey(null, 'q', 'w'), A.KEYS0); assert.equal(A.setKey(null, 'q', 'w', false).q, 'W');
  const k = A.setKey(null, 'q', 'r'); assert.equal(k.q, 'R'); assert.equal(k.u60, 'Q');
  const back = A.cleanKeys({ q: 'W', e: 'A', u60: 'R', u100: 'F' }, true); assert.equal(new Set(Object.values(back)).size, 5); assert.ok(!Object.values(back).some((c) => A.CAMERA.includes(c)));
});
test('opnames: een GIF wordt één klein vel, en alleen namen uit de lijst', async () => {
  const w = 60, h = 40, raw = Buffer.alloc(w * h * 24 + 5000), g = new omggif.GifWriter(raw, w, h, { loop: 0, palette: [0x000000, 0xff0000, 0x00ff00, 0x0000ff] });
  for (let i = 0; i < 20; i++) g.addFrame(0, 0, w, h, new Uint8Array(w * h).fill(i % 4), { delay: 4 });
  const gif = raw.subarray(0, g.end()), dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clip-')); let n = 0, h1;
  class UpstreamError extends Error { constructor(s, m) { super(m); this.status = s; } }
  setupArt({ app: { get: (p, f) => { if (/clip/.test(p)) h1 = f; } }, wrap: (f) => f, UpstreamError, dataDir, userAgent: 'x', warm: 0, fetchImpl: async () => { n++; return new Response(gif); } });
  const get = async (slug) => { const r = { set(x) { this.h = x; return this; }, send(b) { this.b = b; return this; } }; await h1({ params: { slug } }, r); return r; };
  const r = await get('finger-of-death'); assert.equal(r.h['Content-Type'], 'image/webp'); assert.equal(String(r.b.subarray(8, 12)), 'WEBP');
  await get('finger-of-death'); assert.equal(n, 1, 'tweede keer van schijf');
  await assert.rejects(get('../settings'), /Onbekende/);
  assert.ok(Object.keys(A.CLIPS).length >= 14);
});
