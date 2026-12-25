// Vaste testaccounts (verzonnen). Elke release moet voor al deze soorten spelers kloppen, niet alleen voor de maker.
import fs from 'node:fs';
import { GAMES, skillMax } from '../../web/src/lib/games.js';
import { xpFor } from '../../web/src/lib/xp.js';

export const DATA = JSON.parse(fs.readFileSync(new URL('./rs3data.json', import.meta.url), 'utf8'));
const MELEE = { Attack: 78, Strength: 80, Defence: 75, Constitution: 82, Prayer: 70 };

// Speelt quests af in de volgorde waarin ze kunnen, tot er n gedaan zijn (Infinity = alles)
function play(levels, n) {
  const st = Object.fromEntries(DATA.quests.map((q) => [q.n, 'none']));
  let qp = 0, count = 0, again = true;
  const ok = (q) => Object.entries(q.lv || {}).every(([s, l]) => (levels[s] ?? 1) >= l) && (q.q || []).every((r) => st[r.n] === 'done' || !(r.n in st)) && (!q.rqp || qp >= q.rqp);
  while (again && count < n) { again = false; for (const q of DATA.quests) if (count < n && st[q.n] !== 'done' && !q.se && ok(q)) { st[q.n] = 'done'; qp += q.qp || 0; count++; again = true; } }
  if (n === Infinity) for (const q of DATA.quests) if (st[q.n] !== 'done') { st[q.n] = 'done'; qp += q.qp || 0; }
  return { st, qp };
}
export function account({ base = 1, own = {}, quests = 0, ach = [], iron = false, source = "WikiSync en Adventurer's Log", activities = [] }) {
  const skills = GAMES.rs3.skills.map((name) => {
    const level = Math.min(skillMax('rs3', name), own[name] ?? (name === 'Constitution' ? Math.max(10, base) : base));
    return { name, level, xp: xpFor(level, name), rank: 1000 };
  });
  const { st, qp } = play(Object.fromEntries(skills.map((s) => [s.name, s.level])), quests);
  return {
    game: 'rs3', name: 'Speler', skills, ironman: iron,
    total: { level: skills.reduce((a, s) => a + s.level, 0), xp: skills.reduce((a, s) => a + s.xp, 0), rank: 1000 },
    quests: source ? st : null, questSource: source, questPoints: source ? qp : null, activities, achIds: ach.length ? ach : undefined,
    sources: { hiscores: 'ok', wikisync: ach.length ? 'ok' : 'geen WikiSync-data', adventurerslog: source ? 'ok' : 'niet gevonden' }, fetchedAt: 1798138000000,
  };
}
const kc = (n) => DATA.ach.filter((a) => a.c1 === 'Combat' && new RegExp(`\\(X/${n}\\)$`).test(a.d)).map((a) => a.id);
export const ACCOUNTS = {
  nieuw: () => account({}),
  beginner: () => account({ base: 12, quests: 12 }),
  gemiddeld: () => account({ base: 48, own: { Necromancy: 76, Prayer: 73, Defence: 70, Agility: 25, Magic: 36 }, quests: 70, ach: kc(5).slice(0, 4), activities: [{ date: '24-Dec-2026 18:00', text: 'I defeated Hermod, the Spirit of War.', details: 'I killed Hermod, the Spirit of War.' }] }),
  melee: () => account({ base: 40, own: { ...MELEE, Magic: 1, Ranged: 1, Necromancy: 1 }, quests: 40 }),
  ironman: () => account({ base: 70, own: { Necromancy: 95 }, quests: 160, iron: true, ach: [...kc(5).slice(0, 12), ...kc(10).slice(0, 6)] }),
  maxed: () => account({ base: 120, quests: Infinity, ach: DATA.ach.map((a) => a.id) }),
  prive: () => account({ base: 65, source: null }), // privéprofiel: alleen de hiscores
};
