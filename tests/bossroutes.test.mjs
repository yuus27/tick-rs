// "Zo kom je er" bij elke RS3-boss: overal stappen, en geen richting naar een plek op een andere kaart.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RS3_BOSSES } from '../server/shared/rs3bosses.js';
import { BOSS_ROUTES, bossRoute, hasPortal } from '../server/shared/bossroutes.js';
import { wayTo } from '../web/src/lib/mapplaces.js';

const teles = JSON.parse(fs.readFileSync(new URL('../data/teleports/rs3.json', import.meta.url), 'utf8')).teleports, ctx = { levels: {}, questOf: () => 'done', lodestones: null };
test('elke route hoort bij een boss die bestaat', () => { const keys = new Set(RS3_BOSSES.map((b) => b.key)); for (const k of Object.keys(BOSS_ROUTES)) assert.ok(keys.has(k), k); });
test('bij elke boss staat waar je begint en wat je daarna doet', () => {
  for (const b of RS3_BOSSES) {
    const r = bossRoute(b); assert.ok(r.steps.length, `${b.key}: geen stappen`);
    if (['mimic', 'araxxor', 'solak', 'durzag', 'yaka'].includes(b.key)) continue; // je teleporteert erheen of de uitleg noemt zelf het beginpunt
    const w = r.from ? null : wayTo(r.pin, teles, ctx); assert.ok(r.from || (w && w.dist <= 340), `${b.key}: geen beginpunt`);
  }
});
test('Jad: lodestone, vulkaan, dan de Fight Cave; na een kill staat de portal vooraan', () => {
  const jad = RS3_BOSSES.find((b) => b.key === 'jad'), r = bossRoute(jad), w = wayTo(r.pin, teles, ctx);
  assert.equal(w.t.name, 'Karamja lodestone'); assert.equal(w.dir, 'oosten'); assert.equal(r.inside.mapId, 12); assert.ok(r.fast.some(([n]) => n === 'Fairy ring BLP'));
  assert.equal(bossRoute(jad, true).fast[0][0], "War's Retreat"); assert.equal(hasPortal('aod'), false);
});
test('een kaartlink wordt weer een plek voor de kleine kaart; links naar de kaart in het algemeen niet', async () => {
  const { placeOf } = await import('../web/src/lib/minimap.js'), { mapHref } = await import('../web/src/lib/map.js');
  assert.deepEqual(placeOf(mapHref({ x: 4607, y: 5130, plane: 1, mapId: 12, zoom: 3, label: 'Jad & co' })), { x: 4607, y: 5130, plane: 1, mapId: 12, zoom: 3, label: 'Jad & co' });
  assert.equal(placeOf('#/map?lens=quests'), null); assert.equal(placeOf('#/map'), null); assert.equal(placeOf('#/quests'), null);
});
