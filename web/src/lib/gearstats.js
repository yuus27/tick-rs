// Wat doet een stuk gear? Eén lijst met stats per item, en wat je hele set samen doet. Cijfers van de RuneScape Wiki.
import { BONUS_IDX, WEAPON } from './rs3gear.js';

// Volgorde is ook de volgorde op je scherm. why = in gewone taal
export const STATS = {
  ad: { label: 'Ability damage', unit: 'damage', why: 'Hier rekenen al je abilities mee' },
  acc: { label: 'Accuracy', unit: 'accuracy', why: 'Hoe vaak je raakt' },
  dmg: { label: 'Damage', unit: 'damage', why: 'Wat deze ammo toevoegt' },
  bonus: { label: 'Damage bonus', unit: 'bonus', why: 'Komt bovenop je wapen' },
  ar: { label: 'Armour', unit: 'armour', why: 'Hoe vaak ze jou missen' },
  lp: { label: 'Life points', unit: 'life', why: 'Extra life points zolang je hem draagt' },
  pray: { label: 'Prayer bonus', unit: 'prayer', why: 'Je prayer loopt langzamer leeg' },
};
export const valueOf = (x, style) => (x ? { ad: WEAPON.has(x.s) ? x.ad || 0 : 0, acc: WEAPON.has(x.s) ? x.a || 0 : 0, dmg: x.s === 'ammo' ? x.d || 0 : 0, bonus: x.b?.[BONUS_IDX[style]] || 0, ar: x.ar || 0, lp: x.lp || 0, pray: x.b?.[4] || 0 } : {});
export const statKeys = (...vs) => Object.keys(STATS).filter((k) => vs.some((v) => v?.[k]));
// De belangrijkste stat van een stuk, voor onder het plaatje
export const mainOf = (x, style) => { const v = valueOf(x, style), k = x && (x.s === 'ammo' ? 'dmg' : WEAPON.has(x.s) ? 'ad' : v.bonus ? 'bonus' : statKeys(v)[0]); return k && v[k] ? { k, v: v[k] } : null; };
// Het hoogste dat er voor dit slot bestaat: daarmee is een balk ook echt iets waard
export function topOf(items, style) {
  const out = {};
  for (const x of items) { const v = valueOf(x, style); for (const k in v) if (v[k] > (out[k] || 0)) out[k] = v[k]; }
  return out;
}
// Alles wat je aan hebt bij elkaar. Zwakkere ammo houdt een sterker wapen tegen, dus dat telt mee.
export function setTotals(show, slots, style) {
  const sum = Object.fromEntries(Object.keys(STATS).map((k) => [k, 0])); let weak = null; const ammo = slots.includes('ammo') ? show.ammo : null;
  for (const s of slots) {
    const x = show[s]; if (!x) continue; const v = valueOf(x, style);
    if (v.ad && ammo?.t && style === 'ranged' && ammo.t < x.t) { v.ad *= ammo.t / x.t; weak = { ammo, weapon: x }; }
    for (const k in v) sum[k] = k === 'acc' ? Math.max(sum.acc, v.acc) : sum[k] + v[k];
  }
  delete sum.dmg;
  return { sum, weak };
}
