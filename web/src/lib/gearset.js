// Gear (RS3, nieuw ontwerp): van losse slots naar één set. Wat heb je aan, wat is de volgende hele set, en wat kost die?
import { fits, powerOf, scoreOf, BONUS_IDX } from './rs3gear.js';

export const CORE = ['head', 'torso', 'legs', 'hands', 'feet'];
export const DOLL = ['head', 'torso', 'legs', 'hands', 'feet', 'back', 'neck', 'ring', 'pocket', 'sigil', 'ammo'];
const plus = (n) => / \+ ?\d/.test(n);
const family = (n) => String(n || '').toLowerCase().replace(/ \(.*\)$/, '').split(' ').slice(0, 2).join(' ');
const first = (n) => String(n || '').toLowerCase().split(/[ ']/)[0];

// Het beste per slot uit wat je hebt afgevinkt (en kunt dragen)
export function ownedBest(items, style, owned, can, wear = {}) {
  const out = {};
  if (!owned?.size) return out;
  for (const it of items) {
    if (!owned.has(it.n) || !['power', 'tank', 'hybrid'].some((a) => fits(it, style, a)) || !can(it)) continue;
    // Koos je zelf wat je draagt, dan gaat dat voor
    if (wear[it.s] === it.n) { out[it.s] = it; continue; }
    if (out[it.s] && wear[it.s] === out[it.s].n) continue;
    if (!out[it.s] || scoreOf(it, style) > scoreOf(out[it.s], style)) out[it.s] = it;
  }
  return out;
}

// Wat kun je nu meteen beter dragen dan wat je hebt? plan = gearPlan, mine = ownedBest. null = tick. weet nog te weinig van je gear.
export function betterNow(plan, mine, style) {
  if (CORE.filter((k) => mine[k]).length < 3) return null;
  const dmg = (m) => Math.max(powerOf(m['2h']), powerOf(m.mh) + powerOf(m.ohw)), out = [];
  const add = (slot, it) => out.push({ slot, it, from: mine[slot] || null, cost: it.cost ?? it.price ?? null });
  for (const k of CORE) { const n = plan[k]?.now; if (n && n.n !== mine[k]?.n && n.t > (mine[k]?.t || 0)) add(k, n); }
  const have = dmg(mine), w = plan['2h']?.now, a = plan.mh?.now, b = plan.ohw?.now;
  if (powerOf(w) > have * 1.03 && powerOf(w) >= powerOf(a) + powerOf(b)) add('2h', w);
  else if (powerOf(a) + powerOf(b) > have * 1.03) for (const [k, x] of [['mh', a], ['ohw', b]]) if (x && x.n !== mine[k]?.n && powerOf(x) > powerOf(mine[k])) add(k, x);
  for (const k of ['back', 'neck', 'ring', 'pocket']) { const cur = mine[k], u = cur && (plan[k]?.ups || []).find((x) => !x.missing.length && x.bonus > (cur.b?.[BONUS_IDX[style]] || 0) * 1.03); if (u) add(k, u); }
  return out.sort((p, q) => (p.cost ?? 9e15) - (q.cost ?? 9e15));
}

// Welk wapen laat je zien: tweehandig, of main hand met off-hand. have = zelf afgevinkt
export function weaponSlots(at, hand = null) {
  if (hand === '2h' && at['2h']) return ['2h'];
  if (hand === 'dual' && at.mh) return ['mh', at.ohw ? 'ohw' : 'oh'].filter((k) => at[k]);
  const two = powerOf(at['2h']), dual = powerOf(at.mh) + powerOf(at.ohw);
  if (at['2h'] && two >= dual) return ['2h'];
  return at.mh ? ['mh', at.ohw ? 'ohw' : 'oh'].filter((k) => at[k]) : [];
}

// De volgende hele set: de laagste tier, minstens vijf hoger, waarvoor bijna elk armour-slot iets heeft
export function nextSet(enriched, at, style) {
  const list = enriched.filter((x) => !plus(x.n));
  const have = CORE.map((k) => at[k]?.t || 0).sort((a, b) => a - b), base = have[2];
  const tiers = [...new Set(list.filter((x) => CORE.includes(x.s)).map((x) => x.t))].filter((t) => t >= base + (base ? 5 : 1)).sort((a, b) => a - b);
  const T = tiers.find((t) => CORE.filter((k) => list.some((x) => x.s === k && x.t === t)).length >= 3 && list.some((x) => x.s === 'torso' && x.t === t));
  if (T == null) return null;
  const cheap = (a, b) => (a.cost ?? 9e15) - (b.cost ?? 9e15) || b.score - a.score;
  const body = list.filter((x) => x.s === 'torso' && x.t === T).sort(cheap)[0];
  const items = {};
  for (const k of CORE) {
    const c = list.filter((x) => x.s === k && x.t === T).sort((a, b) => (family(b.n) === family(body.n) || first(b.n) === first(body.n) ? 1 : 0) - (family(a.n) === family(body.n) || first(a.n) === first(body.n) ? 1 : 0) || cheap(a, b))[0];
    if (c && c.t > (at[k]?.t || 0)) items[k] = c;
  }
  for (const k of ['2h', 'mh', 'ohw']) {
    const c = list.filter((x) => x.s === k && x.t > (at[k]?.t || 0) && x.t >= T - 5 && x.t <= T).sort((a, b) => b.t - a.t || cheap(a, b))[0];
    if (c) items[k] = c;
  }
  return { tier: T, items, body, style };
}

// Kosten en eisen van een lijst items. null = niet alles is zo te krijgen
export function setCost(list, levels = {}) {
  const sum = (f) => { let a = 0; for (const x of list) { const v = f(x); if (v == null) return null; a += v; } return a; };
  const makeOf = (x) => [...x.make].filter((r) => r.cost != null).sort((a, b) => a.cost - b.cost)[0] || null;
  const need = new Map(), quests = new Set(), craft = new Map();
  for (const x of list) {
    for (const m of x.missing) if (m.quest) quests.add(m.quest); else need.set(m.skill, Math.max(need.get(m.skill) || 0, m.level));
    for (const [s, l] of makeOf(x)?.sk || []) craft.set(s, Math.max(craft.get(s) || 0, l));
  }
  return { buy: list.length ? sum((x) => x.price) : null, make: list.length ? sum((x) => makeOf(x)?.cost) : null, need: [...need].map(([skill, level]) => ({ skill, level, have: levels[skill] || 1 })), quests: [...quests], craft: [...craft].map(([skill, level]) => ({ skill, level, have: levels[skill] || 1 })) };
}

// ---------- het beeld: een personage met deze set aan (plaatjes van de wiki, namen nagekeken op 24 dec 2026) ----------
const HEAVY = /^(bronze|iron|steel|black|mithril|adamant|rune|dragon) /i;
const ROBE = /^(infinity|mystic|dark mystic|enchanted|dagon'hai|duskweed|celestial|spiritbloom|bryll|soulbell|flamtaer|imphide)$/i;
const NO_SEX = new Set(['Vanguard', 'Battle-mage', 'Achto Teralith', 'Achto Tempest', 'Warpriest of Armadyl', 'Dragonstone', 'Trickster', 'High Armour of Hanto', 'Refined anima core of Sliske', 'Refined anima core of Zaros']);
const SPECIAL = {
  'Garb of subjugation': 'Subjugation robe armour', 'Obsidian platebody': 'Obsidian armour (warrior helm and plateskirt)', "Seasinger's robe top": "Seasinger's robes", "Superior seasinger's robe top": "Superior seasinger's robes",
  'Wizard robe top': 'Wizard robe armour (blue)', 'Leather body': 'Soft leather armour (gloves)', 'Studded body': 'Studded leather armour', 'Battle robe top': 'Battle robe armour (charged)', 'Dragon chainbody': 'Dragon chainbody', 'Corrupt dragon chainbody': 'Corrupt dragon armour (light)',
  'Masterwork melee platebody': 'Masterwork armour', 'Trimmed masterwork melee platebody': 'Trimmed masterwork armour', 'Custom-fit trimmed masterwork melee platebody': 'Custom-fit trimmed masterwork armour',
  'Anima core body of Sliske': 'Anima core of Sliske armour', 'Anima core body of Zaros': 'Anima core of Zaros armour', 'Anima core body of Seren': 'Anima core body of Seren', 'Anima core body of Zamorak': 'Anima core body of Zamorak', 'Refined anima core body of Seren': 'Refined anima core body of Seren', 'Refined anima core body of Zamorak': 'Refined anima core of Zamorak armour', 'Refined anima core body of Sliske': 'Refined anima core of Sliske armour', 'Refined anima core body of Zaros': 'Refined anima core of Zaros armour',
  'Robe top of the First Necromancer': 'Robe top of the First Necromancer', "Robe top of Tumeken's resplendence": "Robe top of Tumeken's resplendence", 'Nectrorobe top': 'Nectrorobe top', 'Third age robe top': 'Third age mage armour', 'Third age ranger body': 'Third age ranger armour',
  'Second-Age platebody': 'Second-Age melee armour', 'Second-Age robe top': 'Second-Age mage armour', 'Second-Age range top': 'Second-Age ranger armour', "Superior Morrigan's leather body": "Superior Morrigan's armour", 'Sacred clay platebody': 'Sacred clay armour (melee)', 'House Drakan top': 'House Drakan outfit', 'Challenger torso': 'Challenger torso 1', 'High Armour of Hanto cuirass': 'High Armour of Hanto',
};
export function setImage(torso) {
  if (!torso) return null;
  const kili = torso.match(/^(Deathwarden|Deathdealer) robe top \(tier (\d+)\)/);
  if (kili) return `${kili[1]} robe armour (tier ${Math.max(kili[1] === 'Deathdealer' ? 70 : 20, Math.min(90, Math.floor(kili[2] / 10) * 10))}) equipped (male).png`;
  const n = torso.replace(/ \+ ?\d$/, '').replace(/ \([^)]*\)$/, '').replace(/^Custom-fit (?=masterwork)/i, '').replace(/^masterwork/, 'Masterwork');
  if (SPECIAL[n]) return `${SPECIAL[n]} equipped${NO_SEX.has(SPECIAL[n].replace(/ armour$/, '')) ? '' : ' (male)'}.png`;
  const b = n.replace(/ (chainbody|platebody|body|robe top|robe|top|cuirass|hauberk|poncho|torso|chestplate|brassard|plate)$/i, '');
  const name = HEAVY.test(n) && !/dragonhide|rider/i.test(n) ? `${b} armour (${/chainbody/i.test(n) ? 'light' : 'heavy'})` : ROBE.test(b) ? `${b} robe armour` : `${b} armour`;
  return `${name} equipped${NO_SEX.has(b) ? '' : ' (male)'}.png`;
}
