// De wiki-lezer van Ask tick.: de goede pagina, het goede stuk, en eerlijk zijn als er niets past.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { readWiki, query, guesses, rank } from '../web/src/lib/mind/read.js';
import { followUps } from '../web/src/lib/mind/kit.js';
import { world } from './ask-world.mjs';

const P = {
  Bond: '<table class="rsw-infobox"><tr><th>Release</th><td>25 September 2013</td></tr><tr><th>Buy limit</th><td>150</td></tr></table><p>A <b>bond</b> is an item you can trade for membership. Players buy it on the Grand Exchange.</p><h2>Redeeming</h2><p>One bond gives 14 days of membership. It can also be used for other things:</p><ul><li>A bigger bank for your account</li><li>RuneCoins for the store</li></ul><h2>Update history</h2><p>This text about days of membership in 2016 must stay out.</p>',
  'Bond (video)': '<p>A video about a bond.</p>', 'Evil tree': '<p>An evil tree is an event for Woodcutting and Firemaking.</p>', 'Shooting star': '<p>A shooting star is an event for Mining.</p>',
  Food: '<p>Food heals your life points.</p><h2>Best food</h2><table><tr><th>Food</th><th>Heals</th></tr><tr><td>Rocktail</td><td>2300</td></tr><tr><td>Sailfish</td><td>2400</td></tr></table>',
  Plasm: '<p>Plasm may refer to:</p><ul><li>One kind of plasm item</li></ul>', 'Greater plasm': '<p>Greater plasm is made in a ritual with a lot of plasm.</p>',
};
const io = { titles: async (l) => l.filter((x) => P[x]).map((x) => ({ title: x, from: x })), search: async (s) => Object.keys(P).filter((t) => t.toLowerCase().split(' ').some((w) => s.includes(w))).map((title) => ({ title, snippet: '' })), page: async (t) => { const w = new Window(); w.document.body.innerHTML = P[t]; return { title: t, root: w.document.body }; } };
const ask = (q, o) => readWiki(q, io, o);

test('wiki-lezer: Nederlandse vraag, goede pagina en goed stuk', async () => {
  const r = await ask('hoeveel dagen membership geeft een bond'); assert.equal(r.title, 'Bond'); assert.equal(r.sec, 'Redeeming'); assert.match(r.p[0], /14 days/); assert.doesNotMatch(JSON.stringify(r), /must stay out/);
  assert.deepEqual((await ask('wanneer is een bond uitgekomen')).facts, [['Release', '25 September 2013']]);
  const f = await ask('beste food'); assert.equal(f.rows[1].t, 'Sailfish'); assert.match(f.rows[1].s, /Heals: 2400/);
});
test('wiki-lezer: twee dingen vergelijken, een kopje openen en doorvragen', async () => {
  const v = await ask('wat is het verschil tussen een evil tree en een shooting star'); assert.deepEqual(v.two, ['Evil tree', 'Shooting star']); assert.equal(v.rows.length, 2);
  assert.equal((await ask('x', { page: 'Bond', want: 'redeeming' })).sec, 'Redeeming');
  assert.equal((await ask('hoeveel dagen membership geeft dat', { subject: 'Bond' })).title, 'Bond');
});
test('wiki-lezer: een doorverwijspagina is geen antwoord, en onzin geeft niets', async () => { assert.equal((await ask('greater plasm')).title, 'Greater plasm'); assert.equal(await ask('qwerty zxcv'), null); });
test('wiki-lezer: afkortingen en lidwoorden blijven goed staan', () => {
  assert.ok(guesses('hoe werkt double xp').includes('Double XP')); assert.ok(guesses('wat doet de ring of luck').includes('Ring of luck')); assert.deepEqual(query('hoe werkt vis wax').topic, ['vis', 'wax']);
  assert.equal(rank(query('bond'), [{ title: 'Bond (video)', rank: 0 }, { title: 'Bond', rank: 1 }])[0].title, 'Bond');
});
test('doorvragen: de vorige vraag wordt aangevuld', () => {
  assert.equal(followUps('en voor melee', { t0: 'welke abilities voor necromancy' })[0][0], 'welke abilities voor melee');
  assert.equal(followUps('en deze week', { t0: 'welke quests heb ik vandaag gehaald' })[0][0], 'welke quests heb ik deze week gehaald');
  const M = world(), go = (...l) => { let c = null, r; for (const q of l) { r = M.ask(q, c, 1); c = r.ctx || c; } return r; };
  assert.equal(go('welke abilities moet ik gebruiken voor necromancy', 'en voor melee?').t, M.ask('welke abilities moet ik gebruiken voor melee').t);
  assert.equal(go('wat doet death skulls', 'en living death?', 'wanneer druk ik die?').t, 'Living Death');
  assert.equal(go('hoe bouw ik een portal nexus', 'en een fairy ring?').by, 'furniture');
});
test('meenemen, perks en voorwaarden', () => {
  const M = world(), by = (q) => M.ask(q, null, 1).by;
  for (const [q, b] of [['beste food', 'food'], ['beste familiar voor slayer', 'familiar'], ['welke perks voor melee', 'perks'], ['welke perks op mijn pickaxe', 'toolPerks'], ['welke aura moet ik', 'auras'], ['plan mijn avond', 'evening'], ['welke quests kan ik doen in 1 uur', 'questFit'], ['welke bosses droppen iets boven 10m', 'dropsAbove'], ['beste manier om charms te krijgen', 'miss']]) assert.equal(by(q), b, q);
  const e = M.ask('plan mijn avond').rows.map((x) => x.tag); assert.ok(e.every((x) => /^\d\d:\d\d$/.test(x))); assert.equal(e.length, new Set(e).size);
});
test('wiki-lezer: "hoe werkt" vertelt ook hoe je begint, en zinnen over de pagina zelf vallen weg', async () => {
  P.Zoo = '<p>The zoo lets players keep animals.</p><h2>Tutorial</h2><p>Speak to the keeper at the gate to begin, which needs level 10 Hunter. It can be reached by:</p><h2>Basics</h2><p>Animals eat one unit of food every hour.[Verification needed] They grow while you are away.</p><h2>Rewards</h2><p>Players sell animals for tickets and buy clothes with them.</p><h2>Best animals</h2><p>This section is designed to help you choose. Feed them well for more tickets.</p><table><tr><th>Animal</th><th>1-20</th></tr><tr><td>Rabbit</td><td>Ten tickets</td></tr><tr><td>Bear</td><td>Forty tickets</td></tr></table>';
  const r = await ask('hoe werkt zoo'); assert.deepEqual(r.parts.map((x) => x.sec), ['Tutorial', 'Basics', 'Rewards']); assert.doesNotMatch(JSON.stringify(r.parts), /needed\]|reached by/);
  const b = await ask('beste animals zoo'); assert.doesNotMatch(b.p.join(' '), /This section/); assert.match(b.rows.map((x) => `${x.t} ${x.s}`).join(' '), /Rabbit level 1-20: Ten tickets/);
});
test('wiki-lezer: een doorverwijzing telt als jouw woord, en een los woord uit een langere naam is geen antwoord', () => {
  assert.equal(rank(query('hoe krijg ik een skillcape'), [{ title: 'Inverted skillcape shard', rank: 0 }, { title: 'Capes of Accomplishment', from: 'Skillcape', hit: 1 }])[0].title, 'Capes of Accomplishment');
  assert.deepEqual(query('hoe duur is een instance').all, ['cost', 'instance']);
});
test('uitleg over de game komt eerst van de wiki, vragen over je account niet', () => {
  const M = world(), first = (q) => M.open(q, null).first;
  for (const q of ['wie is zaros', 'hoe werkt player owned farm', 'hoe werkt archaeology guild']) { const o = M.open(q, null); assert.ok(o.first || o.a.miss, q); }
  for (const q of ['hoe train ik necromancy', 'wat kost vis wax', 'hoe werkt slayer', 'wat moet ik nu doen', 'kan ik nex aan', 'wat doet death skulls']) assert.ok(!first(q), q);
});
test('vaste rondes en winkels, en eerlijk zijn als je quests niet te zien zijn', () => {
  const M = world(); assert.match(M.ask('hoe doe ik een herb run').t, /herb run/); assert.match(M.ask('waar koop ik runes').t, /Magic shop/); assert.equal(M.ask('hoe kom ik bij de ritual site').by, 'way');
  const B = world({ me: { questsKnown: false } }); assert.equal(B.spot()[0].id, 'blind'); assert.ok(!B.spot().some((x) => /^(quest|gift|neck|lvl)/.test(x.id))); assert.match(B.ask('welke quests kan ik nu doen').p.join(' '), /niet zien/);
});
