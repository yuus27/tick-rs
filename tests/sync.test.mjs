import test from 'node:test';
import assert from 'node:assert/strict';
import { merge3, same } from '../web/src/lib/merge3.js';
import { makeSync } from '../web/src/lib/sync.js';

const g = (id, more) => ({ id, type: 'skill', ...more });

test('samenvoegen: beide kanten blijven, verwijderd blijft weg', () => {
  const base = [g('a'), g('b'), g('c')];
  assert.deepEqual(merge3(base, [...base, g('pc')], [...base, g('tel')], 'goals').map((x) => x.id), ['a', 'b', 'c', 'pc', 'tel']);
  assert.deepEqual(merge3(base, [g('a'), g('c')], [...base, g('tel')], 'goals').map((x) => x.id), ['a', 'c', 'tel']);
  assert.deepEqual(merge3(base, [...base, g('pc')], [g('b'), g('c')], 'goals').map((x) => x.id), ['b', 'c', 'pc']);
  // Hier weggehaald, daar net aangepast: bewaren
  assert.deepEqual(merge3(base, [g('b'), g('c')], [g('a', { level: 90 }), g('b'), g('c')], 'goals').find((x) => x.id === 'a'), g('a', { level: 90 }));
  // Nieuwste bovenaan blijft bovenaan
  assert.deepEqual(merge3([g('a', { at: 1 })], [g('p', { at: 3 }), g('a', { at: 1 })], [g('t', { at: 2 }), g('a', { at: 1 })], 'journal').map((x) => x.id), ['p', 't', 'a']);
});
test('samenvoegen: velden van hetzelfde doel, vinkjes per account, instellingen', () => {
  assert.deepEqual(merge3([g('a', { level: 80 })], [g('a', { level: 90 })], [g('a', { level: 80, note: 'x' })], 'goals'), [g('a', { level: 90, note: 'x' })]);
  const b = { 'rs3:x': { achDone: ['1', '2'], own: ['z'] } };
  assert.deepEqual(merge3(b, { 'rs3:x': { achDone: ['1', '2', '3'], own: ['z'] } }, { 'rs3:x': { achDone: ['2'], own: ['z', 'y'] } }, 'rs3log'), { 'rs3:x': { achDone: ['2', '3'], own: ['z', 'y'] } });
  assert.deepEqual(merge3({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, c: 3 }, 'settings'), { a: 2, c: 3 });
});
test('samenvoegen: een gestopte sessie komt niet terug, en telt één keer', () => {
  const act = { game: 'rs3', rsn: 'x', startedAt: 5, seenAt: 6 }, base = { active: act, history: [] };
  const done = { id: 'q', game: 'rs3', rsn: 'x', start: 5, end: 9 };
  for (const [m, t] of [[{ active: { ...act, seenAt: 8 }, history: [] }, { active: null, history: [done] }], [{ active: null, history: [done] }, { active: { ...act, seenAt: 8 }, history: [] }], [{ active: null, history: [{ ...done, id: 'w' }] }, { active: null, history: [done] }]]) {
    const r = merge3(base, m, t, 'sessions');
    assert.equal(r.active, null); assert.equal(r.history.length, 1);
  }
});
test('samenvoegen: dezelfde melding of log-regel staat er niet dubbel', () => {
  assert.equal(merge3([], [{ id: '1', key: 'lvl', t: 1 }], [{ id: '2', key: 'lvl', t: 1 }], 'notes').length, 1);
  const e = { date: '2026-12-26T10:00Z', text: 'I killed 5 Vorago.' };
  assert.equal(merge3({}, { a: [e] }, { a: [{ ...e }] }, 'advlog').a.length, 1);
});

// Een nagebootste server met een paar apparaten eraan
function world(start) {
  let value = start, rev = 0, down = false; const all = [], timers = [];
  const put = async (key, v, base) => {
    if (down) throw new Error('weg');
    await null; if (base !== `r${rev}`) return { ok: false, rev: `r${rev}`, value: structuredClone(value) };
    if (!same(v, value)) { value = structuredClone(v); rev++; for (const d of all) if (d.sync !== undefined && d.put !== put) timers.push(() => d.sync.heard(key, `r${rev}`, 'ander')); }
    return { ok: true, rev: `r${rev}` };
  };
  const device = (key, { deaf = false } = {}) => {
    const d = { state: structuredClone(value), writes: 0, trouble: [] };
    d.sync = makeSync({ read: () => d.state, write: (k, v) => { d.state = v; d.writes++; }, trouble: (b) => d.trouble.push(b), wait: (fn) => { timers.push(fn); return timers.length; }, put, many: async () => { if (down) throw new Error('weg'); return { [key]: { value: structuredClone(value), rev: `r${rev}` } }; } });
    if (deaf) d.sync.heard = async () => {};
    d.sync.loaded(key, { ok: true, value: structuredClone(value), rev: `r${rev}` });
    d.set = (fn) => { d.state = fn(d.state); d.sync.save(key); };
    d.back = () => d.sync.catchUp(async () => ({ [key]: `r${rev}` }));
    all.push(d); return d;
  };
  const settle = async () => { for (let i = 0; i < 3000 && timers.length; i++) { timers.shift()(); for (let j = 0; j < 12; j++) await null; } assert.equal(timers.length, 0, 'het blijft heen en weer gaan'); };
  return { device, settle, get value() { return value; }, get rev() { return rev; }, down: (x) => { down = x; } };
}
const add = (id) => (l) => [...l, { id }], drop = (id) => (l) => l.filter((x) => x.id !== id);

test('twee apparaten: niets raakt kwijt en beide laten hetzelfde zien', async () => {
  const w = world([{ id: 'oud' }]), pc = w.device('goals'), tel = w.device('goals');
  pc.set(add('pc')); tel.set(add('tel')); tel.set(drop('oud'));
  await w.settle();
  assert.deepEqual(w.value.map((x) => x.id).sort(), ['pc', 'tel']);
  assert.ok(same(pc.state, w.value) && same(tel.state, w.value));
});
test('telefoon in slaapstand: oude stand wist niets, en na wakker worden is alles er', async () => {
  const w = world([]), pc = w.device('goals'), tel = w.device('goals', { deaf: true });
  pc.set(add('a')); pc.set(add('b')); await w.settle();
  tel.set(add('t')); await w.settle();
  assert.deepEqual(w.value.map((x) => x.id).sort(), ['a', 'b', 't']);
  pc.set(drop('a')); await w.settle(); await tel.back(); await w.settle();
  assert.deepEqual(tel.state.map((x) => x.id).sort(), ['b', 't']);
});
test('opslaan mislukt: één melding, blijven proberen, en daarna alsnog bewaard', async () => {
  let state = [{ id: 'a' }], fails = 4, saved = null; const told = [], waits = [];
  const sync = makeSync({ read: () => state, write: (k, v) => { state = v; }, trouble: (b) => told.push(b), wait: (fn, ms) => { waits.push(ms); setImmediate(fn); }, put: async (k, v) => { if (fails-- > 0) throw new Error('weg'); saved = v; return { ok: true, rev: 'r1' }; }, many: async () => ({}) });
  sync.loaded('goals', { ok: true, value: [], rev: 'r0' }); sync.save('goals');
  for (let i = 0; i < 100 && !saved; i++) await new Promise((r) => setTimeout(r, 2));
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(saved, [{ id: 'a' }]); assert.deepEqual(told, [true, false]); assert.deepEqual(waits, [350, 1000, 2000, 5000, 10000]);
});
test('niet kunnen lezen bij het starten: niets opslaan tot het alsnog lukt, dan samenvoegen', async () => {
  let state = [{ id: 'nieuw' }], up = false; const puts = [], timers = [];
  const sync = makeSync({ read: () => state, write: (k, v) => { state = v; }, shape: (k, v) => v ?? [], wait: (fn) => timers.push(fn), put: async (k, v) => { puts.push(v); return { ok: true, rev: 'r2' }; }, many: async () => { if (!up) throw new Error('weg'); return { goals: { rev: 'r1', value: [{ id: 'oud' }] } }; } });
  const go = async () => { timers.shift()?.(); for (let i = 0; i < 20; i++) await null; };
  sync.loaded('goals', { ok: false, value: null }); sync.save('goals');
  await go(); await go(); assert.equal(puts.length, 0);
  up = true; for (let i = 0; i < 5; i++) await go();
  assert.deepEqual(puts.at(-1).map((x) => x.id).sort(), ['nieuw', 'oud']);
});
test('willekeurig door elkaar: drie apparaten eindigen altijd gelijk, zonder iets te verliezen', async () => {
  let seed = 3; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let round = 0; round < 60; round++) {
    const w = world([{ id: 'x' }]), ds = [w.device('goals'), w.device('goals'), w.device('goals', { deaf: true })], made = new Set(['x']), gone = new Set();
    for (let i = 0; i < 25; i++) {
      const d = ds[rnd(3)];
      if (rnd(3)) { const id = `${round}-${i}`; made.add(id); d.set(add(id)); } else if (d.state.length) { const id = d.state[rnd(d.state.length)].id; gone.add(id); d.set(drop(id)); }
      if (!rnd(4)) await w.settle();
    }
    await w.settle(); for (const d of ds) await d.back(); await w.settle();
    assert.deepEqual(w.value.map((x) => x.id).sort(), [...made].filter((x) => !gone.has(x)).sort());
    for (const d of ds) assert.ok(same(d.state, w.value));
  }
});
test('de gekozen game hoort bij het scherm: een ander apparaat wisselt hem niet, en het pingpongt niet', async () => {
  const w = world({ game: 'rs3', notify: true }), pc = w.device('settings'), tel = w.device('settings');
  tel.set((s) => ({ ...s, game: 'osrs' })); await w.settle();
  assert.equal(pc.state.game, 'rs3'); assert.equal(w.rev, 1);
  pc.set((s) => ({ ...s, notify: false })); await w.settle();
  assert.equal(tel.state.notify, false); assert.equal(tel.state.game, 'osrs');
});
