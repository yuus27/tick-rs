// Boss-ladder (RS3): wat kun je nu, wat mist er nog, en wat levert een kill gemiddeld op. Puur rekenwerk, zodat het te testen is.
import { curGame } from './games.js';
import { RS3_BOSSES, BOSS_TIERS } from '../../../server/shared/rs3bosses.js';
import { OSRS_BOSSES } from '../../../server/shared/osrsbosses.js';
import { dropFrom } from './advlog.js';

export { RS3_BOSSES, BOSS_TIERS };
export const bossesOf = (game = curGame()) => (game === 'osrs' ? OSRS_BOSSES : RS3_BOSSES);
export const bossPic = (key) => `/api/art/${curGame()}-boss-${key}`;
export const bossName = (b) => b.s || b.n;
// Hoort hij op je route? Groepsbosses, skilling bosses en uitstapjes stelt tick. niet zelf voor als volgende.
export const onRoute = (b) => !b.side && !b.team && !b.skill;
const norm = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/^the /, '').trim();

// Je sterkste vechtstijl; voor melee telt de hoogste van Attack en Strength
export function bestStyle(levels) {
  const l = (s) => levels?.[s] ?? 1;
  return [['Necromancy', l('Necromancy')], ['Magic', l('Magic')], ['Ranged', l('Ranged')], ['Melee', Math.max(l('Attack'), l('Strength'))]].sort((a, b) => b[1] - a[1])[0];
}

// Kills uit je Adventurer's Log ("Kree'arra", "Twin Furies", "Giant moles") bij de juiste boss
export function killsOf(b, tally) {
  const names = [b.n, b.s, b.o ? b.hs : b.page, ...(b.al || [])].filter(Boolean).map(norm);
  return (tally || []).reduce((a, k) => { const t = norm(k.name); return names.some((n) => t === n || t === `${n}s`) ? a + k.n : a; }, 0);
}

export const bossOf = (name) => bossesOf().find((b) => killsOf(b, [{ name, n: 1 }]) > 0) || null;
// Niet elke boss schrijft kills in je log (Ivar, de Barrows). Een drop is dan het bewijs dat je hem hebt verslagen.
export function provenBy(list) {
  const out = new Set();
  for (const e of list || []) { const n = dropFrom(e), b = n && bossOf(n); if (b) out.add(b.key); }
  return out;
}

// Gemiddelde GP per kill: Σ kans × hoeveelheid × prijs. null = niet eerlijk uit te rekenen (enrage, onbekende kansen).
export function bossValue(b, data, price) {
  if (!data?.drops?.length) return { ev: null, rows: [] };
  const rows = data.drops.map((d) => { const pr = price(d.n); return { ...d, price: pr, gp: pr == null ? null : d.p * d.q * pr }; });
  const known = rows.filter((r) => r.gp != null);
  return { ev: b.ev === false || !known.length || data.unknown > 5 ? null : known.reduce((a, r) => a + r.gp, 0), rows };
}

export const skillText = (x) => (x.or?.length ? `${[x.s, ...x.or].join(' of ')} ${x.l}` : `${x.s} ${x.l}`);

// status: done (verslagen), open (alles wat tick. kan controleren is in orde), locked (level of quest mist)
export function ladder({ levels, questDone = () => null, tally, manual = [], proof = new Set(), facts = null, bosses = bossesOf() }) {
  const [style, lvl] = bestStyle(levels);
  const list = bosses.map((b) => {
    const skills = Object.entries(b.req || {}).map(([s, l]) => ({ s, l, have: levels?.[s] ?? 1, ok: (levels?.[s] ?? 1) >= l }));
    // Eén van deze levels is genoeg (Strength of Agility 60 voor de boulder bij de God Wars Dungeon): tick. noemt de skill die het verst is
    if (b.any) { const l = Object.entries(b.any).map(([s, n]) => ({ s, l: n, have: levels?.[s] ?? 1, ok: (levels?.[s] ?? 1) >= n })).sort((p, q) => (q.have - q.l) - (p.have - p.l)); skills.push({ ...l[0], or: l.slice(1).map((r) => r.s) }); }
    // Een quest waar je een deel van gedaan moet hebben: klaar is goed, begonnen kan tick. niet verder zien
    const quests = [...(b.quests || []).map((q) => ({ q, ok: questDone(q) })), ...(b.part || []).map((q) => ({ q, part: true, ok: questDone(q, true) }))];
    // Je log kent alleen je laatste kills; je achievements weten hoeveel het er minstens zijn
    const logged = killsOf(b, tally), min = facts?.min[b.key] || 0, kills = Math.max(logged, min), least = min > logged, feat = !!facts?.proof.has(b.key);
    const miss = [...skills.filter((x) => !x.ok).map(skillText), ...quests.filter((x) => x.ok === false).map((x) => x.q)];
    const immune = (b.imm || []).includes(style) || (!!b.only && b.only !== style);
    return { b, skills, quests, kills, logged, least, feat, miss, immune, proof: proof.has(b.key), status: kills || feat || proof.has(b.key) || manual.includes(b.key) ? 'done' : miss.length ? 'locked' : 'open' };
  });
  // Je volgende: de eerste op de ladder die je nog niet hebt verslagen. Is er in de buurt een boss die juist zwak is voor
  // jouw stijl (Hermod voor Necromancy vanaf 60), dan die. Groepsbosses, skilling bosses en uitstapjes slaat hij over.
  const open = list.filter((x) => x.status === 'open' && !x.immune && onRoute(x.b));
  const next = (lvl >= 60 && open.find((x) => x.b.only === style && (x.b.t ?? 0) <= (open[0].b.t ?? 0) + 1)) || open[0] || null;
  return { list, next, style, styleLevel: lvl, done: list.filter((x) => x.status === 'done').length, total: facts?.total || 0 };
}

// "12 kills" of, als alleen je achievements het weten, "100+ kills"
export const killText = (x) => (x.kills ? `${x.kills.toLocaleString('nl-NL')}${x.least ? '+' : ''} ${x.kills === 1 && !x.least ? 'kill' : 'kills'}` : 'Verslagen');
