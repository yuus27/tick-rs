// Gear voor OSRS: een voorstel als je nog niets hebt ingevuld, en welke wissel de meeste DPS oplevert. Puur rekenwerk.
import { SLOTS, calcDps, swap, fitsStyle } from './dps.js';
import { kitFor, slotsOf } from './oldprep.js';
import { caBoss } from './combatach.js';

const low = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").trim();
export const STYLE_NAME = { melee: 'Melee', ranged: 'Ranged', magic: 'Magic' };
// Zonder aangeraden set voor jouw doelwit nemen we die van een boss die iedereen kent
const BASE = ['graardor', 'scurrius', 'kbd'];
const levelOk = (req, levels) => Object.entries(req || {}).every(([s, l]) => (levels?.[s] ?? 1) >= l);

// Dezelfde naam komt soms vaker voor (geladen, leeg, in een andere kleur): de sterkste telt
export function byNameOf(items) { const m = new Map(), sum = (x) => [...(x.o || []), ...(x.b || [])].reduce((a, v) => a + Math.max(0, v || 0), 0); for (const x of items || []) { const k = low(x.n), c = m.get(k); if (!c || sum(x) > sum(c)) m.set(k, x); } return m; }
export function suggest({ style, target, prep, byName, levels, price, cash, iron }) {
  if (!prep) return {};
  const key = caBoss(target?.n)?.key, S = STYLE_NAME[style], find = [key, ...BASE].filter(Boolean).map((k) => slotsOf(prep.bosses?.[k], S)).find((x) => x && x.weapon), kit = kitFor({ slots: find, reqs: prep.reqs, levels, price, cash, iron }) || {}, out = {};
  for (const s of SLOTS) { const l = kit[s] ? [kit[s].it, ...kit[s].list.filter((x) => x.can)] : [], hit = l.map((x) => x && byName.get(low(x.n))).find((x) => x && x.s === s && (s !== 'weapon' || fitsStyle(style, x))); if (hit) out[s] = hit; }
  if (out.weapon?.h) delete out.shield;
  return out;
}
// Elke wissel die DPS oplevert. reqOf(naam) = eisen of undefined als we het nog niet weten
export function upgrades({ style, gear, levels, target, boosts, items, price, rec = null }) {
  const cur = target ? calcDps(style, gear, levels, target, boosts) : null; if (!cur) return { cur: null, list: [] };
  const list = [];
  for (const it of items) {
    const slot = it.s; if (!SLOTS.includes(slot) || it.id === gear[slot]?.id || (slot === 'shield' && gear.weapon?.h)) continue;
    const known = rec?.has(low(it.n)); if (!known && !fitsStyle(style, it)) continue;
    const p = price(it); if (p == null && !known) continue;
    const r = calcDps(style, swap(gear, slot, it), levels, target, boosts), gain = r.dps - cur.dps;
    if (gain > 0.005) list.push({ it, slot, gain, dps: r.dps, price: p });
  }
  return { cur, list };
}
// Wat je nu het beste koopt: per slot één, minstens 1% erbij, gesorteerd op DPS per gp
export function bestBuys({ cur, list }, { max = null, levels, reqOf, n = 4 }) {
  const seen = new Set();
  return list.filter((u) => u.price != null && u.gain / cur.dps >= 0.01 && (max == null || u.price <= max)).sort((a, b) => b.gain / b.price - a.gain / a.price)
    .filter((u) => { const r = reqOf(u.it.n); return r === undefined || levelOk(r, levels); }).filter((u) => !seen.has(u.slot) && seen.add(u.slot)).slice(0, n);
}
export { levelOk };
