import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setupArt, ART } from '../server/art.js';
import { PLACES, placeOf, pagesOf, placeColors, artUrl } from '../web/src/lib/places.js';

class UpstreamError extends Error { constructor(s, m) { super(m); this.status = s; } }
const make = async (fetchImpl) => {
  let h; const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'art-'));
  setupArt({ app: { get: (_, f) => { h = f; } }, wrap: (f) => f, UpstreamError, dataDir, userAgent: 'x', fetchImpl });
  return (key) => new Promise((ok, no) => h({ params: { key } }, { set() { return this; }, send: ok }).catch(no));
};
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 1, 2]);

test('game-art: één keer ophalen, daarna van schijf', async () => {
  let n = 0;
  const get = await make(async () => { n++; return new Response(png); });
  assert.deepEqual(await get('rs3-geld'), png);
  assert.deepEqual(await get('rs3-geld'), png);
  assert.equal(n, 1);
});
test('game-art: alleen sleutels uit de lijst en alleen echte plaatjes', async () => {
  const get = await make(async () => new Response('<html>'));
  for (const k of ['constructor', '../settings', 'x']) await assert.rejects(get(k), { status: 404 });
  await assert.rejects(get('rs3-geld'), { status: 502 });
});
test('plekken: elke pagina hoort ergens en elke plek heeft beeld en kleur', () => {
  for (const g of ['rs3', 'osrs']) for (const p of PLACES) { assert.ok(ART[artUrl(g, p.key).slice(9)]); assert.match(placeColors(g, p.key).ground, /^#/); assert.ok(pagesOf(p, g).every(([, l]) => typeof l === 'string')); }
  assert.equal(placeOf('ge').key, 'geld'); assert.equal(placeOf(undefined).key, 'vandaag');
  assert.ok(pagesOf(PLACES[2], 'osrs').some(([k]) => k === 'questroute')); assert.ok(!pagesOf(PLACES[2], 'osrs').some(([k]) => k === 'lodestones'));
});
