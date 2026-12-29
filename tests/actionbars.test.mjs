import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import omggif from 'omggif';
import * as A from '../server/shared/actionbars.js';
import { setupArt } from '../server/art.js';
import { GIVES, moment, NOTE, WHAT, WHEN } from '../web/src/lib/barwords.js';

const lv = (l) => ({ Constitution: l, Defence: l });
const bar = (style, level, x = {}) => A.barFor(style, { level, lv: lv(level), ...x }), names = (b) => b.keys.map((k) => k.name);
const ALL = [...Object.keys(A.UNLOCKS), 'Conjure Undead Army', 'Smoke Tendrils', 'Shadow Tendrils'];

test('elke style, elk level: niets op de bar wat je niet hebt, en het gevecht loopt altijd door', () => {
  for (const style of A.STYLES) for (const hands of style === 'Melee' ? ['2h', 'dual'] : ['2h']) for (const group of [false, true]) for (const l of [1, 13, 41, 66, 99]) {
    const b = bar(style, l, { hands, group, own: l === 99 ? ALL : [] });
    for (const n of [...b.full, ...b.build, ...names(b)]) { const a = A.ABILITIES[n]; assert.ok(a.l <= l && (a.k !== 'x' || n === A.SPEC || (group && n === 'Threads of Fate')) && (!a.hand || a.hand === hands), `${n} op ${l}`); }
    assert.ok(names(b).every((n) => !b.build.includes(n) && (n === A.SPEC || WHAT[n])), 'eigen toets staat niet ook op Revolution, en heeft uitleg');
    assert.equal(new Set(b.full).size, b.full.length); assert.ok(b.full.length <= 14 && b.build.length <= 14);
    for (const m of ['auto', 'you']) { const s = A.simulate(b, m, 60); assert.ok(s.log.length >= 14 && s.dps > 0 && s.log.every((e) => e.ad >= 0 && e.ad <= 100 && e.d >= 0)); }
  }
});
test('tick. vindt een sterkere bar dan de standaardbar van de wiki, voor single target en AoE', () => {
  const W = { Necromancy: [['Conjure Undead Army', 'Death Skulls', 'Conjure Vengeful Ghost', 'Living Death', 'Soul Sap', 'Conjure Skeleton Warrior', 'Touch of Death', 'Sacrifice', 'Volley of Souls', 'Finger of Death', 'Bloat'], ['Conjure Undead Army', 'Conjure Putrid Zombie', 'Death Skulls', 'Touch of Death', 'Spectral Scythe', 'Soul Sap', 'Soul Strike', 'Blood Siphon', 'Finger of Death']],
    Melee: [['Berserk', 'Meteor Strike', 'Chaos Roar', 'Overpower', 'Rend', 'Dismember', 'Hurricane', 'Adaptive Strike', 'Fury', 'Assault'], ['Chaos Roar', 'Meteor Strike', 'Hurricane', 'Adaptive Strike', 'Berserk', 'Overpower', 'Fury', 'Rend', 'Sacrifice', 'Assault']],
    Ranged: [["Death's Swiftness", 'Ricochet', 'Sacrifice', 'Imbue: Shadows', 'Shadow Tendrils', 'Galeshot', 'Rapid Fire', 'Deadshot', 'Snap Shot', 'Piercing Shot'], ['Imbue: Shadows', "Death's Swiftness", 'Corruption Shot', 'Bombardment', 'Ricochet', 'Galeshot', 'Sacrifice', 'Piercing Shot']],
    Magic: [['Sunshine', 'Tsunami', 'Concentrated Blast', 'Asphyxiate', 'Combust', 'Omnipower', 'Smoke Tendrils', 'Sonic Wave', 'Wild Magic', 'Dragon Breath'], ['Sunshine', 'Tsunami', 'Chain', 'Omnipower', 'Magma Tempest', 'Corruption Blast', 'Concentrated Blast', 'Dragon Breath', 'Wild Magic']] };
  for (const style of A.STYLES) for (const g of [0, 1]) {
    const b = bar(style, 99, { group: !!g, own: ALL }), wiki = A.simulate({ ...b, full: W[style][g] }, 'auto', 210).dps, mine = Math.max(A.simulate(b, 'auto', 210).dps, A.simulate(b, 'you', 210).dps);
    assert.ok(mine >= wiki, `${style} ${g ? 'AoE' : 'single'}: ${mine | 0} tegen ${wiki | 0}`);
    if (b.keys.length) assert.ok(A.simulate(b, 'you', 210).dps >= wiki * 0.97, `${style}: zelf drukken`);
  }
});
test('per aantal toetsen een sterkere bar: hooguit drie, en elke toets loont ook als je wat laat bent', () => {
  for (const style of A.STYLES) for (const group of [false, true]) for (const l of [20, 60, 82]) {
    const b = bar(style, l, { group }), what = `${style} ${l} ${group ? 'AoE' : 'single'}`; assert.ok(b.keys.length <= 3, what); assert.deepEqual([b.steps[0].n, b.steps[0].gain], [0, 0]);
    for (let i = 1; i < b.steps.length; i++) { assert.ok(b.steps[i].n > b.steps[i - 1].n && b.steps[i].gain >= b.steps[i - 1].gain + 0.015, what); assert.equal(b.steps[i].keys.length, b.steps[i].n); }
    const none = A.withPress(b, 0); assert.deepEqual([none.keys, none.build], [[], none.full]);
    for (const k of b.keys) { const m = moment(k, b); assert.ok(m.see && m.not, `${k.name} heeft een moment`); }
  }
  const b = bar('Necromancy', 76), g = bar('Necromancy', 76, { group: true }); assert.deepEqual(names(b).sort(), ['Bloat', A.SPEC]); assert.ok(b.gain > 0.08); assert.deepEqual(A.withPress(b, 1).keys.map((k) => k.name), [A.SPEC]);
  assert.deepEqual(names(g).sort(), ['Threads of Fate', A.SPEC]); assert.ok(g.gain > 0.08);
  // Threads of Fate en Death Grasp gaan altijd samen, met genoeg Necrosis
  const log = A.simulate(g, 'you', 210).log, th = log.filter((e) => e.n === 'Threads of Fate'), gr = log.filter((e) => e.n === A.SPEC); assert.ok(th.length >= 2 && th.every((e) => e.st >= A.COMBO) && gr.every((e) => th.some((t) => e.t > t.t && e.t - t.t <= 6.6)));
  const p = A.simulate(b, 'perfect', 210).log.filter((e) => e.n === 'Bloat'); assert.ok(p.length > 5); for (let i = 1; i < p.length; i++) assert.ok(p[i].t - p[i - 1].t >= 17.9, 'Bloat pas opnieuw als hij is uitgewerkt');
});
test('de special van je wapen, bescherming, en wat je er zelf op zet', () => {
  const b = bar('Necromancy', 75); assert.equal(b.spec.n, 'Death Grasp'); assert.ok(names(b).includes(A.SPEC)); assert.equal(b.keys.find((k) => k.name === A.SPEC).label, 'Death Grasp');
  assert.equal(bar('Necromancy', 60).spec, null); assert.equal(bar('Necromancy', 75, { special: 'geen' }).spec, null); assert.equal(bar('Necromancy', 99, { weapon: 'Augmented Omni guard' }).spec.n, 'Death Essence'); assert.equal(bar('Melee', 75, { weapon: 'Dragon claw' }).spec.n, 'Slice & Dice');
  assert.deepEqual(b.safe.slice(0, 3).map((k) => k.name), ['Eat Food', 'Freedom', 'Devotion']); assert.ok(b.safe.every((k) => WHEN[k.name])); assert.ok(bar('Melee', 75, { shield: true }).safe.some((k) => k.name === 'Reflect')); assert.ok(b.build.length + b.keys.length + b.safe.length <= 14);
  assert.ok(!bar('Necromancy', 75, { no: ['Freedom'] }).safe.some((k) => k.name === 'Freedom'));
  const l = bar('Necromancy', 82), off = l.out.map((x) => x.name); for (const n of ['Finger of Death', 'Volley of Souls', 'Death Skulls', 'Living Death', 'Bloat']) assert.ok(names(l).includes(n) || l.build.includes(n) || off.includes(n), `${n} verdwijnt niet stil`);
  const p = bar('Necromancy', 82, { pin: ['Living Death'] }); assert.ok(names(p).includes('Living Death'));
  for (const st of A.STYLES) for (const x of A.SPECIALS[st]) assert.ok(x.a > 0 && x.a <= 100 && x.d > 0 && x.w.length, x.n);
});
test('single target en AoE verschillen, en wat je uitzet verdwijnt overal', () => {
  for (const style of A.STYLES) { const a = bar(style, 80), g = bar(style, 80, { group: true }); assert.notDeepEqual([a.build, names(a)], [g.build, names(g)], style); }
  for (const style of A.STYLES) for (const group of [false, true]) { const b = bar(style, 80, { group }), gone = [...b.full.slice(0, 2), ...names(b).slice(0, 1)], c = bar(style, 80, { group, no: gone }); assert.ok(gone.every((n) => ![...c.full, ...c.build, ...names(c)].includes(n))); }
  const none = A.wallOf('Magic', { level: 80, lv: lv(80) }).map((w) => w.name), empty = bar('Magic', 80, { no: none }); assert.deepEqual([empty.full, empty.keys], [[], []]); assert.ok(A.simulate(empty, 'auto', 30).dps > 0);
});
test('alle abilities van de wiki staan op de wand, met uitleg en zonder de verwijderde', () => {
  for (const style of A.STYLES) {
    const w = A.wallOf(style, { level: 99, lv: lv(99) }); assert.ok(w.length >= 45, `${style} ${w.length}`); assert.equal(new Set(w.map((x) => x.name)).size, w.length);
    for (const x of w) { const a = A.statOf(x.name); assert.ok(NOTE[x.name] || a.d > 0, `${x.name} heeft uitleg`); }
    for (const old of ['Sever', 'Metamorphosis', 'Frenzy', 'Destroy', 'Kick', 'Unload', 'Detonate', 'Dazing Shot']) assert.ok(!w.some((x) => x.name === old), old);
  }
  const at = (n, me) => A.wallOf('Magic', { level: 80, lv: lv(80), ...me }).find((w) => w.name === n).st;
  assert.equal(at('Greater Chain', {}), 'no'); assert.equal(at('Greater Chain', { own: ['Greater Chain'] }), 'have'); assert.equal(at('Magma Tempest', {}), 'lock'); assert.equal(at('Combust', {}), 'have'); assert.equal(at('Combust', { no: ['Combust'] }), 'no');
  assert.equal(at('Sunshine', { quests: { 'The World Wakes': false } }), 'no'); assert.equal(at('Sunshine', { quests: { 'The World Wakes': false }, own: ['Sunshine'] }), 'have', 'jouw klik gaat voor');
});
test('bescherming staat er alleen op als je erom vraagt, en incantations staan op de wand', () => {
  const b = bar('Necromancy', 76); assert.equal(A.withSafe(b).safe.length, 0); assert.ok(A.withSafe(b).offer.length > 3); assert.deepEqual(A.withSafe(b, ['Devotion']).safe.map((k) => k.name), ['Devotion']);
  assert.ok(A.wallOf('Necromancy', { level: 76, lv: lv(76) }).some((w) => w.name === 'Threads of Fate' && w.st === 'have')); assert.equal(A.iconFile('Threads of Fate'), 'Threads of Fate icon.png');
});
test('quests en codexes tellen mee', () => {
  const no = bar('Magic', 80, { quests: { 'The World Wakes': false } });
  assert.ok(![...no.full, ...names(no)].includes('Sunshine')); assert.deepEqual(no.quest.map((q) => q.name), ['Sunshine']);
  assert.equal(A.shown('Ricochet', ['Greater Ricochet']), 'Greater Ricochet'); assert.equal(A.shown('Ricochet', []), 'Ricochet');
  const b = bar('Ranged', 80, { group: true }), up = bar('Ranged', 80, { group: true, own: ['Greater Ricochet'] }); assert.ok(A.simulate(up, 'auto', 210).dps > A.simulate(b, 'auto', 210).dps);
});
test('je wapen bepaalt two-handed of dual, en de volgende unlock kijkt naar advies en geld', () => {
  const w = A.weaponsOf([{ n: 'A', s: '2h', c: 'melee', d: 100, t: 70 }, { n: 'B', s: 'mh', c: 'melee', d: 80, t: 75 }, { n: 'C', s: 'ohw', c: 'melee', d: 40, t: 75 }, { n: 'S', s: '2h', c: 'magic', d: 90, t: 60 }]);
  assert.equal(w.Melee.hands, 'dual'); assert.equal(w.Magic.n, 'S'); assert.equal(w.Ranged, undefined);
  // Bij crossbows en wands komt de damage van je ammo of spell: zonder damage mag het niet stuklopen
  assert.deepEqual(A.weaponsOf([{ n: 'ACB', s: 'mh', c: 'ranged', d: 0, t: 75 }]).Ranged, { hands: 'dual', n: 'ACB', t: 75 }); assert.equal(A.weaponsOf([{ n: 'Staf', s: '2h', c: 'magic', d: 0, ad: 1108.8, t: 77 }, { n: 'Wand', s: 'mh', c: 'magic', d: 0, ad: 672, t: 70 }]).Magic.n, 'Staf');
  const wall = A.wallOf('Magic', { level: 80, lv: lv(80) }), price = (n) => (/Concentrated/.test(n) ? 9e6 : /Sonic/.test(n) ? 1e6 : 5e7);
  assert.equal(A.nextUnlock(wall, { price, cash: 1e7 }).name, 'Greater Concentrated Blast');
  assert.equal(A.nextUnlock(wall, { price, cash: 2e6 }).name, 'Greater Sonic Wave', 'eerst wat je kunt betalen');
  const melee = A.wallOf('Melee', { level: 62, lv: lv(60) });
  assert.equal(A.nextUnlock(melee, { price: () => 388e6, cash: 22e6 }), null, 'geen onbetaalbare tip');
  for (const st of A.STYLES) for (const x of A.wallOf(st, { level: 99, lv: lv(99) })) if (A.UNLOCKS[x.name]?.item && x.group !== 'shared' && x.name !== 'Greater Barge') assert.ok(GIVES[x.name], x.name);
});
test('stacks: Finger of Death, recasts en een goed moment', () => {
  const S = A.newFight(); assert.equal(A.costOf(S, 'Finger of Death'), 60); S.n = 4; assert.equal(A.costOf(S, 'Finger of Death'), 20); S.n = 9; assert.equal(A.costOf(S, 'Finger of Death'), 0);
  A.cast(S, 'Finger of Death'); assert.equal(S.n, 3);
  const M = A.newFight(); M.ad = 100; const [a, b, c] = [A.cast(M, 'Dismember'), A.cast(M, 'Dismember'), A.cast(M, 'Dismember')]; assert.deepEqual([a.c, b.c, c.c], [0, 25, 25]); assert.ok(a.d < b.d && b.d < c.d); assert.ok(!A.canCast(M, 'Dismember'));
  const keys = [{ role: 'q', name: 'Finger of Death' }, { role: 'e', name: 'Volley of Souls' }, { role: 'u60', name: 'Death Skulls' }, { role: 'u100', name: 'Living Death' }], L = A.newFight(true);
  L.s = 3; assert.ok(!A.goodNow(L, 'e', { keys })); L.s = 5; assert.ok(A.goodNow(L, 'e', { keys })); L.ad = 70; assert.ok(!A.goodNow(L, 'u60', { keys }), 'eerst Living Death'); L.ad = 100; A.cast(L, 'Living Death'); L.ad = 60; assert.ok(A.goodNow(L, 'u60', { keys }));
});
test('toetsen: WASD blijft vrij, dubbel kan niet, en wisselen ruilt', () => {
  assert.deepEqual(A.cleanKeys(null), A.KEYS0);
  assert.deepEqual(A.setKey(null, 'q', 'w'), A.KEYS0); assert.equal(A.setKey(null, 'q', 'w', false).q, 'W');
  const k = A.setKey(null, 'q', 'r'); assert.equal(k.q, 'R'); assert.equal(k.u60, 'Q');
  const back = A.cleanKeys({ q: 'W', e: 'A', u60: 'R', u100: 'F' }, true); assert.equal(new Set(Object.values(back)).size, A.ROLES.length); assert.ok(!Object.values(back).some((c) => A.CAMERA.includes(c)));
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

test('handigste plek: vaak gedrukt ligt dichtbij, WASD blijft vrij en opnieuw vragen verandert niets', () => {
  for (const style of A.STYLES) for (const wasd of [true, false]) for (const level of [40, 80, 99]) {
    const bars = [bar(style, level), bar(style, level, { group: true })], tip = A.bestKeys(bars, A.KEYS0, wasd), used = Object.values(tip.keys);
    assert.equal(new Set(used).size, A.ROLES.length); if (wasd) assert.ok(!used.some((c) => A.CAMERA.includes(c)), style);
    const top = Object.entries(tip.per).sort((a, b) => b[1] - a[1])[0]; if (top?.[1] > 2) assert.ok(A.reachOf(tip.keys[top[0]], wasd) <= 1.1, `${style} ${level}: ${top[0]} op ${tip.keys[top[0]]}`);
    const again = A.bestKeys(bars, tip.keys, wasd); assert.ok(again.good && !again.far.length); assert.deepEqual(again.keys, tip.keys); assert.deepEqual(A.cleanKeys(tip.keys, wasd), tip.keys);
  }
  // Een eigen toets die deze style niet gebruikt blijft liggen
  const b = [bar('Ranged', 80)], tip = A.bestKeys(b, { ...A.KEYS0, b: 'H' }, true); assert.equal(tip.keys.b, 'H');
});
