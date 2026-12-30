// Wat je draagt, wat beter kan en wat de volgende set is, voor één stijl. Gedeeld door Gear en de lijn naar je volgende boss.
import { enrichGear, gearPlan, extraPlan, reqOf, EXTRA, BONUS_IDX, GEAR_SLOTS } from './rs3gear.js';
import { ownedBest, nextSet, betterNow } from './gearset.js';
import { gePrice, recipeCost } from './rs3cost.js';

const ALL = { ge: true, make: true, drop: true, shop: true, quest: true };
export const armourOf = (cfg, style) => (['power', 'tank', 'hybrid'].includes(cfg?.armour) ? cfg.armour : style === 'necromancy' ? 'tank' : 'power');
export function gearState({ data, book, style, armour, levels = {}, questDone, owned, wear, cash = null }) {
  const e = enrichGear(data, { style, armour, srcOn: ALL, levels, questDone, price: (n) => gePrice(book, n), cost: (r) => recipeCost(r, book), upkeep: () => null });
  const plan = gearPlan(e, levels), mine = ownedBest(data.items, style, owned, (it) => reqOf(it, style).every((r) => (levels[r.skill] || 1) >= r.level), wear);
  const at = {}, by = new Map(e.map((x) => [x.n, x]));
  // Bij capes en sieraden gokt tick. niet wat je draagt: dat kies je zelf. De stappen rekenen vanaf jouw keuze.
  for (const k of GEAR_SLOTS) {
    at[k] = mine[k] || (EXTRA.has(k) ? null : plan[k]?.now) || null;
    if (EXTRA.has(k) && k !== 'ammo') { const l = e.filter((x) => x.s === k), have = mine[k] ? by.get(mine[k].n) || { ...mine[k], bonus: mine[k].b?.[BONUS_IDX[style]] || 0, missing: [] } : null; plan[k] = extraPlan(l, levels, { have, cash }); }
  }
  return { plan, mine, at, next: nextSet(e, at, style), better: betterNow(plan, mine, style) };
}
