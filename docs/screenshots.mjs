// Maakt de screenshots voor de README (draait in GitHub Actions, zie .github/workflows/screenshots.yml).
// Gebruikt een echt account voor levendige data, maar vervangt de naam overal door "Speler".
import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const BASE = process.env.TICK_URL || 'http://127.0.0.1:5177';
const RSN = process.env.TICK_RSN;
// De naam staat bewust niet in de repo. Zonder TICK_RSN (repo-secret) blijven de huidige screenshots gewoon staan.
if (!RSN) { console.log('Geen TICK_RSN ingesteld, screenshots overgeslagen.'); process.exit(0); }
const OUT = 'docs/screenshots';
const NAME_RE = new RegExp(RSN.replace(/[_ ]/g, '[ _]'), 'gi');

const SHOTS = [
  { game: 'rs3', path: '#/', file: 'overzicht', h: 900, slow: true },
  { game: 'rs3', path: '#/bosses', file: 'boss-ladder', h: 1000, slow: true },
  { game: 'rs3', path: '#/bosses/hermod', file: 'boss', h: 1000, slow: true },
  { game: 'rs3', path: '#/questroute', file: 'quest-route', h: 1000, slow: true },
  { game: 'rs3', path: '#/patch', file: 'patch-impact', h: 1050, slow: true },
  { game: 'rs3', path: '#/titles', file: 'titles', h: 1000, slow: true },
  { game: 'rs3', path: '#/sessions', file: 'sessions', h: 1000, slow: true },
  { game: 'rs3', path: '#/wrapped', file: 'wrapped', h: 900, slow: true, click: '.wst-segs button:nth-child(2)' },
  { game: 'rs3', path: '#/wrapped', file: 'wrapped-poster', h: 900, slow: true, click: '.wst-segs button:last-child' },
  { game: 'rs3', path: '#/skills', file: 'skills', h: 900 },
  { game: 'rs3', path: '#/wealth', file: 'wealth', h: 900, slow: true },
  { game: 'rs3', path: '#/money', file: 'money-making', h: 1000, slow: true },
  { game: 'rs3', path: '#/skills/Necromancy', file: 'skill-guide', h: 1000, slow: true },
  { game: 'rs3', path: '#/pvm', file: 'pvm', h: 1000, slow: true },
  { game: 'rs3', path: '#/goals', file: 'goals', h: 1000, slow: true },
  { game: 'rs3', path: '#/gear', file: 'gear', h: 1000, slow: true },
  { game: 'rs3', path: '#/radar', file: 'unlocks', h: 1000, slow: true },
  { game: 'rs3', path: '#/', file: 'telefoon', h: 844, w: 390, slow: true },
  { game: 'osrs', path: '#/', file: 'overzicht-osrs', h: 900, slow: true },
  { game: 'rs3', path: '#/play', file: 'play-now', h: 1000, slow: true },
  { game: 'osrs', path: '#/ge', file: 'ge-terminal', h: 1000 },
  { game: 'osrs', path: '#/quests', file: 'quests', h: 1000 },
  { game: 'rs3', path: '#/map?lens=quests', file: 'map', h: 1000, slow: true },
];

const put = (key, value) => fetch(`${BASE}/api/store/${key}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });

async function settle(page, { deep, slow }) {
  await page.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
  const until = Date.now() + (deep || slow ? 120000 : 45000);
  while (Date.now() < until) {
    const busy = await page.evaluate(() => {
      const skel = [...document.querySelectorAll('.skel')].some((e) => e.getBoundingClientRect().top < innerHeight);
      const loading = /ophalen|doorrekenen|laden…|bezig/i.test(document.querySelector('.page')?.innerText?.slice(0, 600) || '');
      return skel || loading;
    });
    if (!busy) break;
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(2500); // animaties (count-ups, grafieken) laten uitlopen
}

// Voorbeeld-doelen, zodat het dashboard en Nu spelen niet leeg ogen
await put('goals', [
  { id: 'demo1', type: 'skill', game: 'osrs', skill: 'Woodcutting', level: 60, startXp: 0, createdAt: Date.now() },
  { id: 'demo2', type: 'quest', game: 'osrs', title: 'Monkey Madness I', skills: [], createdAt: Date.now() },
  { id: 'demo3', type: 'skill', game: 'rs3', skill: 'Necromancy', level: 75, startXp: 1050000, createdAt: Date.now() },
  { id: 'demo4', type: 'skill', game: 'rs3', skill: 'Prayer', level: 80, startXp: 700000, createdAt: Date.now() },
  { id: 'demo5', type: 'gp', game: 'rs3', amount: 500000000, createdAt: Date.now() },
  { id: 'demo6', type: 'plan', game: 'rs3', title: 'Versla Hermod', steps: [{ id: 'a', skill: 'Necromancy', level: 70, text: 'Necromancy 70' }, { id: 'b', text: 'Tier 70 power armour', done: true }, { id: 'c', text: 'Prayer potions en eten voor de trip' }, { id: 'd', text: 'Versla Hermod, één keer' }], createdAt: Date.now() },
]);

// Voorbeeld-sessies, zodat de sessiegeschiedenis iets laat zien
const H = 3600e3, now = Date.now();
const sess = (d, mins, skills, quests, flips, gp) => ({ id: 'demo' + d, game: 'osrs', rsn: RSN, start: now - d * 24 * H - mins * 60e3, end: now - d * 24 * H, skills, xp: skills.reduce((a, x) => a + x.xp, 0), levels: skills.reduce((a, x) => a + x.to - x.from, 0), quests, flips, gp });
// Voorbeeldlogboek voor Sessions en Wrapped: hetzelfde als in de tests, met de laatste sessie van vandaag
const book = JSON.parse(await fs.readFile('tests/fixtures/logbook.json', 'utf8')), move = Math.floor((now - book.history[0].end) / (24 * H)) * 24 * H;
await put('advlog', { [`rs3:${RSN.toLowerCase()}`]: book.log.map((e) => ({ ...e, date: new Date(Date.parse(e.date) + move).toISOString() })) });
await put('sessions', { active: null, history: [
  ...book.history.map((x) => ({ ...x, start: x.start + move, end: x.end + move })),
  sess(0, 95, [{ skill: 'Woodcutting', xp: 48210, from: 61, to: 63 }, { skill: 'Firemaking', xp: 12400, from: 58, to: 58 }], [], 3, 412000),
  sess(1, 140, [{ skill: 'Attack', xp: 61200, from: 70, to: 71 }, { skill: 'Strength', xp: 58800, from: 72, to: 73 }, { skill: 'Hitpoints', xp: 39900, from: 74, to: 74 }, { skill: 'Slayer', xp: 21300, from: 66, to: 67 }], ['The Grand Tree'], 0, 0),
  sess(2, 60, [{ skill: 'Agility', xp: 22100, from: 52, to: 53 }], ['Monkey Madness I'], 5, 1180000),
  sess(4, 75, [{ skill: 'Fishing', xp: 31500, from: 68, to: 69 }, { skill: 'Cooking', xp: 18900, from: 72, to: 72 }], [], 2, 260000),
] });

// Voorbeeld-bezittingen en een maand aan standen, voor Wealth en Patch impact
const day = (d) => new Date(now - d * 24 * H).toLocaleDateString('sv-SE');
await put('wealth', { [`rs3:${RSN.toLowerCase()}`]: {
  cash: 77000000, cashAt: now - 2 * H,
  holdings: [{ id: 6733, name: "Archers' ring", qty: 1 }, { id: 6568, name: 'Obsidian cape', qty: 1 }, { id: 33502, name: 'Amulet of fury (t)', qty: 1 }],
  hist: Array.from({ length: 30 }, (_, i) => ({ d: day(30 - i), t: now - (30 - i) * 24 * H, total: Math.round(52e6 + i * 1.1e6 + Math.sin(i * 1.3) * 1.6e6) })),
} });

// Voorbeelduitrusting voor de gear-advisor: midgame ranged tegen Generaal Graardor
try {
  const eq = await (await fetch(`${BASE}/api/osrs/dps/equipment`, { headers: { 'X-Tick': '1' } })).json();
  const id = (n) => eq.find((x) => x.n === n)?.id;
  const ranged = { weapon: id('Magic shortbow'), ammo: id('Rune arrow'), head: id('Archer helm'), body: id("Black d'hide body"), legs: id("Black d'hide chaps"), neck: id('Amulet of glory'), cape: id("Ava's accumulator"), hands: id('Barrows gloves'), feet: id('Snakeskin boots'), ring: id('Archers ring') };
  for (const k of Object.keys(ranged)) if (ranged[k] == null) delete ranged[k];
  await put('gear', { osrs: { style: 'ranged', target: { n: 'General Graardor', v: '' }, boosts: { pot: true, pray: true }, setups: { ranged } } });
} catch { /* gear-advisor toont dan de lege staat */ }

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
await fs.mkdir(OUT, { recursive: true });
let lastGame = null;
for (const s of SHOTS) {
  if (s.game !== lastGame) {
    await put('settings', { ui: 'v3', seenVersion: '99.0.0', onboarded: true, game: s.game, osrsName: RSN, rs3Name: RSN, notify: false, acct: { osrs: { members: true, iron: false }, rs3: { members: true, iron: false } } });
    lastGame = s.game;
  }
  const page = await browser.newPage({ viewport: { width: s.w || 1440, height: s.h }, deviceScaleFactor: s.w ? 3 : 2, ...(s.w ? { isMobile: true, hasTouch: true } : {}) });
  await page.addInitScript((src) => {
    const re = new RegExp(src, 'gi');
    const mask = () => {
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) if (re.test(n.nodeValue)) { re.lastIndex = 0; n.nodeValue = n.nodeValue.replace(re, 'Speler'); }
      document.querySelectorAll('.avatar').forEach((a) => { if (a.textContent !== 'S') a.textContent = 'S'; });
      document.querySelectorAll('input').forEach((i) => { if (re.test(i.value)) { re.lastIndex = 0; i.value = 'Speler'; } });
    };
    addEventListener('DOMContentLoaded', () => { mask(); new MutationObserver(mask).observe(document.body, { subtree: true, childList: true, characterData: true }); });
  }, NAME_RE.source);
  await page.goto(BASE + '/' + s.path);
  await settle(page, s);
  if (s.click) { await page.locator(s.click).click(); await page.waitForTimeout(4000); }
  await page.screenshot({ path: `${OUT}/${s.file}.jpg`, type: 'jpeg', quality: 86 });
  console.log('✓', s.file);
  await page.close();
}
await browser.close();
