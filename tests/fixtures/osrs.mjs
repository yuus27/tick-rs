// Kleine OSRS-datasets voor de rooktest, zelf geschreven (geen wiki-tekst)
import { OSRS_BOSSES } from '../../server/shared/osrsbosses.js';
const quest = (n, x = {}) => ({ n, len: 'Short', qp: 1, xp: { Attack: 1000 }, lv: {}, q: [], ...x });
const quests = [quest("Cook's Assistant"), quest('Priest in Peril'), quest('Dragon Slayer I', { lv: {}, rqp: 32 }), quest('Dragon Slayer II', { len: 'Very Long', qp: 5, lv: { Magic: 75, Smithing: 70 }, q: [{ n: 'Dragon Slayer I' }] })];
const slot = { weapon: [['Twisted bow'], ['Rune crossbow']], body: [["Black d'hide body"]], ring: [['Berserker ring']] };
export const OSRS_DATA = {
  quests: { quests, gone: [] }, recipes: { recipes: [{ o: 'Yew longbow', oq: 1, sk: [['Fletching', 70, 75]], m: [['Yew logs', 1]] }] }, updates: { updates: [] },
  bosses: { bosses: Object.fromEntries(OSRS_BOSSES.map((b) => [b.key, { drops: [{ n: 'Coins', p: 1, q: 5000, lo: 1000, hi: 9000 }, { n: 'Abyssal whip', p: 1 / 500, q: 1, lo: 1, hi: 1 }], unknown: 0 }])) },
  prep: { bosses: Object.fromEntries(OSRS_BOSSES.map((b) => [b.key, { mon: { at: ['melee', 'ranged'], hit: 30, sp: [] }, setups: { Melee: slot, Ranged: slot, Magic: slot }, log: [[`Pet van ${b.key}`, null, 1, 1], ['Abyssal whip', null, 4151, 0]] }])), reqs: { 'Twisted bow': { Ranged: 85 }, 'Rune crossbow': { Ranged: 61 } } },
  combat: { tasks: OSRS_BOSSES.flatMap((b, i) => [{ id: i * 2, n: `Begin ${i}`, b: b.n, t: `Kill it ${i + 2} times.`, d: 'Easy', k: 'Kill Count' }, { id: i * 2 + 1, n: `Snel ${i}`, b: b.n, t: 'Be quick.', d: 'Master', k: 'Speed' }]) },
  clues: { clues: [{ d: 'medium', ty: 'anagram', ti: 'TEST', c: 'TEST ANAGRAM', lo: 'Bij de testplek', x: 3200, y: 3200, m: -1, p: 0, an: '7', qs: 'Hoeveel?' }, { d: 'easy', ty: 'map', ti: 'Testkaart', c: 'Testkaart', lo: 'Bij de testkaart', x: 3210, y: 3210, m: -1, p: 0, im: 'Test.png' }, { d: 'beginner', ty: 'hot', ti: 'A', c: 'Strange device', lo: 'Plek A', x: 3120, y: 3282, m: -1, p: 0 }, { d: 'beginner', ty: 'hot', ti: 'B', c: 'Strange device', lo: 'Plek B', x: 3332, y: 3313, m: -1, p: 0 }] },
};
