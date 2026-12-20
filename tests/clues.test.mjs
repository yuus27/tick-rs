// Clue-hulp: coördinaten, kompas-triangulatie en scans (posities van de RuneScape Wiki)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCoords, coordToTile, searchClues, bearing, rankCompass, decideCompass, nextLodestone, filterScan, scanAreas, mapImage, dirName } from '../web/src/lib/clues.js';

test('coördinaten: tekst van de scroll → de juiste tegel', () => {
  // Echte clues: Nature Grotto (hard) en de Asgarnian Ice Dungeon (medium)
  assert.deepEqual(coordToTile(parseCoords('05 degrees 37 minutes north\n31 degrees 15 minutes east')), { x: 3440, y: 3341 });
  assert.deepEqual(coordToTile(parseCoords('00 degrees 31 minutes south 17 degrees 43 minutes east')), { x: 3007, y: 3144 });
  assert.deepEqual(parseCoords('05.37N 31.15E'), { ndeg: 5, nmin: 37, ns: 'N', edeg: 31, emin: 15, ew: 'E' });
  assert.equal(parseCoords('0 31 Z 17 43 O').ns, 'S');
  assert.equal(parseCoords('geen coördinaat'), null);
  const clues = [{ ty: 'coordinate', d: 'hard', c: '05 degrees 37 minutes north, 31 degrees 15 minutes east', x: 3440, y: 3341 }, { ty: 'cryptic', c: 'Search the drawers', x: 1, y: 1 }];
  assert.equal(searchClues(clues, '05 37 N 31 15 E').length, 1);
});

test('kompas: twee metingen vanaf lodestones wijzen één plek aan', () => {
  const spots = [{ x: 2878, y: 3529, ti: 'Burthorpe' }, { x: 3240, y: 3478, ti: 'Varrock' }, { x: 3100, y: 3200, ti: 'Draynor' }];
  const falador = { x: 2967, y: 3403 }; const lumbridge = { x: 3233, y: 3221 };
  const target = spots[1];
  const r = rankCompass(spots, [{ ...falador, angle: Math.round(bearing(falador, target)) }, { ...lumbridge, angle: Math.round(bearing(lumbridge, target)) }]);
  assert.equal(r[0].ti, 'Varrock');
  assert.ok(r[0].err < 1 && r[1].err > 20);
  assert.equal(decideCompass(r, 2).best.ti, 'Varrock');
  // Twee plekken vlak naast elkaar en een onnauwkeurige pijl: geen voorbarig "gevonden", wel een tip waar je verder meet
  const close = [{ x: 3240, y: 3478, ti: 'A' }, { x: 3246, y: 3482, ti: 'B' }];
  const r2 = rankCompass(close, [{ ...falador, angle: Math.round(bearing(falador, close[0])) + 3 }, { ...lumbridge, angle: Math.round(bearing(lumbridge, close[0])) - 3 }]);
  assert.equal(decideCompass(r2, 2).best, null);
  assert.equal(nextLodestone([{ name: 'Varrock', x: 3213, y: 3376 }, { name: 'Falador', ...falador }], r2[0], [falador]).name, 'Varrock');
  assert.equal(dirName(270), 'W');
  assert.equal(Math.round(bearing({ x: 0, y: 0 }, { x: 0, y: 10 })), 0);
});

test('scan: afstand van de orb filtert de plekken', () => {
  const spots = [{ x: 100, y: 100 }, { x: 120, y: 100 }, { x: 100, y: 140 }];
  assert.deepEqual(filterScan(spots, [{ x: 100, y: 110, paces: 10 }]), [spots[0]]);
  assert.deepEqual(filterScan(spots, [{ x: 100, y: 100, far: true, range: 25 }]), [spots[2]]);
  assert.equal(filterScan(spots, []).length, 3);
  const areas = scanAreas([{ ty: 'scan', pg: 'Clue scroll (elite) - Varrock', d: 'elite', x: 1, y: 1 }]);
  assert.equal(areas[0].wording, 'Varrock and the Grand Exchange');
});

test('kaartplaatje van de wiki', () => {
  assert.equal(mapImage({ im: 'Clue scroll (easy) - Falador standing stones.png' }), 'https://runescape.wiki/images/Clue_scroll_(easy)_-_Falador_standing_stones_map.png');
});
