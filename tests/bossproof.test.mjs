import test from 'node:test';
import assert from 'node:assert/strict';
import { readFeat, readLog, bossFacts, collFacts, titleFacts } from '../web/src/lib/bossproof.js';
import { ladder, killText, RS3_BOSSES } from '../web/src/lib/bosses.js';
import { mergeQuests, compactQuests } from '../server/rs3wiki.js';
import { planRoute } from '../web/src/lib/questroute.js';

const A = (id, n, d, c2 = '') => ({ id, n, d, c1: 'Combat', c2 });
test('kill counts en bewijs uit de tekst van een achievement', () => {
  assert.deepEqual(readFeat(A(1, 'x', 'Defeat Solak, Guardian of the Grove. (X/25)')), { keys: ['solak'], min: 25 });
  assert.deepEqual(readFeat(A(1, 'x', 'Defeat the Giant Mole in hard mode. (X/10)')), { keys: ['mole'], min: 10 });
  assert.deepEqual(readFeat(A(1, 'x', 'Defeat Nex, the Angel of Death. (X/5)')), { keys: ['aod'], min: 5 });
  assert.deepEqual(readFeat(A(1, 'x', 'Defeat Nex. (X/5)')), { keys: ['nex'], min: 5 });
  assert.deepEqual(readFeat(A(1, 'x', 'Defeat the empowered Barrows Brothers. (X/5)')), { keys: ['rots'], min: 5 });
  // enrage is geen aantal kills, wel een bewijs
  assert.deepEqual(readFeat(A(1, 'x', 'Defeat the Arch-Glacor at 500% enrage. (X/500)')), { keys: ['glacor'] });
  assert.equal(readFeat(A(1, 'x', 'Defeat any of the Dagannoth Kings. (X/5)')), null);
  assert.equal(readFeat(A(1, 'x', 'Defeat any of the Dagannoth Kings. (X/10)')).keys.length, 3);
  assert.equal(readFeat(A(1, 'x', 'Defeat every miniboss inside the Zamorakian Undercity.')), null);
  assert.equal(readFeat(A(1, 'x', 'Defeat two Kalphite Guardians whilst fighting Kalphite Queen.')), null);
});
test('ladder: achievements tellen, en je log wint als die meer weet', () => {
  const list = [A(1, 'a', 'Defeat TzKal-Zuk. (X/5)'), A(2, 'b', 'Defeat TzKal-Zuk. (X/10)'), A(3, 'Reaper Crew', 'Defeat listed bosses at least once. (X/58)'), A(4, 'w', 'Kill a total number of bosses. (X/5,000)')];
  const f = bossFacts(list, [1, 3, 4]);
  assert.equal(f.min.zuk, 5); assert.equal(f.total, 5000); assert.ok(f.proof.has('vorago') && !f.proof.has('mimic') && !f.proof.has('osseous'));
  const x = ladder({ levels: {}, tally: [], facts: f }).list.find((r) => r.b.key === 'zuk');
  assert.deepEqual([x.status, x.kills, x.least, killText(x)], ['done', 5, true, '5+ kills']);
  const y = ladder({ levels: {}, tally: [{ name: 'TzKal-Zuk', n: 9 }], facts: f }).list.find((r) => r.b.key === 'zuk');
  assert.deepEqual([y.kills, y.least], [9, false]);
  assert.equal(ladder({ levels: {}, tally: [], facts: bossFacts(list, []) }).done, 0);
  assert.ok(RS3_BOSSES.length > 60);
});
test('collection: pets en volle logs', () => {
  const list = [A(1, 'Barry', 'Unlock the Barry pet from Araxxi.', 'Boss Pets'), A(2, 'Deboned', 'Obtain a collection of unique drops from Ivar, King of Bones.', 'Boss Logs'), A(3, 'Fallen', 'Obtain a collection of unique drops from Nex, Angel of Death.', 'Boss Logs')];
  assert.equal(readLog(list[2]), null);
  const prep = { araxxor: { log: [['Barry (pet)'], ['Fang']] }, ivar: { log: [['Bone'], ['Ivarsson', 'Pet']] }, aod: { log: [['Praesul codex']] } };
  assert.deepEqual([...collFacts(list, [1, 2, 3], prep)].sort(), ['araxxor:Barry (pet)', 'ivar:Bone']);
});
test('titles: alleen wat er letterlijk staat', () => {
  const t = [{ n: 'the Reaper', how: 'Soul Reaper (Reaper Crew)' }, { n: 'the Reaper', how: 'Soul Reaper (The Insane Reaper)' }, { n: 'of the Cadarn', how: 'Prifddinas' }, { n: 'The Boneless', how: 'Boss collection log' }];
  const list = [A(1, 'Reaper Crew', 'Defeat listed bosses at least once.'), A(2, 'Prifddinas', 'Visit Prifddinas.'), A(3, 'Deboned', 'Obtain a collection of unique drops from Ivar, King of Bones.')];
  assert.deepEqual([...titleFacts(t, list, [1, 2, 3])], ['the Reaper|Soul Reaper (Reaper Crew)', 'The Boneless|Boss collection log']);
});
test('quests uit twee bronnen, zonder quests die uit de game zijn', () => {
  const m = mergeQuests({ 'Lost City': 2, Watchtower: 1, Finale: 0 }, { 1: { title: 'Archaeology 101', status: 'COMPLETED' }, 2: { title: 'Watchtower', status: 'COMPLETED' }, 3: { title: 'Lost City', status: 'NOT_STARTED' }, 4: { title: 'Finale', status: 'COMPLETED' } });
  assert.deepEqual(m, { 'Lost City': 'done', Watchtower: 'done', 'Once Upon a Time in Gielinor: Finale': 'done', 'Archaeology 101': 'done' });
  const q = compactQuests([{ page_name: "Doric's Quest" }, { page_name: 'Lost City' }], [], {}, new Set(), {}, new Set(["Doric's Quest"]));
  assert.deepEqual(q.map((x) => x.n), ['Lost City']);
});
test('een quest tilt een skill niet boven zijn echte max', () => {
  const r = planRoute([{ n: 'X', len: 'Short', qp: 1, xp: { Mining: 1300 }, lv: {} }], { skills: [{ name: 'Mining', level: 110, xp: 115e6 }], qp: 0, statusOf: () => 'none' });
  assert.equal(r.route[0].jumps[0].to, 110);
});
