import test from 'node:test';
import assert from 'node:assert/strict';
import { setCurGame } from '../web/src/lib/games.js';
import { OSRS_BOSSES, OSRS_TIPS, osrsLog } from '../server/shared/osrsbosses.js';
import { compactOldClue, hotSpots } from '../server/shared/osrsclues.js';
import { logSections } from '../server/osrswiki.js';
import { ladder, bossOf, bossesOf } from '../web/src/lib/bosses.js';
import { kitFor, judgeOld, collFromIds } from '../web/src/lib/oldprep.js';
import { combatPlan, caBoss, killsFor } from '../web/src/lib/combatach.js';
import { heatFits, HEAT } from '../web/src/lib/clues.js';
import { mindOf } from '../web/src/lib/mind/talk.js';
import { xpFor } from '../web/src/lib/xp.js';

const old = (f) => { setCurGame('osrs'); try { return f(); } finally { setCurGame('rs3'); } };
const LV = Object.fromEntries(['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Magic', 'Prayer', 'Slayer', 'Farming', 'Mining'].map((s) => [s, 80]));
const PREP = { bosses: { vorkath: { mon: { at: ['ranged', 'magic', 'dragonfire'], hit: 32, sp: [] }, setups: { Ranged: { weapon: [['Twisted bow'], ['Rune crossbow']], body: [['Masori body'], ["Black d'hide body"]] } }, log: [['Vorki', null, 21992, 1], ['Dragonbone necklace', null, 22111, 0]] } }, reqs: { 'Twisted bow': { Ranged: 85 }, 'Rune crossbow': { Ranged: 61 }, 'Masori body': { Ranged: 80, Defence: 30 }, "Black d'hide body": { Ranged: 70 } } };

test('osrs: elke boss heeft een eigen sleutel, beeld en tip', () => {
  assert.equal(new Set(OSRS_BOSSES.map((b) => b.key)).size, OSRS_BOSSES.length);
  for (const b of OSRS_BOSSES) { assert.ok(b.o && b.img && b.place?.[0] && (b.skill || b.best?.length), b.key); assert.ok(OSRS_TIPS[b.key], `tip ${b.key}`); assert.ok(osrsLog(b)); }
});
test('osrs: de ladder telt kills van de hiscores en kijkt niet naar RS3', () => old(() => {
  assert.equal(bossesOf(), OSRS_BOSSES);
  const l = ladder({ levels: LV, tally: [{ name: 'Barrows Chests', n: 210 }, { name: 'Vorkath', n: 3 }], questDone: () => true });
  assert.equal(l.list.find((x) => x.b.key === 'barrows').kills, 210); assert.equal(l.list.find((x) => x.b.key === 'vorkath').status, 'done');
  assert.equal(bossOf("Kree'Arra")?.key, 'kree');
}));
test('osrs: gear per slot is wat je kunt dragen, betalen of al hebt', () => {
  const slots = PREP.bosses.vorkath.setups.Ranged, price = (n) => ({ 'Rune crossbow': 9000, "Black d'hide body": 7000, 'Masori body': 9e7 })[n] ?? null;
  const k = kitFor({ slots, reqs: PREP.reqs, levels: LV, price, cash: 1e6 });
  assert.equal(k.weapon.it.n, 'Rune crossbow'); assert.equal(k.body.it.n, "Black d'hide body"); assert.equal(k.body.owned, false);
  assert.equal(kitFor({ slots, reqs: PREP.reqs, levels: LV, price, owned: new Set(['Masori body']) }).body.it.n, 'Masori body');
});
test('osrs: het oordeel rekent met hitpoints en vraagt naar je gear', () => old(() => {
  const x = ladder({ levels: LV, tally: [], questDone: () => true }).list.find((y) => y.b.key === 'vorkath'), r = judgeOld(x, { prep: PREP, levels: LV, price: () => null });
  assert.equal(r.a.hit.lp, 80); assert.ok(r.a.checks.some((c) => c.id === 'gear' && c.st === 'ask')); assert.ok(!r.options.some((o) => o.s === 'Necromancy'));
  assert.deepEqual([...collFromIds([22111], OSRS_BOSSES, PREP.bosses)].length, 1);
}));
test('osrs: Combat Achievements tellen punten, tiers en kills', () => {
  const tasks = [{ id: 1, n: 'Vorkath Novice', b: 'Vorkath', t: 'Kill Vorkath 5 times.', d: 'Easy', k: 'Kill Count' }, { id: 2, n: 'Snel', b: 'Vorkath', t: 'Kill Vorkath in 60 seconds.', d: 'Elite', k: 'Speed' }, { id: 3, n: 'Zak', b: 'Zulrah', t: 'Kill Zulrah 25 times.', d: 'Hard', k: 'Kill Count' }];
  assert.equal(killsFor(tasks[0]), 5); assert.equal(caBoss('Theatre of Blood: Hard Mode').key, 'tob'); assert.equal(caBoss('Whisperer').key, 'whisperer');
  const p = combatPlan({ tasks, have: new Set([1]), status: new Map([['zulrah', { group: 'done', kills: 20 }], ['vorkath', { group: 'done', kills: 9 }]]) });
  assert.equal(p.points, 1); assert.equal(p.total, 8); assert.equal(p.near[0].id, 3); assert.equal(p.near[0].left, 5); assert.equal(p.now[0].id, 3);
});
const PAGE = (kind, info) => `[[File:x.png]]\n'''Clue scroll (medium)''' is an [[${kind} clue]] obtained from [[Treasure Trails]].\n\n==Clue info==\n{{Clue info\n${info}\n}}\n\n==Transportation==\n*[[Varrock Teleport]] and run.`;
test('osrs: clue-pagina van de wiki wordt een clue met plek, antwoord en items', () => {
  const a = compactOldClue('Clue scroll (medium) - A HEART', PAGE('anagram', "|text = The anagram reveals who to speak to:<br><br>A HEART\n|notes = Speak to [[Aretha]].\nThe clue has an additional challenge:\n\nQuestion: ''32 - 5x = 22, what is x?''\n\nAnswer: '''2'''\n|map = {{Map|1814,3851|mtype=pin|plane=0|mapID=-1}}"));
  assert.deepEqual([a.ty, a.c, a.lo, a.an, a.x, a.y, a.d], ['anagram', 'A HEART', 'Speak to Aretha.', '2', 1814, 3851, 'medium']); assert.match(a.tv, /Varrock Teleport/);
  const e = compactOldClue('Clue scroll (hard) - Dance', PAGE('emote', '|emote = Dance\n|text = The emote reveals <br><br>Dance.\n|location = Outside [[Sophanem]]\n|equipment1 = Ring of life\n|notes = Dance.\n\nKill a [[Double agent]].\n|map = {{Map|3294,2781}}'));
  assert.equal(e.fi, 'Double agent'); assert.deepEqual(e.eq, ['Ring of life']); assert.equal(e.lo, 'Outside Sophanem');
  assert.equal(compactOldClue('Clue scroll (hard) - X', '#REDIRECT [[Y]]'), null);
  assert.deepEqual(hotSpots('|-\n|Atop [[Ice Mountain]]\n|[[File:a.png]]\n|{{Map|3007,3475|r=4}}').map((x) => [x.lo, x.x]), [['Atop Ice Mountain', 3007]]);
});
test('osrs: het strange device houdt alleen plekken op de goede afstand over', () => {
  const s = [{ x: 100, y: 0 }, { x: 300, y: 0 }], warm = HEAT.findIndex((h) => h[0] === 'Warm');
  assert.deepEqual(heatFits(s, [{ x: 0, y: 0, heat: warm }]), [s[0]]); assert.equal(heatFits(s, []).length, 2);
});
test('osrs: de collection log wordt per hoofdstuk gelezen', () => {
  assert.deepEqual(logSections('<h3>Nex</h3><td><a title="Nexling">x</a></td><td><a title="Nihil&#39;s horn">y</a></td>'), { Nex: ['Nexling', "Nihil's horn"] });
});
test('osrs: het brein antwoordt over OSRS en niet met RS3-dingen', () => old(() => {
  const done = new Set(['Priest in Peril']), quests = [{ n: 'Priest in Peril', len: 'Short', qp: 1, xp: {}, lv: {} }, { n: 'Dragon Slayer II', len: 'Long', qp: 5, xp: { Ranged: 2e4 }, lv: { Ranged: 82 }, q: [] }, { n: 'Lunar Diplomacy', len: 'Long', qp: 2, xp: { Magic: 5000 }, lv: {}, q: [] }], st = (n) => (done.has(n) ? 'done' : quests.some((q) => q.n === n) ? 'none' : null);
  const me = { levels: LV, xp: Object.fromEntries(Object.entries(LV).map(([s, l]) => [s, xpFor(l, s)])), qp: 1, combat: 95, status: st, questsKnown: true, cash: 5e6, owned: new Set(), goals: [], list: ladder({ levels: LV, tally: [{ name: 'Zulrah', n: 4 }], questDone: (q) => (st(q) === 'done' ? true : st(q) ? false : null) }).list, caDone: new Set(), diaries: null };
  const M = mindOf({ quests, prep: PREP.bosses, reqs: PREP.reqs, bosses: {}, recipes: [], clues: [{ ty: 'anagram', c: 'A HEART', lo: 'Speak to Aretha.', an: '2', d: 'medium' }], combat: [{ id: 3, n: 'Zulrah Novice', b: 'Zulrah', t: 'Kill Zulrah 25 times.', d: 'Hard', k: 'Kill Count' }], ach: [], titles: [], dis: [], gear: null }, me, (n) => ({ 'Rune crossbow': 9000 })[n] ?? null);
  const by = (q) => M.ask(q).by; assert.match(M.ask('A HEART').t, /2$/); assert.match(M.ask('hoe kom ik bij ds2').t, /Dragon Slayer II/);
  assert.equal(by('wat neem ik mee naar vorkath'), 'kit'); assert.equal(by('welke combat achievements kan ik nu halen'), 'ca'); assert.equal(by('welke slayer master'), 'slayer'); assert.equal(by('hoe krijg ik lunars'), 'unlock');
  for (const q of ['welke lodestones mis ik', 'beste familiar', 'welke perks voor melee', 'action bar voor melee', 'comp cape']) assert.equal(by(q), 'gone', q);
  for (const b of OSRS_BOSSES) for (const q of [`Kan ik ${b.n} aan?`, `Hoe versla ik ${b.n}?`, `Wat dropt ${b.n}?`, `Waar vind ik ${b.n}?`]) { const r = M.ask(q); assert.ok(r.t && !/undefined|NaN/.test(JSON.stringify([r.t, r.p, r.rows])), q); }
  for (const q of M.start) assert.ok(M.ask(q).t, q);
}));
