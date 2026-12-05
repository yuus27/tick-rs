// RS3 gear-advisor: welke uitrusting bij je stijl past, wat je nodig hebt om het te dragen en hoe goed het is.
export const STYLE_SKILL = { melee: 'Attack', ranged: 'Ranged', magic: 'Magic', necromancy: 'Necromancy' };
export const BONUS_IDX = { melee: 0, ranged: 1, magic: 2, necromancy: 3 };
export const WEAPON = new Set(['2h', 'mh', 'ohw']);
const ARMOUR_SLOTS = new Set(['head', 'torso', 'legs', 'hands', 'feet']);

// Welk level heb je nodig om het te dragen?
// De wiki geeft de echte eisen (soms meer dan één skill, zoals 70 Ranged en 50 Agility); anders de tier.
export function reqOf(it, style) {
  if (it.r?.length) return it.r.map(([skill, level]) => ({ skill, level }));
  const lvl = Math.min(99, it.t);
  if (WEAPON.has(it.s)) return [{ skill: STYLE_SKILL[it.c] || STYLE_SKILL[style], level: lvl }];
  if (it.s === 'ammo') return [{ skill: 'Ranged', level: lvl }];
  if (ARMOUR_SLOTS.has(it.s) || it.s === 'oh') return [{ skill: 'Defence', level: lvl }];
  return [];
}

// Past dit item bij de gekozen stijl en soort armour?
export function fits(it, style, armour) {
  if (/^Augmented /.test(it.n)) return false;
  if (WEAPON.has(it.s)) return it.c === style;
  if (it.s === 'ammo') return style === 'ranged' && it.c === 'ranged';
  if (it.s === 'back' || it.s === 'ring') return it.c === style || it.c === 'hybrid' || it.c === 'none';
  if (it.s === 'oh') return it.c === style || it.c === 'hybrid';
  // Armour
  const ty = String(it.ty || '').toLowerCase();
  if (armour === 'hybrid') return it.c === 'hybrid' || /hybrid/.test(ty);
  if (it.c !== style) return false;
  if (armour === 'tank') return /tank/.test(ty);
  return /^power armour$/.test(ty) || (!ty && it.b?.[BONUS_IDX[style]] > 0);
}

// Hoe goed is het? Tier eerst, dan schade (wapens) of bonus + armour.
export const scoreOf = (it, style) => it.t * 10000 + (WEAPON.has(it.s) ? it.d : (it.b?.[BONUS_IDX[style]] || 0) * 10 + it.ar / 10 + it.lp / 100);
