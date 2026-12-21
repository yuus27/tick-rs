// Boss-ladder (RS3): wat kun je nu, wat mist er nog, en wat levert een kill gemiddeld op. Puur rekenwerk, zodat het te testen is.
import { RS3_BOSSES } from '../../../server/shared/rs3bosses.js';

export { RS3_BOSSES };
export const bossName = (b) => b.s || b.n;
const norm = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/^the /, '').trim();

// Je sterkste vechtstijl; voor melee telt de hoogste van Attack en Strength
export function bestStyle(levels) {
  const l = (s) => levels?.[s] ?? 1;
  return [['Necromancy', l('Necromancy')], ['Magic', l('Magic')], ['Ranged', l('Ranged')], ['Melee', Math.max(l('Attack'), l('Strength'))]].sort((a, b) => b[1] - a[1])[0];
}

// Kills uit je Adventurer's Log ("Kree'arra", "Twin Furies", "Giant moles") bij de juiste boss
export function killsOf(b, tally) {
  const names = [b.n, b.s, b.page].filter(Boolean).map(norm);
  return (tally || []).reduce((a, k) => { const t = norm(k.name); return names.some((n) => t === n || t === `${n}s`) ? a + k.n : a; }, 0);
}

// Gemiddelde GP per kill: Σ kans × hoeveelheid × prijs. null = niet eerlijk uit te rekenen (enrage, onbekende kansen).
export function bossValue(b, data, price) {
  if (!data?.drops?.length) return { ev: null, rows: [] };
  const rows = data.drops.map((d) => { const pr = price(d.n); return { ...d, price: pr, gp: pr == null ? null : d.p * d.q * pr }; });
  const known = rows.filter((r) => r.gp != null);
  return { ev: b.ev === false || !known.length || data.unknown > 5 ? null : known.reduce((a, r) => a + r.gp, 0), rows };
}

// status: done (verslagen), open (alles wat tick. kan controleren is in orde), locked (level of quest mist)
export function ladder({ levels, questDone = () => null, tally, manual = [], bosses = RS3_BOSSES }) {
  const [style, lvl] = bestStyle(levels);
  const list = bosses.map((b) => {
    const skills = Object.entries(b.req || {}).map(([s, l]) => ({ s, l, have: levels?.[s] ?? 1, ok: (levels?.[s] ?? 1) >= l }));
    const quests = (b.quests || []).map((q) => ({ q, ok: questDone(q) }));
    const kills = killsOf(b, tally);
    const miss = [...skills.filter((x) => !x.ok).map((x) => `${x.s} ${x.l}`), ...quests.filter((x) => x.ok === false).map((x) => x.q)];
    const immune = (b.imm || []).includes(style) || (!!b.only && b.only !== style);
    return { b, skills, quests, kills, miss, immune, status: kills || manual.includes(b.key) ? 'done' : miss.length ? 'locked' : 'open' };
  });
  // Je volgende: de eerste op de ladder die je nog niet hebt verslagen. Is er in de buurt een boss die juist zwak is voor
  // jouw stijl (Hermod voor Necromancy vanaf 60), dan die.
  const open = list.filter((x) => x.status === 'open' && !x.immune);
  const next = (lvl >= 60 && open.slice(0, 5).find((x) => x.b.only === style)) || open[0] || null;
  return { list, next, style, styleLevel: lvl, done: list.filter((x) => x.status === 'done').length };
}
