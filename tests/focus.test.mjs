import test from 'node:test';
import assert from 'node:assert/strict';
import { focusSkill } from '../web/src/lib/focus.js';
import { SKILL_PLACES, artUrl, figureUrl, placeColors, fixedPlace } from '../web/src/lib/places.js';
import { artFor } from '../web/src/lib/wrappedcard.js';
import { GAMES } from '../web/src/lib/games.js';
import { ART } from '../server/art.js';

const v = (name, xp, toNext, prog) => ({ name, xp, toNext, prog });
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

test('elke RS3-skill heeft een eigen plek, een bereikbaar plaatje en een leesbare kleur', () => {
  assert.deepEqual(Object.keys(SKILL_PLACES).sort(), [...GAMES.rs3.skills].sort());
  assert.equal(new Set(Object.values(SKILL_PLACES).map((p) => p.img)).size, GAMES.rs3.skills.length);
  for (const [s, p] of Object.entries(SKILL_PLACES)) {
    assert.ok(ART[artUrl('rs3', 'vandaag', s).slice(9)], s);
    if (p.fig) assert.ok(ART[figureUrl('rs3', s).slice(9)], s);
    assert.ok((lum(p.accent) + 0.05) / (lum(p.ground) + 0.05) >= 7, `${s}: te weinig contrast`);
  }
});
test('beeld volgt alleen op Vandaag je skill, met de plek uit je eigen game', () => {
  assert.equal(artUrl('rs3', 'geld', 'Mining'), '/api/art/rs3-geld');
  assert.equal(artUrl('osrs', 'vandaag', 'Mining'), '/api/art/osrs-skill-mining'); assert.equal(artUrl('osrs', 'vandaag', 'Necromancy'), '/api/art/osrs-vandaag');
  assert.ok(ART[artUrl('rs3', 'vandaag', null).slice(9)]);
  assert.notDeepEqual(placeColors('rs3', 'vandaag', 'Fishing'), placeColors('rs3', 'vandaag', 'Mining'));
  assert.equal(figureUrl('rs3', 'Fishing'), null);
  assert.equal(fixedPlace({ place: 'Ranged' }), 'Ranged'); assert.equal(fixedPlace({ place: 'auto' }), null); assert.equal(fixedPlace({}), null);
});
test('focus: doel, dan laatst getraind, dan dichtst bij een level, dan sterkste', () => {
  const views = { Mining: v('Mining', 500, 100, 0.9), Ranged: v('Ranged', 9000, 900, 0.2), Magic: v('Magic', 99999, null, 1) };
  const hist = [{ game: 'rs3', start: 5, end: 6, xp: 10, skills: [{ skill: 'Ranged', xp: 10, from: 1, to: 1 }] }];
  assert.equal(focusSkill({ game: 'rs3', views, hist }), 'Ranged');
  assert.equal(focusSkill({ game: 'rs3', views }), 'Mining');
  assert.equal(focusSkill({ game: 'rs3', views: { Magic: views.Magic } }), 'Magic');
  assert.equal(focusSkill({ game: 'rs3', views, hist, goals: [{ game: 'osrs', type: 'skill', skill: 'Magic', level: 99 }, { game: 'rs3', type: 'skill', skill: 'Mining', level: 50 }] }), 'Mining');
  // De laatst getrainde skill is gemaxt: dan geen kop die niet bij het beeld past
  assert.equal(focusSkill({ game: 'rs3', views, hist: [{ ...hist[0], skills: [{ skill: 'Magic', xp: 10, from: 99, to: 99 }] }] }), 'Mining');
  assert.equal(focusSkill({ game: 'rs3' }), null);
});
test('wrapped volgt de skill met de meeste XP', () => {
  const a = artFor('rs3', { top: [{ skill: 'Fishing', xp: 5 }] });
  assert.equal(a.bg, '/api/art/rs3-skill-fishing'); assert.equal(a.fig, null); assert.equal(a.shade, '6,22,38');
});
