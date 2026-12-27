// RS3 gear-advisor: welke uitrusting bij je stijl past, wat je nodig hebt om het te dragen en hoe goed het is.
export const STYLE_SKILL = { melee: 'Attack', ranged: 'Ranged', magic: 'Magic', necromancy: 'Necromancy' };
export const BONUS_IDX = { melee: 0, ranged: 1, magic: 2, necromancy: 3 };
export const WEAPON = new Set(['2h', 'mh', 'ohw']);
// Alles naast je armour en wapen. Die vergelijk je op bonus, niet op tier.
export const EXTRA = new Set(['back', 'neck', 'ring', 'pocket', 'sigil', 'ammo']);
const ARMOUR_SLOTS = new Set(['head', 'torso', 'legs', 'hands', 'feet']);

// Welk level heb je nodig om het te dragen?
// De wiki geeft de echte eisen (soms meer dan één skill, zoals 70 Ranged en 50 Agility); anders de tier.
export function reqOf(it, style) {
  if (it.r?.length) return it.r.map(([skill, level]) => ({ skill, level }));
  const lvl = Math.min(99, it.t);
  if (WEAPON.has(it.s)) return [{ skill: STYLE_SKILL[it.c] || STYLE_SKILL[style], level: lvl }];
  if (it.s === 'ammo') return [{ skill: STYLE_SKILL[it.c] || 'Ranged', level: lvl }];
  if (ARMOUR_SLOTS.has(it.s) || it.s === 'oh') return [{ skill: 'Defence', level: lvl }];
  return [];
}

// Alleen binnen Daemonheim te gebruiken, of zo tijdelijk (Corrupt) dat je er geen boss mee plant
export const NOT_HERE = /^(?:off-hand |superior )?(?:novite|bathus|marmaros|kratonite|fractite|zephyrium|argonite|katagon|gorgonite|promethium|primal|sagittarian|celestial|spiritbloom|runic staff|ecto(?:hood|robe|gloves|shoes)|nectro|entropic|(?:proto|sub|para|arch|dromo|spino|galli|stego|mega|tyranno)leather|bovistrangler|thigat|corpsethorn|entgallow|grave creeper|spinebeam|utuku|corrupt)\b|dungeoneering/i;
// Primal gear die je kunt verhandelen, kun je wel overal gebruiken
export const usableHere = (it) => !NOT_HERE.test(it.n) || (!!it.tr && /^(?:off-hand )?primal (?!arrow|bolt)/i.test(it.n));

// Past dit item bij de gekozen stijl en soort armour?
export function fits(it, style, armour) {
  if (/^Augmented /.test(it.n)) return false;
  if (WEAPON.has(it.s)) return it.c === style;
  if (it.s === 'ammo') return it.c === style; // pijlen en bolts, en de nexus voor Necromancy
  if (EXTRA.has(it.s)) return it.c === style || it.c === 'hybrid' || it.c === 'none' || it.b?.[BONUS_IDX[style]] > 0;
  if (it.s === 'oh') return it.c === style || it.c === 'hybrid';
  // Armour
  const ty = String(it.ty || '').toLowerCase();
  if (armour === 'hybrid') return it.c === 'hybrid' || /hybrid/.test(ty);
  if (it.c !== style) return false;
  if (armour === 'tank') return /tank/.test(ty);
  return /^power armour$/.test(ty) || (!ty && it.b?.[BONUS_IDX[style]] > 0);
}

// Hoe hard slaat een wapen? Bij magic en veel bows en crossbows komt de damage van je spell of ammo; ability damage klopt altijd.
export const powerOf = (x) => x?.ad || x?.d || 0;
// Hoe goed is het? Tier eerst, dan schade (wapens) of bonus + armour.
export const scoreOf = (it, style) => (EXTRA.has(it.s) && it.s !== 'ammo' ? (it.b?.[BONUS_IDX[style]] || 0) * 1000 + (it.b?.[4] || 0) * 100 + it.ar / 10 : it.t * 10000 + (WEAPON.has(it.s) ? powerOf(it) : (it.b?.[BONUS_IDX[style]] || 0) * 10 + it.ar / 10 + it.lp / 100));

// ---------- het hele advies (gedeeld door de Gear-pagina en de AI-koppeling) ----------
export const GEAR_SLOTS = ['2h', 'mh', 'ohw', 'oh', 'head', 'torso', 'legs', 'hands', 'feet', 'back', 'neck', 'ring', 'pocket', 'sigil', 'ammo'];
export const SOURCE_KEYS = ['ge', 'make', 'drop', 'shop', 'quest'];

// Alle items die bij stijl en armour passen, verrijkt met herkomst, kosten, eisen en onderhoud per uur.
// price(name) → GE-prijs of null; cost(recipe) → { cost, missing }; upkeep(usage) → { gp, how } of null;
// questDone(title) → true/false.
export function enrichGear(d, { style, armour, srcOn, canOnly = false, levels = {}, questDone = () => false, price, cost, upkeep }) {
  const has = (s, l) => (levels[s] || 1) >= l;
  return d.items.filter((it) => fits(it, style, armour) && usableHere(it)).map((it) => {
    const p = it.tr ? price(it.n) : null;
    const make = (d.make[it.n] || []).map((r) => ({ ...r, ...cost(r) })).map((r) => ({ ...r, cost: r.missing.length === r.m.length ? null : r.cost / (r.oq || 1) }));
    const drops = d.drops[it.n] || [];
    const shops = d.shops[it.n] || [];
    const quests = d.quests[it.n] || [];
    const src = { ge: p != null, make: make.length > 0, drop: drops.length > 0, shop: shops.length > 0, quest: quests.length > 0 };
    const req = reqOf(it, style);
    const missing = req.filter((r) => !has(r.skill, r.level));
    const questsNeeded = (it.q || []).map((q) => ({ q, done: !!questDone(q) }));
    // Goedkoopste manier die aan staat: GE, munten-winkel of grondstoffen
    const opts = [];
    if (srcOn.ge && p != null) opts.push([p, 'GE']);
    if (srcOn.shop) for (const s of shops) if (/coin/i.test(s.c)) opts.push([s.p, 'winkel']);
    if (srcOn.make) for (const r of make) if (r.cost != null && (!canOnly || r.sk.every(([s, l]) => has(s, l)))) opts.push([r.cost, 'zelf maken']);
    opts.sort((a, b) => a[0] - b[0]);
    return {
      ...it, price: p, make, drops, shops, quests, src, req, missing: [...missing, ...questsNeeded.filter((x) => !x.done).map((x) => ({ quest: x.q })), ...(it.x ? [{ other: it.x }] : [])], questsNeeded,
      cost: opts[0]?.[0] ?? null, costHow: opts.length > 1 || (opts[0] && opts[0][1] !== 'GE') ? opts[0]?.[1] : null,
      bonus: it.b?.[BONUS_IDX[style]] || 0,
      upkeep: upkeep(d.usage[it.n]),
      score: scoreOf(it, style),
    };
  }).filter((x) => SOURCE_KEYS.some((k) => srcOn[k] && x.src[k]))
    .filter((x) => !canOnly || !x.src.make || x.src.ge || x.src.drop || x.src.shop || x.src.quest || x.make.some((r) => r.sk.every(([s, l]) => has(s, l))));
}

// Een cape of amulet heeft vaak geen level-eis, maar je moet hem wel eerst verdienen. "Nu" is dus alleen wat je kunt
// kopen of zelf kunt maken; de rest is een volgende stap.
export const canGet = (x, levels) => !x.missing.length && (x.price != null || x.shops.some((s) => /coin/i.test(s.c)) || x.make.some((r) => r.cost != null && r.sk.every(([s, l]) => (levels[s] || 1) >= l)));
export const missGap = (x, levels) => x.missing.reduce((a, m) => a + (m.skill ? Math.max(1, m.level - (levels[m.skill] || 1)) : m.quest ? 15 : 200), 0);
// have = wat je draagt (zelf gekozen), cash = wat je kunt uitgeven (null = onbekend).
// now is zonder have hooguit een betaalbaar voorstel, nooit "dit heb je".
export function extraPlan(list, levels, { have = null, cash = null } = {}) {
  const good = list.filter((x) => x.bonus > 0 && !/ \(broken\)|^Augmented /i.test(x.n));
  const get = good.filter((x) => canGet(x, levels)), top = Math.max(0, ...get.map((x) => x.bonus)), pay = (x) => x.cost ?? x.price ?? 9e15;
  // Minstens 3% meer schade, anders is het geen stap. Draag je niets, dan begint het niet bij rommel.
  const floor = have ? (have.bonus || 0) * 1.03 : top * 0.5;
  // Van goedkoop naar duur, en elke stap moet beter zijn dan de vorige
  const steps = [];
  for (const x of get.filter((y) => y.n !== have?.n && y.bonus > floor).sort((p, q) => pay(p) - pay(q) || q.bonus - p.bonus)) if (!steps.length || x.bonus > steps.at(-1).bonus * 1.03) steps.push(x);
  const fit = steps.filter((x) => pay(x) <= (cash ?? 5e6)).at(-1) || null;
  const from = fit ? steps.indexOf(fit) : 0;
  // Verdienen in plaats van kopen: een drop, quest of level die je nog mist
  const earn = good.filter((x) => !get.includes(x) && x.n !== have?.n && x.bonus > Math.max(floor, fit?.bonus || 0) * 1.03).sort((p, q) => missGap(p, levels) - missGap(q, levels) || q.bonus - p.bonus)[0] || null;
  return { now: have || fit, fit, ups: [...(have || !fit ? steps.slice(from, from + 2) : steps.slice(from + 1, from + 3)), ...(earn ? [earn] : [])], budget: null, total: list.length };
}

// Per slot: het beste dat je nu kunt dragen, en tot drie stappen daarboven (per tier de goedkoopste)
export function gearPlan(enriched, levels = {}) {
  const out = {};
  for (const slot of GEAR_SLOTS) {
    const list = enriched.filter((x) => x.s === slot).sort((a, b) => b.score - a.score);
    if (!list.length) continue;
    if (EXTRA.has(slot) && slot !== 'ammo') { const p = extraPlan(list, levels); if (p.now || p.ups.length) out[slot] = p; continue; }
    const now = list.find((x) => !x.missing.length) || null;
    const ups = [];
    for (const x of [...list].reverse()) {
      if (now && x.score <= now.score) continue;
      if (ups.some((u) => u.t === x.t)) continue;
      const sameTier = list.filter((y) => y.t === x.t && (!now || y.score > now.score));
      ups.push([...sameTier].sort((a, b) => (a.cost ?? 9e15) - (b.cost ?? 9e15) || b.score - a.score)[0]);
      if (ups.length >= 3) break;
    }
    // Bijna net zo goed voor veel minder: wat je kunt dragen, hoogstens 10 tiers lager, voor minder dan de helft
    const budget = now && now.cost != null ? list.filter((x) => !x.missing.length && x !== now && x.t >= now.t - 10 && x.cost != null && x.cost < now.cost / 2).sort((a, b) => b.score - a.score || a.cost - b.cost)[0] || null : null;
    out[slot] = { now, ups, budget, total: list.length };
  }
  return out;
}

// Onderhoud van je huidige set per uur (wapen: tweehandig of dual-wield, wat meer schade doet)
export function gearUpkeep(plan) {
  const dual = plan?.mh?.now && plan?.ohw?.now ? powerOf(plan.mh.now) + powerOf(plan.ohw.now) : null;
  const two = plan?.['2h']?.now ? powerOf(plan['2h'].now) : null;
  const useTwo = two != null && (dual == null || two >= dual);
  const slots = ['head', 'torso', 'legs', 'hands', 'feet', 'back', 'ring', 'oh', ...(useTwo ? ['2h'] : ['mh', 'ohw'])];
  let gp = 0;
  const parts = [];
  for (const k of slots) { const u = plan?.[k]?.now?.upkeep; if (u?.gp) { gp += u.gp; parts.push(plan[k].now.n); } }
  return { dual, two, useTwo, upkeep: gp > 0 ? { gp, parts } : null };
}
