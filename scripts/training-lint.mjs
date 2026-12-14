// Inhoudelijke controles op het trainingsadvies. Dit zijn waarschuwingen, geen fouten: ze laten de build niet
// falen, maar komen wel in de build-uitvoer en in het wekelijkse meta-scout-overzicht.
//   - gaten: levels zonder "best"-methode
//   - overlap: twee "best"-methodes voor dezelfde levels
//   - trager: een "best" die langzamer is dan een alternatief/AFK/goedkope methode in dezelfde range
//   - verlopen: tijdelijke content waarvan de einddatum voorbij is
// Ranges zijn [from, to): level `to` hoort al bij de volgende methode (zie inRange in web/src/lib/training.js).
import { skillMax } from '../web/src/lib/games.js';

const overlaps = (a, b) => a.from < b.to && b.from < a.to;
const lo = (m) => m.xph?.[0];
const hi = (m) => m.xph?.[m.xph.length - 1];

export function lintSkill(s, { game = 'rs3', today = new Date().toISOString().slice(0, 10) } = {}) {
  const out = [];
  const warn = (type, msg) => out.push({ skill: s.skill, type, msg });
  const methods = Array.isArray(s.methods) ? s.methods : [];
  const best = methods.filter((m) => m.kind === 'best').sort((a, b) => a.from - b.from || a.to - b.to);
  const cap = skillMax(game, s.skill);

  // Gaten in de "best"-dekking, van level 1 tot de max van de skill
  let reach = 1;
  for (const m of best) {
    if (m.from > reach) warn('gat', `geen "best"-methode voor level ${m.from - 1 === reach ? reach : `${reach}–${m.from - 1}`}`);
    reach = Math.max(reach, m.to);
  }
  if (reach < cap) warn('gat', `geen "best"-methode vanaf level ${reach} (max ${cap})`);

  // Twee "best"-methodes voor dezelfde levels (alleen als ze allebei voor dezelfde accounts gelden)
  for (let i = 0; i < best.length; i++) {
    for (let j = i + 1; j < best.length; j++) {
      const a = best[i];
      const b = best[j];
      if (!overlaps(a, b)) continue;
      if ((a.iron === false) !== (b.iron === false)) continue; // een main-only best naast een algemene is bewust
      warn('overlap', `"${a.id}" (${a.from}–${a.to}) en "${b.id}" (${b.from}–${b.to}) zijn allebei "best"`);
    }
  }

  // Een "best" die trager is dan een gewone andere optie in dezelfde range
  for (const b of best) {
    if (hi(b) == null) continue;
    for (const m of methods) {
      if (m === b || !['alt', 'afk', 'cheap'].includes(m.kind) || lo(m) == null || !overlaps(b, m)) continue;
      if (lo(m) > hi(b)) warn('trager', `"best" ${b.id} (${hi(b)} XP/u max) is trager dan ${m.kind} ${m.id} (${lo(m)} XP/u min) op ${Math.max(b.from, m.from)}–${Math.min(b.to, m.to)}`);
    }
  }

  // Tijdelijke content
  for (const t of s.temp || []) {
    if (t.until && t.until < today) warn('verlopen', `tijdelijke content "${t.title}" liep tot ${t.until} en kan weg`);
  }
  return out;
}

export function lintOpen(list, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const out = [];
  for (const q of list || []) {
    if (q.status !== 'open') continue;
    const days = Math.floor((Date.parse(today) - Date.parse(q.sinds)) / 864e5);
    if (days > 28) out.push({ skill: q.skill, type: 'open-vraag', msg: `open vraag "${q.id}" staat al ${days} dagen open` });
  }
  return out;
}
