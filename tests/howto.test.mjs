// Unit-tests voor "Hoe kom ik hier?" (web/src/lib/howto.js) en het uitlezen van coördinaten uit wikitekst.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { howToGet, checkReq, tiles, missingText } from '../web/src/lib/howto.js';
import { parseCoords } from '../server/maplayers.js';

const osrs = JSON.parse(fs.readFileSync(new URL('../data/teleports/osrs.json', import.meta.url), 'utf8')).teleports;
const rs3 = JSON.parse(fs.readFileSync(new URL('../data/teleports/rs3.json', import.meta.url), 'utf8')).teleports;
const swampMine = { x: 3228, y: 3148, plane: 0 };

test('teleport-data is compleet en heeft geldige coördinaten', () => {
  assert.ok(osrs.length > 100, 'te weinig OSRS-teleports');
  assert.ok(rs3.length >= 20, 'te weinig lodestones');
  for (const t of [...osrs, ...rs3]) {
    assert.ok(t.id && t.name && Number.isFinite(t.x) && Number.isFinite(t.y), `kapotte teleport ${JSON.stringify(t)}`);
  }
  assert.equal(new Set(osrs.map((t) => t.id)).size, osrs.length, 'dubbele ids');
});

test('afstand: schuin telt als recht, ondergronds telt als de plek erboven', () => {
  assert.equal(tiles({ x: 0, y: 0 }, { x: 3, y: 5 }), 5);
  assert.equal(tiles({ x: 3222, y: 3218 }, { x: 3222, y: 3218 + 6400 }), 0);
});

test('eisen: level, quest en voorwerp', () => {
  const lumb = osrs.find((t) => t.name === 'Lumbridge Teleport');
  assert.equal(checkReq(lumb, { levels: { Magic: 25 } }).status, 'locked');
  assert.match(missingText(checkReq(lumb, { levels: { Magic: 25 } }).missing), /31 Magic \(jij: 25\)/);
  assert.equal(checkReq(lumb, { levels: { Magic: 31 } }).status, 'ok');
  const ard = osrs.find((t) => t.name === 'Ardougne Teleport');
  assert.equal(checkReq(ard, { levels: { Magic: 60 }, questOf: () => 'none' }).status, 'locked');
  assert.equal(checkReq(ard, { levels: { Magic: 60 }, questOf: () => 'done' }).status, 'ok');
  assert.equal(checkReq(ard, { levels: { Magic: 60 } }).status, 'unknown');
  const glory = osrs.find((t) => t.kind === 'item');
  assert.equal(checkReq(glory, {}).status, 'item');
});

test('Lumbridge Swamp-mijn: zonder Magic is de home teleport de beste optie', () => {
  const r = howToGet(swampMine, osrs, { levels: { Magic: 1 }, questOf: () => 'none' });
  const usable = r.options.filter((o) => o.check.status === 'ok');
  assert.equal(usable[0].t.name, 'Lumbridge Home Teleport');
  assert.ok(r.locked.some((o) => o.t.name === 'Lumbridge Teleport'), 'Lumbridge Teleport hoort als "je mist" te verschijnen');
});

test('met 31 Magic wint Lumbridge Teleport van de home teleport', () => {
  const r = howToGet(swampMine, osrs, { levels: { Magic: 31 }, questOf: () => 'none' });
  const ok = r.options.filter((o) => o.check.status === 'ok');
  assert.equal(ok[0].t.name, 'Lumbridge Teleport');
});

test('een teleport naar een grot telt niet voor een plek aan de oppervlakte', () => {
  const r = howToGet(swampMine, osrs, { levels: { Magic: 99 }, questOf: () => 'done' });
  assert.ok(!r.options.some((o) => o.t.y >= 4200), 'grot- of instance-teleport tussen de opties');
});

test('RS3: dichtstbijzijnde lodestone', () => {
  const r = howToGet({ x: 3240, y: 3200 }, rs3, {});
  assert.equal(r.options[0].t.name, 'Lumbridge lodestone');
});

test('coördinaten uit wikitekst', () => {
  assert.deepEqual(parseCoords('{{LocLine|location=x|mapID=0|plane=1|x:3228,y:3148}}'), { x: 3228, y: 3148, plane: 1, mapId: 0 });
  assert.deepEqual(parseCoords('{{Map|x=3200|y=3300|plane=1|mapID=28}}'), { x: 3200, y: 3300, plane: 1, mapId: 28 });
  assert.deepEqual(parseCoords('{{Map|3096,9834|plane=2|mapID=-1}}'), { x: 3096, y: 9834, plane: 2, mapId: -1 });
  assert.equal(parseCoords('geen coördinaten hier'), null);
});

test('RS3: lodestones die je niet hebt aangevinkt tellen niet mee', async () => {
  const { checkReq, howToGet, missingText } = await import('../web/src/lib/howto.js');
  const lum = { id: 'lode_lumbridge', kind: 'lodestone', name: 'Lumbridge lodestone', x: 3232, y: 3221, plane: 0, cast: 10, req: {} };
  const ak = { id: 'lode_al_kharid', kind: 'lodestone', name: 'Al Kharid lodestone', x: 3296, y: 3184, plane: 0, cast: 10, req: {} };
  assert.equal(checkReq(lum, {}).status, 'ok');
  const c = checkReq(lum, { lodestones: new Set(['lode_al_kharid']) });
  assert.equal(c.status, 'locked');
  assert.equal(missingText(c.missing), 'deze lodestone activeren');
  const r = howToGet({ x: 3230, y: 3220 }, [lum, ak], { lodestones: new Set(['lode_al_kharid']) });
  assert.equal(r.options[0].t.id, 'lode_al_kharid');
  assert.equal(r.locked[0].t.id, 'lode_lumbridge');
});
