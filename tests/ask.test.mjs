// Ask tick. moet op elke pagina van de app antwoord hebben, ook als je er iets omheen zegt of een letter omdraait.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { world } from './ask-world.mjs';
import { PLACES } from '../web/src/lib/places.js';
import { ABILITIES } from '../server/shared/actionbars.js';
import { FURNITURE } from '../server/shared/house.js';

const BANK = JSON.parse(fs.readFileSync(new URL('./ask-questions.json', import.meta.url))), M = world();
const all = Object.values(BANK).flat().map((l) => l.split('|')), run = (f) => all.filter(([q, by]) => M.ask(f(q), null, 1).by !== by).map(([q, by]) => `${f(q)} (${by})`);
test('vragen: elke RS3-pagina heeft een hele lijst', () => {
  for (const [id, , only] of [...PLACES.flatMap((p) => p.pages), ['settings']]) { if (only === 'osrs' || id === 'ask' || id === 'wiki') continue; assert.ok((BANK[id || 'overview'] || []).length >= 10, `te weinig vragen voor ${id || 'overview'}`); }
  assert.ok(all.length > 900);
});
test('vragen: elke vraag krijgt het goede soort antwoord', () => assert.deepEqual(run((q) => q), []));
test('vragen: beleefdheden eromheen maken niets uit', () => { assert.deepEqual(run((q) => `hey tick, weet jij ${q}?`), []); assert.deepEqual(run((q) => `kun je me vertellen ${q} alsjeblieft`), []); });
test('vragen: omgedraaide letters komen bijna altijd goed', () => { const typo = (q) => { const w = q.split(' '), i = w.reduce((a, x, j) => (x.length > w[a].length ? j : a), 0); if (w[i].length > 6) w[i] = w[i].slice(0, 3) + w[i][4] + w[i][3] + w[i].slice(5); return w.join(' '); }, bad = run(typo); assert.ok(bad.length < all.length * 0.02, bad.join('\n')); });
test('vragen: elke ability en elk meubel heeft een antwoord', () => {
  for (const n of Object.keys(ABILITIES)) { if (/^(Necromancy|Attack|Ranged|Magic) \(|^Weapon/.test(n)) continue; const r = M.ask(`wat doet ${n.replace(/[()]/g, '')}`, null, 1); assert.equal(r.by, 'abil', n); assert.ok(r.p[0].length > 8, `geen uitleg bij ${n}`); }
  for (const f of FURNITURE) for (const t of f.t) assert.match(M.ask(`hoe bouw ik ${t.n} in mijn huis`, null, 1).by, /furniture|cauldron/, t.n);
});
test('vragen: "skills gebruiken" bij een style gaat over abilities, niet over trainen', () => {
  const r = M.ask('welke skills moet ik gebruiken voor necromancy?'); assert.equal(r.by, 'bar'); assert.ok(r.rows.some((x) => x.t === 'Death Skulls'));
  assert.equal(M.ask('hoe train ik necromancy').by, 'train');
});
test('vragen: wat je vandaag deed noemt elke quest bij naam, ook uit je sessie, en telt niets dubbel', () => {
  const now = Date.now(), app = { log: () => [{ k: 'quest', name: 'Nature Spirit', t: now - 1000 }, { k: 'level', name: 'Fishing', n: 27, t: now - 1000 }, { k: 'quest', name: 'Priest in Peril', t: now - 40 * 864e5 }], sessions: () => [{ start: now - 5000, end: now - 500, xp: 10, skills: [{ skill: 'Fishing', from: 25, to: 27, xp: 10 }], quests: ['Nature Spirit', 'The Dig Site', 'Priest in Peril'] }], gain: () => ({ total: 10, per: { Fishing: 10 } }) }, W = world({ me: { app } });
  for (const q of ['welke questen heb ik vandaag gehaald', 'which quests did i finish today', 'hoeveel quests vandaag gedaan']) assert.deepEqual(W.ask(q).rows.map((x) => x.t).sort(), ['Nature Spirit', 'The Dig Site'], q);
  assert.equal(W.ask('welke levels heb ik vandaag gehaald').rows[0].t, 'Fishing 25 naar 27');
  assert.equal(W.ask('welke quests moet ik vandaag doen').by, 'questList');
});
test('vragen: nergens lege plekken in de tekst, ook niet zonder account of data', () => {
  const kaal = world({ me: { levels: {}, xp: {}, cash: null, worth: null, owned: new Set(), goals: [], list: [], combat: null, app: undefined, lodes: null }, d: { arch: null, dis: [], slayer: {}, titles: [], ach: [], gear: null, points: [], teles: [], training: null } });
  for (const B of [M, kaal]) for (const [q] of all) { const r = B.ask(q, null, 1); assert.doesNotMatch(JSON.stringify([r.t, r.p, r.rows.map((x) => `${x.t} ${x.s || ''}`)]), /undefined|NaN|\[object/, q); }
});
