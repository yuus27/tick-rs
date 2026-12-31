// Boss prep voor OSRS: welke gear raadt de wiki aan, wat daarvan kun jij dragen of heb je al, en wat neem je mee.
// OSRS kent geen tiers, dus de volgorde van de wiki is hier de maatstaf. Puur rekenwerk (geen React).
import { assess, recOf, styleOptions, pickStyle, collId } from './bossprep.js';

export const KIT_SLOTS = ['head', 'cape', 'neck', 'ammo', 'weapon', 'body', 'shield', 'legs', 'hands', 'feet', 'ring'];
export const KIT_LABEL = { head: 'Head', cape: 'Cape', neck: 'Neck', ammo: 'Ammo', weapon: 'Weapon', body: 'Body', shield: 'Shield', legs: 'Legs', hands: 'Gloves', feet: 'Boots', ring: 'Ring', special: 'Special attack' };
const BUDGET = 3e6; // zoveel mag een voorstel kosten als tick. je cash niet kent

export const canWear = (req, levels) => Object.entries(req || {}).every(([s, l]) => (levels?.[s] ?? 1) >= l);
export const missWear = (req, levels) => Object.entries(req || {}).filter(([s, l]) => (levels?.[s] ?? 1) < l).map(([s, l]) => `${s} ${l}`);

// Per slot: wat je draagt (het beste dat je afvinkte) of een voorstel dat je kunt dragen en betalen
export function kitFor({ slots, reqs = {}, levels, owned = new Set(), price = () => null, cash = null, iron = false }) {
  if (!slots) return null;
  const max = Math.max(BUDGET, (cash || 0) * 0.4), kit = {};
  for (const s of [...KIT_SLOTS, 'special']) {
    const list = (slots[s] || []).flatMap((t, rank) => t.filter((n) => !/ (?:equipment|set|outfit|armour)$/i.test(n)).map((n) => ({ n, rank, req: reqs[n] || null, can: canWear(reqs[n], levels), own: owned.has(n), price: price(n) })));
    if (!list.length) continue;
    const can = list.filter((x) => x.can), mine = can.find((x) => x.own);
    const pay = can.filter((x) => (iron ? x.price == null || x.price < 1e6 : x.price != null && x.price <= max));
    const it = mine || pay[0] || can.at(-1) || null;
    kit[s] = { list, it, owned: !!mine, best: list[0], up: mine ? can.find((x) => x.rank < mine.rank) || null : null };
  }
  return kit;
}
// De lijst van de gekozen stijl; staat die er niet, dan de algemene lijst
export const slotsOf = (p, style) => p?.setups?.[style] || p?.setups?.Alle || null;

export function judgeOld(x, { prep, levels, chosen = null, owned = new Set(), price, cash, iron }) {
  const { b } = x, p = prep.bosses?.[b.key] || null;
  const options = styleOptions(b, p, levels), style = pickStyle(options, chosen), rec = recOf(b, p);
  const kit = b.skill ? null : kitFor({ slots: slotsOf(p, style), reqs: prep.reqs, levels, owned, price, cash, iron });
  const a = assess({ x, prep: p, levels, style, doll: null, owned });
  if (kit) {
    const main = ['weapon', 'body', 'legs'].filter((s) => kit[s]?.it), have = main.filter((s) => kit[s].owned).length, all = Object.values(kit).filter((k) => k.owned).length;
    const row = have === main.length && main.length ? { st: 'ok', text: `${all} van ${Object.keys(kit).length} stukken heb je afgevinkt` } : { st: 'ask', text: 'Vink links af wat je hebt, dan weet tick. of het genoeg is' };
    a.checks.push({ id: 'gear', title: `${style}-gear`, gear: true, ...row });
    if (row.st === 'ask') { a.ask.push(a.checks.at(-1)); if (a.verdict === 'ready' && !x.kills) a.verdict = 'check'; }
  }
  return { p, options, style, rec, kit, items: null, doll: null, a };
}

// ---------- wat neem je mee ----------
const POT = { Melee: ['Super combat potion(4)', 'Voor meer schade en accuracy'], Ranged: ['Ranging potion(4)', 'Voor meer schade en accuracy'], Magic: ['Magic potion(4)', 'Voor meer accuracy'] };
const VENOM = new Set(['zulrah', 'araxxor', 'thermy']), POISON = new Set(['kril', 'kq', 'scorpia']);
export function bagOld({ b, rec, prep, levels, style }) {
  const out = [{ n: POT[style][0], q: 1, why: POT[style][1] }];
  if (rec.prayer || rec.protect) out.push({ n: 'Prayer potion(4)', q: 4, why: 'Houdt je protection prayer aan' });
  if ((prep?.mon?.at || []).includes('dragonfire')) out.push({ n: 'Antifire potion(4)', q: 1, why: 'Met een anti-dragon shield doet dragonfire bijna niets' });
  if (VENOM.has(b.key)) out.push({ n: 'Anti-venom(4)', q: 1, why: 'Venom loopt steeds verder op' }); else if (POISON.has(b.key)) out.push({ n: 'Superantipoison(4)', q: 1, why: 'Tegen de poison' });
  out.push({ n: (levels?.Hitpoints ?? 10) >= 70 ? 'Shark' : 'Monkfish', q: 14, why: 'Vul de rest van je inventory met eten' });
  return out;
}
// Drops die al in je collection log van WikiSync staan
export function collFromIds(ids, bosses, prep) {
  const have = new Set((ids || []).map((x) => Number(typeof x === 'object' ? x.id : x))), out = new Set();
  if (have.size) for (const b of bosses) for (const [n, , id] of prep?.[b.key]?.log || []) if (id && have.has(id)) out.add(collId(b.key, n));
  return out;
}
