// AI-koppeling: de nieuwe RS3-tools (bosses, quest route, plekken, patch impact, titles, vandaag) en de schrijftools.
// Een kleine nagemaakte tick.-server levert de data; de echte gebundelde code rekent.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { setupMcp } from '../server/mcp.js';
import { TOOL_TOPIC } from '../server/shared/aiperms.js';
import { questPlanFor, bossPlanFor } from '../web/src/lib/rs3plans.js';
import { sortTitles } from '../web/src/lib/titles.js';
import { bossName } from '../web/src/lib/bosses.js';
import { aiOps } from '../web/src/lib/aiops.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T0 = Date.now() - 3 * 864e5;
const LV = { Attack: 60, Strength: 60, Necromancy: 74, Mining: 53, Magic: 50, Fishing: 20, Agility: 30, Defence: 70, Constitution: 64, Prayer: 73 };
const PLAYER = { name: 'Speler', skills: Object.entries(LV).map(([name, level]) => ({ name, level, xp: level * 5000 })), quests: { 'The Spirit of War': 'done', 'Fishing Contest': 'none', Watchtower: 'none', 'Haunted Mine': 'none' }, questPoints: 50, activities: [{ date: new Date().toISOString(), type: 'boss_kills', text: 'I killed 5 Giant moles.' }] };
const QUESTS = [
  { n: 'Fishing Contest', len: 'Short', qp: 1, xp: { Fishing: 2437 }, lv: { Fishing: 10 }, q: [] },
  { n: 'Watchtower', len: 'Long', qp: 4, xp: { Magic: 15250 }, lv: { Magic: 14 }, q: [] },
  { n: 'Haunted Mine', len: 'Long', qp: 2, xp: { Strength: 22000 }, lv: { Agility: 90 }, q: [] },
];
const TITLES = [{ n: 'of the Elves', how: 'Watchtower', src: 'Quest', q: 'Watchtower' }, { n: 'Don', how: 'Haunted Mine', src: 'Quest', q: 'Haunted Mine', pre: 1 }, { n: 'the Brave', how: 'Daily', src: 'Other' }, { n: 'the Red', how: 'A', src: 'Other' }, { n: 'the Red', how: 'B', src: 'Other' }];
const SPOTS = { skills: { Mining: { 'Runite rock': { spots: [[2628, 3147, 8], [2838, 3246, 4]], under: 25 }, 'Copper rock': { spots: [[3229, 3148, 6]], under: 0 } }, Woodcutting: { Yew: { spots: [[3087, 3235, 5]], under: 0 } } } };
const DATA = { quests: { quests: QUESTS }, titles: { titles: TITLES }, spots: SPOTS, bosses: { bosses: { mole: { unknown: 0, drops: [{ n: 'Dragon bones', p: 1, q: 2 }] } } }, updates: { updates: [{ n: 'Whip Rebalance', t: T0, text: 'We changed the Abyssal whip.' }] } };
const PREP = JSON.parse(await fs.readFile(new URL('./fixtures/bossprep.json', import.meta.url), 'utf8'));
DATA.prep = { bosses: PREP.prep }; DATA.gear = PREP.gear;
let store, srv, call, rpc, slow = null;

before(async () => {
  store = { settings: { game: 'rs3', rs3Name: 'Speler' }, goals: [], watchlist: { rs3: [] }, advlog: {}, rs3log: {}, wealth: { 'rs3:speler': { cash: 5, holdings: [{ id: 4151, name: 'Abyssal whip', qty: 3 }] } } };
  const app = express();
  app.use(express.json());
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tick-mcp-'));
  await fs.writeFile(path.join(dir, 'mcp.json'), JSON.stringify({ enabled: true, write: true, token: 'x'.repeat(48) }));
  const wait = (n) => (slow === n ? new Promise(() => {}) : null);
  app.get('/api/rs3/player/:n', (q, r) => r.json(PLAYER));
  app.get('/api/rs3/data/:n', async (q, r) => { await wait(q.params.n); if (DATA[q.params.n]) r.json(DATA[q.params.n]); else r.status(502).json({ error: 'niet bereikbaar' }); });
  app.get('/api/rs3/teleports', (q, r) => r.json({ teleports: [['yan', 'Yanille', 2529, 3094], ['lum', 'Lumbridge', 3233, 3221], ['fal', 'Falador', 2967, 3403]].map(([id, n, x, y]) => ({ id, name: `${n} lodestone`, kind: 'lodestone', x, y, plane: 0, mapId: -1 })) }));
  app.get('/api/rs3/queststarts', (q, r) => r.json({ quests: [{ title: 'Watchtower', x: 2547, y: 3113, plane: 2, mapId: 28 }] }));
  app.get('/api/rs3/mappoints', (q, r) => r.json({ points: [] }));
  app.get('/api/rs3/prices/mapping', (q, r) => r.json([{ id: 4151, name: 'Abyssal whip', limit: 10 }, { id: 536, name: 'Dragon bones', limit: 100 }]));
  app.get('/api/rs3/prices/latest', (q, r) => r.json({ data: { 4151: { high: 1100, low: 1100, highTime: 1, lowTime: 1 }, 536: { high: 2000, low: 2000 } } }));
  app.get('/api/rs3/prices/timeseries', (q, r) => r.json({ data: [[T0 - 36e5, 1000], [T0 + 36e5, 1050], [Date.now() - 36e5, 1100]].map(([t, p]) => ({ timestamp: Math.round(t / 1000), avgHighPrice: p, avgLowPrice: p })) }));
  app.get('/api/store/:k', (q, r) => r.json(store[q.params.k] ?? null));
  const wrap = (fn) => (q, r) => fn(q, r).catch((e) => r.status(500).json({ error: e.message }));
  const mcp = await setupMcp({ app, DATA_DIR: dir, ROOT, version: '0', wrap, storeRead: async (k) => store[k] ?? null, storeMutate: async (k, fn) => { const n = fn(store[k] ?? null); if (n !== undefined) store[k] = n; return store[k]; }, emit() {} });
  srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const base = `http://127.0.0.1:${srv.address().port}`;
  await mcp.onListen(srv.address().port);
  const info = await (await fetch(`${base}/api/mcp/info`, { headers: { 'x-tick': '1' } })).json();
  rpc = async (method, params) => (await (await fetch(`${base}/api/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${info.token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()).result;
  call = async (name, args = {}) => { const r = await rpc('tools/call', { name, arguments: args }); const t = r.content[0].text; if (r.isError) throw new Error(t); return JSON.parse(t); };
});
after(() => { srv?.closeAllConnections?.(); srv?.close(); });

test('uitleg van alle tools blijft kort (tokens), en geen oude paginanamen', async () => {
  const { tools } = await rpc('tools/list');
  const txt = JSON.stringify(tools);
  assert.equal(tools.length, 48);
  assert.ok(txt.length <= 25000, `tools/list is ${txt.length} tekens`);
  assert.doesNotMatch(txt + (await rpc('initialize', {})).instructions, /Vermogen|Doelen|Stappenplan|Progressie|Kaart page/);
  for (const t of tools) { const w = !t.annotations.readOnlyHint; assert.equal(w, t.name in TOOL_TOPIC, t.name); }
});

test('bosses, quest route en titles zeggen hetzelfde als de pagina', async () => {
  const b = await call('rs3_bosses');
  const page = bossPlanFor({ player: PLAYER, levels: LV, questMap: PLAYER.quests });
  assert.equal(b.next.canDoNow, true); assert.ok(b.counts.too_weak > 0 && b.closestUnlocks.length > 0);
  assert.equal(b.next.boss, 'Hermod');
  assert.equal(b.defeated, `${page.done}/62`);
  const q = await call('rs3_quest_route');
  const plan = questPlanFor({ player: PLAYER, questMap: PLAYER.quests, quests: QUESTS });
  assert.deepEqual(q.route.map((x) => x.quest), plan.route.map((x) => x.n));
  assert.equal(q.route.find((x) => x.quest === 'Watchtower').nearestTeleport.teleport, 'Yanille lodestone');
  const t = await call('rs3_titles');
  const s = sortTitles(TITLES, { questStatus: (n) => PLAYER.quests[n] || 'none', missing: plan.missing });
  assert.equal(t.next.quest, s.quests[0].q);
  assert.equal(t.next.readyNow, true);
  assert.deepEqual(t.thenQuests[0].missing, ['Agility 90 (you: 30)']);
});

test('een boss: drops en de weg; onbekend of dubbel wordt niet geraden', async () => {
  const m = await call('rs3_bosses', { boss: 'giant mole' });
  // Dezelfde voorbereiding als op de bosspagina
  assert.ok(m.preparation?.style && m.preparation.checks.length > 1); assert.match(m.preparation.collection.found, /\/3$/); assert.equal(m.preparation.hardestHit.damage, 4000); assert.ok(m.preparation.bring.length > 1);
  assert.equal(m.gpPerKill, 4000);
  assert.equal(m.status, 'done');
  assert.equal(m.nearestTeleport.teleport, 'Falador lodestone');
  assert.equal((await call('rs3_bosses', { boss: 'Raksha' })).exactLocationKnown, false);
  assert.deepEqual((await call('rs3_bosses', { boss: 'dagannoth' })).ambiguous.length, 3);
  await assert.rejects(call('rs3_bosses', { boss: 'Banaan' }), /Onbekende boss/);
});

test('waar vind je iets: enkelvoud, meervoud, beste voor je level en eilanden', async () => {
  for (const w of ['runite', 'Runite ore', 'runite rocks']) assert.equal((await call('rs3_where', { what: w })).what, 'Runite', w);
  assert.equal((await call('rs3_where', { what: 'yews' })).skill, 'Woodcutting');
  const best = await call('rs3_where', { skill: 'Mining' });
  assert.equal(best.what, 'Runite');
  assert.equal(best.places[0].x, 2628);
  assert.equal(best.places[1].nearestTeleport.island, 'Crandor');
  assert.match(best.note, /not filled in their lodestones/);
  assert.equal((await call('rs3_where', { what: 'banaan' })).found, false);
  store.lodestones = { 'rs3:speler': ['fal'] };
  const r = await call('rs3_where', { what: 'runite' });
  assert.doesNotMatch(JSON.stringify(r), /Yanille lodestone/);
  delete store.lodestones;
});

test('patch impact rekent met je holdings', async () => {
  const p = await call('rs3_patch_impact');
  assert.equal(p.holdings[0].changePct, 10);
  assert.equal(p.holdingsValueChange, 300);
  assert.equal((await call('rs3_patch_impact', { update: 'bestaat niet' })).found, false);
});

test('vandaag: één voorstel per soort, en een kapot onderdeel houdt de rest niet tegen', async () => {
  store.goals = [{ id: 'g1', game: 'rs3', owner: 'rs3:speler', type: 'plan', title: 'Robes', steps: [{ id: 's1', text: '7x Ensouled cloth', done: true }, { id: 's2', text: 'Crafting 55', skill: 'Crafting', level: 55 }] }];
  const d = await call('rs3_today', { minutes: 30, focus: 'bosses' });
  assert.equal(d.bosses.boss, 'Hermod');
  assert.ok(d.order.length > 1 && d.order.every((x) => x.do && x.why), 'zelfde volgorde als de app');
  assert.equal(d.quests.quest, 'Fishing Contest');
  assert.equal(d.quests.fitsInTime, true);
  assert.equal(d.goal.progressPct, 50);
  assert.equal(d.skilling.gather, 'Runite');
  assert.ok(d.unavailable?.money, 'de money-making gids bestaat hier niet');
  assert.ok(Object.keys(d).indexOf('bosses') < Object.keys(d).indexOf('quests'), 'je voorkeur staat voorop');
  assert.ok(JSON.stringify(d).length < 6000);
});

test('zonder quests of RSN: uitleg in plaats van een gok', async () => {
  const q = PLAYER.quests; PLAYER.quests = null;
  store.quests = {};
  // De speler wordt niet bewaard in deze testserver, dus dit telt meteen
  assert.match((await call('rs3_quest_route')).note, /unknown/);
  PLAYER.quests = q;
  store.settings = { game: 'rs3' };
  await assert.rejects(call('rs3_today'), /RSN/);
  await assert.rejects(call('tick_rs3_bosses', { names: ['Giant mole'] }), /account/);
  store.settings = { game: 'rs3', rs3Name: 'Speler' };
});

test('schrijven: bosses, titles, stappen en watchlist, elk terug te draaien via het logboek', async () => {
  store.rs3log = { 'rs3:speler': { arch: ['x'] } };
  store.ailog = [];
  store.watchlist = { rs3: [{ id: 1, name: 'Rune bar', below: 5 }, { id: 2, name: 'Rune ore' }] };
  const undoLast = () => { for (const [k, fn] of aiOps(store.ailog[0]).undo) store[k] = fn(store[k]); };
  const b = await call('tick_rs3_bosses', { names: ['KBD', 'dagannoth', 'Kree’arra'] });
  assert.deepEqual(b.names, ['King Black Dragon', "Kree'arra"]);
  assert.equal(b.unknown.length, 1);
  assert.deepEqual(store.rs3log['rs3:speler'], { arch: ['x'], bosses: ['kbd', 'kree'] });
  await call('tick_rs3_bosses', { names: ['kbd'], undo: true });
  assert.deepEqual(store.rs3log['rs3:speler'].bosses, ['kree']);
  undoLast();
  assert.deepEqual(store.rs3log['rs3:speler'].bosses.sort(), ['kbd', 'kree']);
  assert.match((await call('tick_rs3_titles', { names: ['the brave', 'the Red'] })).unknown[0], /meer bronnen/);
  assert.deepEqual(store.rs3log['rs3:speler'].titles, ['the Brave|Daily']);
  await call('tick_rs3_titles', { names: ['the Red|B'] });
  assert.ok(store.rs3log['rs3:speler'].titles.includes('the Red|B'));

  store.goals = [{ id: 'g1', game: 'rs3', type: 'plan', title: 'Robes', steps: [{ id: 's1', text: '7x Ensouled cloth' }, { id: 's2', text: '5x Ensouled thread', done: true }] }];
  const old = structuredClone(store.goals);
  await assert.rejects(call('update_goal_steps', { id: 'g1', done: ['ensouled'] }), /meer stappen/);
  assert.deepEqual(store.goals, old);
  const st = await call('update_goal_steps', { id: 'g1', done: ['cloth'], undone: ['s2'], add: ['Crafting 55'] });
  assert.deepEqual(st.steps.map((x) => x.done), [true, false, false]);
  assert.equal(store.goals[0].steps[2].skill, 'Crafting');
  undoLast();
  assert.deepEqual(store.goals, old);

  await assert.rejects(call('remove_watchlist_item', { item: 'rune' }), /precies één/);
  const w = structuredClone(store.watchlist);
  await call('remove_watchlist_item', { item: 'rune bar' });
  assert.deepEqual(store.watchlist.rs3.map((x) => x.id), [2]);
  undoLast();
  assert.deepEqual(store.watchlist, w);
});
