// "Jouw route" op echte koppen van de RuneScape Wiki (opgehaald 8 december 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRange, routeGroups, currentStep, stepDone, OPEN_END } from '../web/src/lib/guideRoute.js';

const secs = (str) => str.split(' ; ').map((x, i) => { const [number, line] = x.split('|'); return { number, line, anchor: 'a' + i, toclevel: number.split('.').length }; });
const NECRO = secs('1|Summary ; 2|Starting off ; 3|Combat setup ; 3.1|Weapons ; 3.2|Armour ; 3.2.1|Hybrid power armour ; 3.2.2|Armour set ; 3.2.3|Levels 1–60 ; 3.2.4|Levels above 70 ; 3.3|Other slots ; 3.4|Revolution ability bar ; 3.4.1|Level 70 onwards ; 3.5|Prayers ; 4|Combat training ; 4.1|Levels 1–30 ; 4.1.1|Tier 20 to 50 gear upgrades ; 4.2|Levels 30–40 ; 4.3|Levels 40–50 ; 4.4|Levels 50–60 ; 4.5|Levels 60–70 ; 4.5.1|Tier 60 gear upgrades ; 4.6|Levels 70–80 ; 4.6.1|Tier 70 gear upgrades ; 4.7|Levels 80–90 ; 4.8|Levels 90–120 ; 4.8.1|Tier 90 gear upgrades ; 5|High-level rituals (levels 90–120) ; 5.3|Levels 90–99 ; 5.4|Levels 99–120 ; 6|Useful equipment');
const MAGIC = secs('1|Combat training ; 1.1|Equipment ; 1.5|Levels 1/20-30 ; 1.6|Levels 30-40 ; 1.7|Levels 40-50 ; 1.8|Levels 50-60 ; 1.9|Level 60-70 ; 1.10|Levels 70+ ; 1.10.1|Shattered Worlds ; 1.11|Level 80+ ; 1.12|Level 99+ ; 2|Non-combat training methods ; 2.1|Levels 1-20: Balthazar Beauregard\'s Big Top Bonanza ; 2.2|Levels 43-45: Superheat Item ; 2.3|Level 55+: High Level Alchemy ; 2.4|Level 77+: Superglass Make ; 2.5|Level 91+: Sift Soil');

test('Necromancy: de route is "Combat training", niet een mix met gear-tiers en ability bars', () => {
  const { main, other } = routeGroups(NECRO);
  assert.deepEqual(main.steps.map((s) => s.text), ['Levels 1–30', 'Levels 30–40', 'Levels 40–50', 'Levels 50–60', 'Levels 60–70', 'Levels 70–80', 'Levels 80–90', 'Levels 90–120']);
  assert.equal(main.steps[currentStep(main.steps, 43)].text, 'Levels 40–50');
  assert.ok(stepDone(main.steps[1], 43) && !stepDone(main.steps[2], 43));
  assert.ok(other.some((g) => g.title === 'High-level rituals (levels 90–120)'));
});

test('Magic: open einde ("Level 80+") en de smalste stap wint', () => {
  assert.deepEqual(parseRange('Level 80+'), [80, OPEN_END]);
  assert.deepEqual(parseRange('Level 70 onwards'), [70, OPEN_END]);
  assert.deepEqual(parseRange('Levels 1/20-30'), [20, 30]);
  const { main, other } = routeGroups(MAGIC);
  assert.equal(main.title, 'Combat training');
  assert.equal(main.steps[currentStep(main.steps, 85)].text, 'Level 80+');
  assert.equal(stepDone(main.steps.find((s) => s.text === 'Levels 70+'), 85), false);
  assert.equal(other[0].title, 'Non-combat training methods');
});
