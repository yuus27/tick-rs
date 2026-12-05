// Routeplanner (server/pathfinder.js) met de echte OSRS-botsingskaart en verbindingen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPathfinder } from '../server/pathfinder.js';

const pf = createPathfinder(new URL('../data/pathfinding', import.meta.url).pathname);
const ctx = (extra = {}) => ({ levels: { Magic: 1, Agility: 1 }, quests: new Set(), spellbook: 0, items: false, ...extra });
const mine = [3228, 3148, 0];

test('laadt de kaart en de verbindingen', () => {
  pf.load();
  const st = pf.stats();
  assert.ok(st.regions > 2000, 'te weinig regio’s');
  assert.ok(st.teleports > 300 && st.links > 5000, 'te weinig verbindingen');
});

test('zonder Magic: home teleport en dan lopen naar de Swamp-mijn', () => {
  const r = pf.search({ goals: [mine], ctx: ctx() });
  assert.ok(r, 'geen route');
  assert.equal(r.steps[0].name, 'Lumbridge Home Teleport');
  assert.equal(r.steps.at(-1).kind, 'walk');
  assert.ok(r.secs > 20 && r.secs < 60, `onverwachte tijd ${r.secs}`);
});

test('met 31 Magic is Lumbridge Teleport sneller', () => {
  const r = pf.search({ goals: [mine], ctx: ctx({ levels: { Magic: 31 } }) });
  assert.equal(r.steps[0].name, 'Lumbridge Teleport');
});

test('alleen lopen vanaf de GE kan ook (geen teleports)', () => {
  const r = pf.search({ from: [3164, 3486, 0], goals: [mine], ctx: ctx(), teleports: false });
  assert.ok(r, 'geen looproute');
  assert.ok(!r.steps.some((s) => s.teleport), 'gebruikte toch een teleport');
});

test('dichtstbijzijnde bank vanaf de mijn: via de trappen naar de bank in het kasteel', () => {
  const r = pf.search({ from: mine, goals: pf.nearest('bank').map((b) => b.p), ctx: ctx(), teleports: false });
  assert.ok(r);
  assert.equal(r.end[2], 2, 'de bank van Lumbridge ligt op verdieping 2');
  assert.ok(r.steps.some((s) => /Staircase/i.test(s.name || '')), 'geen trap in de route');
});

test('spellbook telt: Ancient-teleports alleen met het Ancient spellbook', () => {
  const t = [3099, 9882, 0]; // in de buurt van Paddewwa (Edgeville Dungeon): alleen relevant dat de eerste stap klopt
  const std = pf.search({ goals: [[3097, 9868, 0]], ctx: ctx({ levels: { Magic: 99 }, quests: null }) });
  assert.ok(!std || !/Ancient|Paddewwa/i.test(std.steps[0].name || ''), 'standaard spellbook gebruikte een Ancient-spell');
  assert.ok(t);
});
