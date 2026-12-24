import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { readSteps, allSteps, stepText } from '../web/src/lib/queststeps.js';
import { enrich, pagesOf, spotOf } from '../web/src/lib/questguide.js';
import { merge, busy } from '../web/src/lib/questprog.js';
import { spots, setupQuestInfo } from '../server/questinfo.js';
import { QUICK } from './fixtures/quickguide.mjs';

const read = (html) => { const w = new Window(); w.document.body.innerHTML = html; const g = readSteps(w.document.body); return { g, steps: allSteps(g) }; };
const { g, steps } = read(QUICK);
const T = steps.map((s) => stepText(s.t));

test('stappen per deel, zonder itemlijst en zonder "Quest complete"', () => {
  assert.deepEqual(g.sections.map((s) => [s.name, s.steps.length]), [['Setting out', 2], ['The den', 3]]);
  assert.equal(T[0], 'Talk to Old Bramble on the ground floor of the mill');
  assert.equal(T[1], 'Talk to St. Osric');
  assert.ok(steps.every((s, i) => s.i === i) && new Set(steps.map((s) => s.id)).size === steps.length);
});
test('chatkeuzes op volgorde, met de quest aannemen erbij', () => {
  assert.deepEqual(steps[0].chat, [{ k: '2', t: 'Need a hand?' }, { k: 'Accept', t: '' }]);
  assert.ok(!/Need a hand/.test(T[0]));
});
test('waarschuwing, sub-uitleg, gevecht en benodigdheden per deel', () => {
  assert.equal(stepText(steps[1].notes[0].tok), 'He gives you a lantern.');
  assert.ok(steps[2].notes.some((n) => n.warn && /poison/.test(stepText(n.tok))));
  assert.ok(steps[3].fight);
  assert.deepEqual(g.sections[1].need.map((n) => [n.rec, stepText(n.tok)]), [[false, 'lantern'], [true, 'food']]);
});
test('tabel, beloningen en vervolgquests', () => {
  assert.deepEqual(g.details.items.map((x) => stepText(x.tok)), ['Rope', '10 coins']);
  assert.equal(stepText(g.details.enemies[0].tok), 'Den mother (level 40)');
  assert.deepEqual(g.rewards.map((x) => stepText(x.tok)), ['1,000 Agility experience', 'A mill key']);
  assert.equal(stepText(g.opens[0].tok), 'The Second Tale');
});
const info = {
  'Old Bramble': { n: 'Old Bramble', k: 'npc', at: [[100, 200, 0, 28]], im: 'a.png', w: 10, h: 20 },
  'St. Osric': { n: 'St. Osric', k: 'npc', at: [[900, 900, 0, 28], [120, 210, 1, 28]] },
  'Den mother': { n: 'Den mother', k: 'mon', at: [], m: { lv: [40] } },
  Lantern: { n: 'Lantern', k: 'item', at: [] },
};
test('per stap wie, waar en hoe zeker', () => {
  assert.ok(pagesOf({ g, steps }).includes('Den mother'));
  const e = enrich(steps, info, g);
  assert.deepEqual([e[0].w.n, e[0].p.x, e[0].sure], ['Old Bramble', 100, 'op']);
  assert.deepEqual([e[1].p.x, e[1].p.plane], [120, 1]); // de plek vlak bij de vorige, niet die aan de andere kant
  assert.equal(e[2].p, null); // een grot in: dan geen oude plek laten zien
  assert.equal(e[3].foe.n, 'Den mother');
  assert.deepEqual([e[4].w.n, e[4].sure], ['Old Bramble', 'op']); // "Bramble" zonder link
});
test('meer plekken en geen aanknopingspunt: dan geen plek', () => {
  assert.equal(spotOf(info['St. Osric'], [null]), null);
  assert.equal(spots([{ x: ['5'], y: ['5'] }, { x: 8, y: 9 }, { x: 50, y: 5 }]).length, 2);
});
test('een gids zonder checklist en een pagina zonder stappen', () => {
  const old = read('<h2>Rewards</h2><ul><li>Coins</li></ul><h2>Start</h2><ul><li>Talk to Ann.</li><li>Walk home.</li></ul>');
  assert.deepEqual(old.steps.map((s) => stepText(s.t)), ['Talk to Ann', 'Walk home']);
  assert.equal(read('<p>Niets</p>').g.total, 0);
});
test('server: doorverwijzing, groot plaatje, en één vraag per pagina', async () => {
  let run, calls = 0;
  const fetchCached = async (u) => {
    calls++;
    const q = new URL(u).searchParams, b = q.get('query') || '';
    if (q.get('prop') === 'pageimages') return { query: { redirects: [{ from: 'Bramble', to: 'Old Bramble' }], pages: [{ title: 'Old Bramble', pageimage: 'Old_Bramble_chathead.png', original: { width: 9, height: 9 } }] } };
    if (q.get('prop') === 'imageinfo') return { query: { pages: [{ title: 'File:Old Bramble.png', imageinfo: [{ width: 100, height: 200 }] }] } };
    return { bucket: b.includes('coordinates') ? [{ page_name: 'Old Bramble', x: [100], y: [200], plane: 0, mapid: 28 }] : b.includes('infobox_npc') ? [{ page_name: 'Old Bramble' }] : [] };
  };
  setupQuestInfo({ app: { get: (_p, f) => { run = f; } }, wrap: (f) => f, UpstreamError: Error, fetchCached, api: 'http://x/api.php', dataDir: '/nonexistent/x' });
  const ask = async (pages) => { let r; await run({ query: { pages } }, { json: (j) => { r = j; } }); return r.pages; };
  assert.deepEqual((await ask('bramble')).Bramble, { n: 'Old Bramble', k: 'npc', at: [[100, 200, 0, 28]], im: 'Old Bramble.png', w: 100, h: 200 });
  const n = calls; await ask('Bramble'); assert.equal(calls, n);
});
test('voortgang van twee vensters: de nieuwste stand per quest wint', () => {
  const m = merge({ a: { x: { at: 5, d: [1] }, y: { at: 1 } } }, { a: { x: { at: 3, d: [] }, y: { at: 2 } } });
  assert.deepEqual([m.a.x.at, m.a.y.at], [5, 2]);
  assert.deepEqual(busy({ p: { t: 'P', n: 3, d: [1], at: 1 }, q: { t: 'Q', n: 2, d: [1, 2], at: 9 }, r: { t: 'R', n: 4, d: [1], at: 2 } }).map((x) => x.t), ['R', 'P']);
});
