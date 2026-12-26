// RS3: je levels van nu. De hiscores werken pas bij als je uitlogt, je Adventurer's Log loopt eerder mee.
// De hoogste stand telt: je XP kan nooit omlaag. `live` = deze skill loopt voor op de hiscores.
import { xpFor } from '../web/src/lib/xp.js';

const LEVEL = /I levell?ed (?:my )?([A-Za-z]+)(?: skill)?,? (?:and )?I am now level (\d+)/i;
export function freshSkills(skills, log = null, events = []) {
  const best = new Map();
  const up = (name, level, xp) => { const c = best.get(name) || { level: 0, xp: 0 }; best.set(name, { level: Math.max(c.level, level || 0), xp: Math.max(c.xp, xp || 0) }); };
  for (const [k, v] of Object.entries(log || {})) if (v) up(k[0].toUpperCase() + k.slice(1).toLowerCase(), v.level, Math.floor((v.fine_xp || 0) / 10));
  for (const e of events || []) { const m = LEVEL.exec(`${e.details || ''} ${e.text || ''}`); if (m) { const s = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), l = Number(m[2]); up(s, l, xpFor(l, s)); } }
  return skills.map((s) => {
    const b = best.get(s.name);
    if (!b || s.xp == null || (b.xp <= s.xp && b.level <= s.level)) return s;
    return { ...s, level: Math.max(s.level, b.level), xp: Math.max(s.xp, b.xp), live: true };
  });
}
