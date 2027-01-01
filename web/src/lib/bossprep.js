// Boss prep (RS3): ben je klaar voor deze boss, wat trek je aan, wat neem je mee en wat levert hij jou op.
// Werkt voor alle vier de stijlen en elk account. Puur rekenwerk (geen React), gedeeld door de app en de AI-koppeling.
import { BOSS_PREP, MINIONS, logKey as rs3Log, LOG_NAMES as RS3_LOG } from '../../../server/shared/bossprep.js';
import { OSRS_BOSSES, OSRS_TIPS, osrsLog } from '../../../server/shared/osrsbosses.js';
import { curGame } from './games.js';
import { bossName, onRoute, skillText } from './bosses.js';
import { enrichGear, WEAPON, EXTRA, NOT_HERE } from './rs3gear.js';
import { necroPiece, unlockOf } from './rs3necro.js';
import { kindOf, dropItem } from './advlog.js';

export { BOSS_PREP };
// OSRS: bosses die samen één hoofdstuk in de collection log hebben (de Dagannoth Kings, Callisto en Artio)
const OLD = new Map(OSRS_BOSSES.map((b) => [b.key, b])), OLD_LOG = Object.fromEntries(OSRS_BOSSES.map((b) => [osrsLog(b), osrsLog(b)]));
export const logKey = (key) => (curGame() === 'osrs' && OLD.has(key) ? osrsLog(OLD.get(key)) : rs3Log(key));
export const LOG_NAMES = { ...RS3_LOG, ...OLD_LOG };
// Wat tick. zelf over een boss weet: tips, welke prayer en waar de cijfers staan
const infoOf = (b) => (b.o ? { tip: OSRS_TIPS[b.key], protect: b.protect, sp: b.sp, want: b.req } : BOSS_PREP[b.key] || {});
export const guidePage = (b) => (b.o ? `${b.strat || b.n}/Strategies` : BOSS_PREP[b.key]?.log ? BOSS_PREP[b.key].strat : b.n);
export const STYLES = ['Melee', 'Ranged', 'Magic', 'Necromancy'];
const stylesOf = (b) => (b.o ? STYLES.slice(0, 3) : STYLES);
const norm = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").trim();
export const styleLevel = (levels, s) => (s === 'Melee' ? Math.max(levels?.Attack ?? 1, levels?.Strength ?? 1) : levels?.[s] ?? 1);

// ---------- stijl ----------
const WEAK_STYLE = { fire: 'Magic', water: 'Magic', air: 'Magic', earth: 'Magic', magic: 'Magic', arrows: 'Ranged', bolts: 'Ranged', thrown: 'Ranged', ranged: 'Ranged', stab: 'Melee', slash: 'Melee', crush: 'Melee', melee: 'Melee', necromancy: 'Necromancy' };
export const weakTo = (prep, style, b = null) => (b?.o ? ((b.best || []).includes(style) ? [style] : []) : (prep?.mon?.weak || []).filter((w) => WEAK_STYLE[w] === style));

// Per stijl: werkt hij op deze boss? off = immuun, split = je hebt er een tweede stijl bij nodig
export function styleOptions(b, prep, levels) {
  return stylesOf(b).map((s) => ({
    s, level: styleLevel(levels, s), weak: weakTo(prep, s, b),
    off: b.only ? b.only !== s : (b.imm || []).includes(s),
    split: (b.split || []).includes(s),
  }));
}
// De beste stijl voor deze boss: je hoogste level, met een duwtje voor zijn zwakte. prefer = wat je zelf het laatst koos.
export function pickStyle(opts, prefer = null) {
  const ok = opts.filter((o) => !o.off);
  const own = ok.find((o) => o.s === prefer);
  if (own) return own.s;
  return [...ok].reverse().sort((a, b) => (b.level + (b.weak.length ? 8 : 0) - (b.split ? 12 : 0)) - (a.level + (a.weak.length ? 8 : 0) - (a.split ? 12 : 0)))[0]?.s || 'Melee';
}

// ---------- gear ----------
export const ALL_SOURCES = { ge: true, make: true, drop: true, shop: true, quest: true };
// Wel te dragen, maar geen wapen om iemand aan te raden: gereedschap en dingen die je opgebruikt
const ODD = /hatchet|pickaxe|mattock|machete|harpoon|chinchompa|holy water|\bdarts?\b|\bknife\b|javelin|throwing axe|salamander|\bcane\b/i;
// Alles wat bij een stijl past: power, tank en hybrid door elkaar, zonder dubbele
export function styleGear(d, style, opts) {
  const seen = new Set();
  const names = new Set(d.items.map((x) => x.n));
  // "Rune platebody (Bandos)" is hetzelfde als "Rune platebody"; bane-wapens werken alleen tegen één soort monster
  // Golden en Forsaken zijn alleen een ander uiterlijk
  const plain = new Set(d.items.map((x) => norm(x.n)));
  const look = (n) => { const m = /^(?:golden|forsaken) (.+)$/i.exec(n); return !!m && plain.has(norm(m[1])); };
  const extra = (n) => look(n) || /\bbane\b/i.test(n) || NOT_HERE.test(n) || /^nectro/i.test(n) || (!necroPiece(n) && names.has(n.replace(/ \([^)]*\)$/, '')) && / \([^)]*\)$/.test(n));
  return ['power', 'tank', 'hybrid'].flatMap((armour) => enrichGear(d, { ...opts, style: style.toLowerCase(), armour, srcOn: opts.srcOn || ALL_SOURCES }))
    .filter((x) => !seen.has(x.n) && seen.add(x.n) && !extra(x.n));
}
export const ARMOUR_SLOTS = ['head', 'torso', 'legs', 'hands', 'feet'];
export const SLOT_LABEL = { '2h': 'Two-handed', mh: 'Main hand', ohw: 'Off-hand', oh: 'Shield', head: 'Head', torso: 'Body', legs: 'Legs', hands: 'Gloves', feet: 'Boots' };
const wearable = (x) => !x.missing.length;

// Een redelijk voorstel voor een leeg slot: van de aangeraden tier het goedkoopste dat je kunt dragen, anders het beste
// daaronder. Gear van de stijl zelf gaat voor hybrid.
const usable = (x) => wearable(x) && !ODD.test(x.n);
const isStyle = (x, style) => (x.c === norm(style) ? 0 : 1);
// Kun je het alleen maken met drops van Hermod, dan is het geen logische eerste stap
const plated = (x) => x.make.length > 0 && x.make.every((r) => (r.m || []).some(([n]) => n === 'Hermodic plate'));
const effort = (l, iron) => l.reduce((a, x) => a + (iron ? (x.src.make || x.src.shop ? 0 : 2) + (plated(x) ? 1 : 0) : x.cost ?? (plated(x) ? 2e12 : 1e12)), 0);
function suggest(list, rec, iron, style) {
  const can = list.filter(usable);
  if (!can.length) return null;
  const inTier = rec ? can.filter((x) => x.t >= rec && x.t < rec + 10) : [];
  if (inTier.length) return [...inTier].sort((a, b) => isStyle(a, style) - isStyle(b, style) || effort([a], iron) - effort([b], iron) || b.score - a.score)[0];
  return [...can].filter((x) => !rec || x.t < rec).sort((a, b) => b.score - a.score)[0] || [...can].sort((a, b) => a.t - b.t || effort([a], iron) - effort([b], iron))[0];
}

// "Bandos helmet" en "Bandos tassets" horen bij elkaar: de naam zonder het woord voor het slot
const SLOT_WORD = /\b(?:full helm|helmet|helm|hood|hat|cowl|coif|mask|crown|robe|top|bottoms?|platebody|chainbody|chestplate|cuirass|brassard|hauberk|body|garb|gown|platelegs|plateskirt|chainskirt|leggings|legs|tassets|skirt|chaps|greaves|gauntlets|gloves|vambraces|boots|shoes)\b/gi;
export const setName = (n) => norm(n).replace(/ \(tier \d+\)$/, '').replace(SLOT_WORD, ' ').replace(/\s+/g, ' ').trim();
// Een hele set voor de armour-slots die je nog niet hebt ingevuld. Heb je al stukken van een set, dan gaat die voor.
function suggestSet(items, rec, iron, style, mine) {
  const own = new Set(mine.map((x) => setName(x.n)));
  const sets = new Map();
  for (const x of items) {
    if (!ARMOUR_SLOTS.includes(x.s) || !usable(x) || (rec && x.t >= rec + 10)) continue;
    const name = setName(x.n), k = `${name}|${x.t}`;
    if (!name) continue;
    if (!sets.has(k)) sets.set(k, { name, t: x.t, by: {} });
    const by = sets.get(k).by;
    if (!by[x.s] || x.score > by[x.s].score) by[x.s] = x;
  }
  const l = [...sets.values()].map((s) => ({ ...s, list: Object.values(s.by) })).filter((s) => s.by.torso && s.by.legs && s.list.length >= 3);
  // Op of boven de aangeraden tier maakt de tier niet meer uit; daaronder juist wel
  const tier = (s) => (rec ? Math.min(s.t, rec) : s.t);
  const cls = (s) => isStyle(s.by.torso, style);
  return l.sort((a, b) => tier(b) - tier(a) || own.has(b.name) - own.has(a.name) || cls(a) - cls(b) || b.list.length - a.list.length || effort(a.list, iron) - effort(b.list, iron) || b.by.torso.score - a.by.torso.score)[0]?.by || {};
}

// De pop: per slot wat je hebt (owned) of een voorstel. items = styleGear(...), owned = Set van itemnamen
export function gearDoll({ items, owned = new Set(), rec = null, iron = false, level = 99, style = null }) {
  const slot = (s, tier) => {
    const list = items.filter((x) => x.s === s);
    const mine = list.filter((x) => owned.has(x.n) && wearable(x)).sort((a, b) => b.score - a.score)[0];
    return mine ? { it: mine, owned: true } : { it: suggest(list, tier, iron, style), owned: false };
  };
  const wt = rec?.weapon || null, at = rec?.armour || null;
  const doll = Object.fromEntries(ARMOUR_SLOTS.map((s) => [s, slot(s, at)]));
  const set = suggestSet(items, at, iron, style, ARMOUR_SLOTS.filter((s) => doll[s].owned).map((s) => doll[s].it));
  for (const s of ARMOUR_SLOTS) if (!doll[s].owned && set[s]) doll[s] = { it: set[s], owned: false };
  const two = slot('2h', wt), mh = slot('mh', wt), ohw = slot('ohw', wt), oh = slot('oh', at);
  // Bij een los wapen hoort dezelfde off-hand, als die bestaat
  const pair = !ohw.owned && mh.it ? items.find((x) => x.s === 'ohw' && norm(x.n) === `off-hand ${norm(mh.it.n)}` && usable(x)) : null;
  if (pair) ohw.it = pair;
  // Wapens: wat je hebt gaat voor; heb je beide soorten, dan de hoogste tier
  const dualOwn = mh.owned && (ohw.owned || oh.owned);
  const dual = two.owned && (dualOwn || mh.owned) ? mh.it.t > two.it.t : mh.owned ? true : two.owned ? false : !!mh.it && (!two.it || mh.it.t > two.it.t);
  doll.right = dual ? { ...mh, slot: 'mh' } : { ...two, slot: '2h' };
  doll.left = dual ? (ohw.owned || !oh.owned ? { ...ohw, slot: 'ohw' } : { ...oh, slot: 'oh' }) : null;
  if (doll.left && !doll.left.it) doll.left = oh.it ? { ...oh, slot: 'oh' } : null;
  const mine = ARMOUR_SLOTS.map((s) => doll[s]).filter((x) => x.owned);
  const best = (f) => items.filter((x) => f(x) && wearable(x)).reduce((a, x) => Math.max(a, x.t), 0);
  return {
    ...doll,
    weaponTier: doll.right.owned ? doll.right.it.t : null,
    armourTier: mine.length >= 3 ? Math.floor(mine.reduce((a, x) => a + x.it.t, 0) / mine.length) : null, pieces: mine.length,
    canWeapon: Math.min(level, best((x) => WEAPON.has(x.s) && !ODD.test(x.n))), canArmour: best((x) => x.s === 'torso'),
  };
}

// ---------- ben je er klaar voor ----------
const OLD_PROTECT = { melee: ['Protect from Melee', 43], ranged: ['Protect from Missiles', 40], magic: ['Protect from Magic', 37], all: ['de protection prayers', 43] };
export const protectOf = (b, key) => (b?.o ? OLD_PROTECT : PROTECT)[key];
export const PROTECT = { melee: ['Protect from Melee', 43], ranged: ['Protect from Ranged', 40], magic: ['Protect from Magic', 37], necromancy: ['Protect from Necromancy', 46], all: ['de protection prayers', 43] };
export const SALVE = 'Salve amulet';
export const questKey = (q) => `quest:${q}`;
export const needKey = (key) => `need:${key}`;
const n0 = (v) => Math.round(v).toLocaleString('nl-NL');

// x = regel van de ladder; doll = gearDoll of null (gear-data nog niet geladen)
// st per regel: ok (gehaald), soft (kan, maar krap), no (mist), ask (weet tick. niet), info (om te onthouden)
export function assess({ x, prep, levels, style, doll = null, owned = new Set() }) {
  const { b } = x;
  const rec = recOf(b, prep);
  const own = infoOf(b);
  const have = (s) => levels?.[s] ?? 1;
  const c = [];
  const add = (id, st, title, text, extra = {}) => c.push({ id, st, title, text, ...extra });

  for (const r of x.skills) add(`skill:${r.s}`, r.ok ? 'ok' : 'no', `${r.s} ${r.have}`, r.or && !r.ok ? `Je hebt ${skillText(r)} nodig om binnen te komen` : r.ok ? `Je hebt ${r.l} nodig om binnen te komen` : `Je hebt ${r.l} nodig${b.noBoost ? ', en boosten kan hier niet' : ' om binnen te komen'}`, { hard: true, skill: r.s, need: r.l, have: r.have });
  for (const q of x.quests) {
    // Is je profiel niet openbaar, dan vink je de quest zelf af
    const self = q.ok == null && owned.has(questKey(q.q));
    add(`quest:${q.q}`, q.ok || self ? 'ok' : q.ok === false ? 'no' : 'ask', q.q, q.ok ? 'Quest gehaald' : q.part && q.ok == null && !self ? 'Je bent eraan begonnen. Ben je al ver genoeg?' : self ? 'Door jou afgevinkt' : q.ok === false ? 'Deze quest heb je eerst nodig' : 'tick. kan je quests niet zien. Heb je deze gedaan?', { hard: true, quest: q.q, ...(q.ok == null ? { toggle: questKey(q.q) } : {}) });
  }
  if (b.need) { const ok = owned.has(needKey(b.key)); add('need', ok ? 'ok' : 'ask', b.need, ok ? 'Door jou afgevinkt' : 'Dit kan tick. niet zien. Heb je dit?', { toggle: needKey(b.key) }); }

  // Skilling boss: geen gevecht, dus alleen de skills die je er gebruikt
  if (b.skill) {
    for (const [s, l] of Object.entries(own.want || {})) add(`rec:${s}`, have(s) >= l ? 'ok' : have(s) >= l - 10 ? 'soft' : 'no', `${s} ${have(s)}`, `De wiki raadt ${l} aan`, { skill: s, need: l, have: have(s) });
    return verdictOf({ c, x, b, prep, levels, rec, own });
  }
  if (b.team) add('team', 'info', 'Ga met een team', 'Alleen red je deze boss niet, of hij is er niet voor gemaakt');

  // Het advies van de wiki: geen harde eis, wel een goede maatstaf
  if (rec.combat) {
    // Op de wiki is dit het level van je aanvalsstijl, niet je combat level
    const lv = styleLevel(levels, style);
    add('combat', lv >= rec.combat ? 'ok' : lv >= rec.combat - 5 ? 'soft' : 'no', `${style === 'Melee' ? 'Attack of Strength' : style} ${lv}`, rec.guess ? `De wiki geeft geen advies. tick. schat dat je ${rec.combat} nodig hebt` : `De wiki raadt ${rec.combat} aan`, { need: rec.combat, skill: STYLE_TRAIN[style], have: lv });
  }
  for (const [s, l] of Object.entries(rec.levels || {})) {
    if (x.skills.some((r) => r.s === s) || have(s) >= l) continue;
    add(`rec:${s}`, have(s) >= l - 10 ? 'soft' : 'no', `${s} ${have(s)}`, `De wiki raadt ${l} aan`, { skill: s, need: l, have: have(s) });
  }
  if (rec.prayer || rec.protect) {
    const pr = (b.o ? OLD_PROTECT : PROTECT)[rec.protect] || PROTECT.all;
    const want = Math.max(rec.prayer || 0, pr[1]);
    const h = have('Prayer');
    add('prayer', h >= want ? 'ok' : h >= pr[1] ? 'soft' : 'no', `Prayer ${h}`, h >= want ? `Genoeg voor ${pr[0]}` : h >= pr[1] ? `Genoeg voor ${pr[0]}. De wiki raadt ${want} aan` : `Je hebt ${pr[1]} nodig voor ${pr[0]}`, { skill: 'Prayer', need: h >= pr[1] ? want : pr[1], have: h });
  }
  if (doll) {
    const row = (id, tier, can, want, label) => {
      const adv = rec.estOf?.includes(id) ? `Reken op tier ${want}` : `De wiki raadt tier ${want} aan`;
      if (tier != null) add(id, !want || tier >= want ? 'ok' : tier >= want - 10 ? 'soft' : 'no', `${label} tier ${tier}`, !want ? 'De wiki noemt hier geen vaste tier' : `${adv}${tier < want && can >= want ? ', en die kun je al dragen' : ''}`, { gear: true, need: want, ...(can < want ? { skill: id === 'weapon' ? (style === 'Melee' ? 'Attack' : style) : 'Defence', have: can } : {}) });
      else if (want && can < want) add(id, can >= want - 10 ? 'soft' : 'no', can ? `${label} tot tier ${can}` : label, can ? `Hoger kun je nog niet dragen. ${adv}` : adv, { skill: id === 'weapon' ? (style === 'Melee' ? 'Attack' : style) : 'Defence', need: want, have: can });
      else if (want) add(id, 'ask', `${label} tier ${want}`, 'Je levels zijn hoog genoeg. Heb je dit al?', { gear: true });
    };
    row('weapon', doll.weaponTier, doll.canWeapon, rec.weapon, `${style} weapon`);
    row('armour', doll.armourTier, doll.canArmour, rec.armour, 'Armour');
  }
  // Kan één klap je doden, dan is het nooit "je bent er klaar voor"
  const big = hitOf(b, prep, levels);
  if (big.big && big.big.v >= big.lp) add('lp', 'soft', `${n0(big.lp)} ${b.o ? 'hitpoints' : 'life points'}`, `Zijn zwaarste klap raakt tot ${n0(big.big.v)}. Let je even niet op, dan ben je in één keer dood`, { hit: big.big.v });
  if ((prep?.mon?.sus || []).includes('undead slayer')) { const ok = owned.has(SALVE); add('salve', ok ? 'ok' : 'ask', 'Salve amulet (e)', `20% meer schade en accuracy tegen undead${ok ? '' : ', maar het kan ook zonder'}`, { toggle: SALVE, optional: true }); }
  if (b.kc) add('kc', 'info', `${b.kc} killcount`, 'Versla eerst zoveel monsters van zijn leger, dan gaat de deur open');
  return verdictOf({ c, x, b, prep, levels, rec, own });
}
function verdictOf({ c, x, b, prep, levels, rec, own }) {
  const no = c.filter((r) => r.st === 'no'), soft = c.filter((r) => r.st === 'soft'), hard = no.filter((r) => r.hard);
  const ask = c.filter((r) => r.st === 'ask' && !r.optional);
  // Al verslagen telt zwaarder dan het advies, maar niet zwaarder dan een echte eis
  const verdict = hard.length ? 'no' : x.kills > 0 || x.feat ? 'ready' : no.length ? 'no' : soft.length ? 'almost' : ask.length ? 'check' : 'ready';
  return { checks: c, verdict, no, soft, ask, rec, hit: hitOf(b, prep, levels), tip: own.tip || null };
}
const STYLE_TRAIN = { Melee: 'Attack', Ranged: 'Ranged', Magic: 'Magic', Necromancy: 'Necromancy' };
const FIT = [50, 70, 85, 95];
export function recOf(b, prep) {
  const own = infoOf(b);
  const rec = { ...(b.o ? b.rec || {} : prep?.rec || {}) };
  if (b.o) return { ...rec, ...(own.protect ? { protect: own.protect } : {}) };
  if (own.gear) { rec.weapon ??= own.gear; rec.armour ??= own.gear; }
  // Geen enkel advies van de wiki? Dan schat tick. het level dat bij zijn plek op de ladder hoort, in plaats van te doen alsof het kan
  if (!b.skill && !rec.combat && !rec.weapon && !rec.armour) { rec.combat = FIT[b.t] ?? 95; rec.guess = true; }
  // Noemt de wiki geen tier, dan rekent tick. met de tier die bij het aangeraden combat level past
  if (rec.combat && !rec.guess) for (const k of ['weapon', 'armour']) if (!rec[k]) { rec[k] = Math.min(90, Math.floor(rec.combat / 10) * 10); rec.est = 1; (rec.estOf ||= []).push(k); }
  if (own.protect) rec.protect = own.protect;
  for (const k of own.skip || []) delete rec[k];
  return rec;
}

// Hetzelfde oordeel zonder je gear: alleen wat je met je levels zou kunnen dragen (voor het Overzicht)
export function quickJudge(x, prep, levels, prefer = null) {
  const style = pickStyle(styleOptions(x.b, prep, levels), prefer);
  return assess({ x, prep, levels, style, doll: { weaponTier: null, armourTier: null, canWeapon: styleLevel(levels, style), canArmour: levels?.Defence ?? 1 } });
}

export const VERDICT = { ready: 'Je bent er klaar voor', almost: 'Bijna klaar', check: 'Je levels kloppen', no: 'Nog niet klaar' };
const andList = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}`);
const missName = (r) => (r.quest ? `de quest ${r.quest}` : r.id === 'weapon' ? 'een sterker wapen' : r.id === 'armour' ? 'betere armour' : r.skill ? `${r.skill} ${r.need}` : r.title);
// Eén of twee zinnen over waarom
export function whyText(a, x) {
  const n = bossName(x.b);
  const hit = a.hit?.big && a.hit.big.v > a.hit.lp * 0.6 ? ` Pas wel op: de zwaarste klap raakt tot ${n0(a.hit.big.v)}.` : '';
  const hard = a.no.filter((r) => r.hard);
  if (hard.length) return `Je mist ${andList(hard.map(missName))}, en zonder kom je niet binnen.`;
  if (x.kills > 0 || x.feat) return `Je hebt ${n} al ${!x.kills ? 'eens' : x.least ? `minstens ${n0(x.kills)} keer` : x.kills === 1 ? 'één keer' : `${n0(x.kills)} keer`} verslagen.${[...a.no, ...a.soft].some((r) => r.id !== 'lp') ? ` Met ${andList([...a.no, ...a.soft].filter((r) => r.id !== 'lp').slice(0, 2).map(missName))} gaat het makkelijker.` : hit}`;
  if (a.no.length) return `Je komt wel binnen, maar je mist nog ${andList(a.no.slice(0, 3).map(missName))}.`;
  if (a.soft.length) { const m = a.soft.filter((r) => r.id !== 'lp').slice(0, 3); return m.length ? `Het kan, maar het wordt krap. Met ${andList(m.map(missName))} sta je er beter voor.${hit}` : `Je levels en gear kloppen, maar let goed op.${hit}`; }
  if (a.verdict === 'check') return `${a.ask.some((r) => r.gear) ? 'Vink hieronder je gear af, dan weet tick. of die sterk genoeg is.' : 'Kijk hieronder nog even wat tick. niet zelf kan zien.'}${hit}`;
  if (x.b.skill) return 'Je voldoet aan de eisen. Je vecht hier met je skills, niet met je gear.';
  return `Je levels, prayer en gear kloppen.${hit}`;
}

// Zijn klappen tegenover je life points (Constitution × 100, zonder armour)
export function hitOf(b, prep, levels) {
  const m = prep?.mon, own = infoOf(b);
  const lp = b.o ? Math.max(10, levels?.Hitpoints ?? 10) : Math.max(10, levels?.Constitution ?? 10) * 100;
  const normal = m?.hit ? { v: m.hit, label: 'Gewone aanval' } : null;
  const special = m?.sp ? { v: m.sp, label: own.sp || 'Zwaarste aanval' } : null;
  return { lp, normal, special, big: special || normal, kill: !!own.kill, styles: m?.at || [] };
}

// ---------- waar je beter eerst heen kunt ----------
// De zwaarste boss lager op de ladder waar je wel klaar voor bent. judge(x) → verdict
export function alternative(list, key, judge) {
  const i = list.findIndex((x) => x.b.key === key);
  for (const x of list.slice(0, Math.max(0, i)).reverse()) { if (x.miss.length || !onRoute(x.b)) continue; const v = judge(x); if (v === 'ready' || v === 'check') return x; }
  return null;
}

// ---------- wat neem je mee ----------
const STYLE_POT = { Melee: ['Super strength (4)', 'Super attack (4)'], Ranged: ['Super ranging potion (4)'], Magic: ['Super magic potion (4)'], Necromancy: ['Super necromancy (4)'] };
export function bagFor({ rec, prep, levels, style }) {
  const out = [];
  const h = levels?.Herblore ?? 1, con = levels?.Constitution ?? 10;
  if (rec.overload && h >= 96) out.push({ n: 'Overload (4)', why: 'Maak je zelf met Herblore 96', self: 'Herblore' });
  else for (const n of STYLE_POT[style]) out.push({ n, why: rec.overload ? 'De wiki raadt overloads aan. Tot Herblore 96 is dit het beste alternatief' : 'Voor meer schade', self: 'Herblore' });
  if ((levels?.Prayer ?? 1) >= 37) out.push({ n: 'Super restore (4)', why: 'Houdt je prayer op peil', self: 'Herblore' });
  if (rec.antifire) out.push({ n: 'Antifire (4)', why: 'Tegen dragonfire', self: 'Herblore' });
  if (rec.antipoison) out.push({ n: 'Super antipoison (4)', why: 'Hij vergiftigt je', self: 'Herblore' });
  const el = style === 'Magic' ? weakTo(prep, 'Magic').find((w) => ['fire', 'water', 'air', 'earth'].includes(w)) : null;
  if (el) out.push({ n: `${el[0].toUpperCase()}${el.slice(1)} rune`, why: `Hij is zwak voor ${el} spells`, each: true, self: 'Runecrafting' });
  // Eten: het beste dat je life points nog volledig benutten
  const food = con >= 90 ? 'Rocktail' : con >= 60 ? 'Shark' : con >= 45 ? 'Swordfish' : 'Lobster';
  out.push({ n: food, q: 20, why: 'Eten', self: 'Fishing en Cooking' });
  return out;
}

// ---------- kansen ----------
export const kills95 = (p) => (p >= 1 ? 1 : p > 0 ? Math.ceil(Math.log(0.05) / Math.log(1 - p)) : null);
// Gemiddeld aantal kills tot je alles uit de lijst minstens één keer hebt (inclusie-exclusie)
export function killsForAll(ps) {
  const l = ps.filter((p) => p > 0);
  if (!l.length || l.length !== ps.length || l.length > 14) return null;
  let e = 0;
  for (let m = 1; m < 1 << l.length; m++) { let s = 0, k = 0; for (let i = 0; i < l.length; i++) if (m & (1 << i)) { s += l[i]; k++; } e += (k % 2 ? 1 : -1) / Math.min(1, s); }
  return e;
}
const chanceMap = (drops) => { const m = new Map(); for (const d of drops?.drops || []) { const k = norm(d.n); const c = m.get(k) || { p: 0, q: 0 }; m.set(k, { p: Math.min(1, c.p + d.p), q: Math.max(c.q, d.q) }); } return m; };

// ---------- wat levert hij jou op ----------
// Upgrades voor deze stijl: wat hij zelf dropt, of wat je maakt van een drop uit zijn collection log.
export function lootUpgrades({ items, drops, log = [], doll, rec = {}, ev = null, price, row = () => null }) {
  const ch = chanceMap(drops);
  const rare = new Set(log.map(([n]) => norm(n)));
  const cur = (x) => {
    if (ARMOUR_SLOTS.includes(x.s)) return doll?.[x.s]?.owned ? doll[x.s].it : null;
    if (x.s === 'oh') return doll?.left?.owned && doll.left.slot === 'oh' ? doll.left.it : null;
    const w = [doll?.right, doll?.left].find((y) => y?.owned && y.slot === x.s) || (x.s !== 'ohw' && doll?.right?.owned ? doll.right : null);
    return w ? w.it : null;
  };
  const floor = (x) => ((WEAPON.has(x.s) ? rec.weapon : rec.armour) || 50) - 10;
  const byName = new Map(items.map((x) => [x.n, x]));
  const mine = new Set([...ARMOUR_SLOTS.map((s) => doll?.[s]), doll?.right, doll?.left].filter((y) => y?.owned).map((y) => y.it.n));
  // Hoeveel van de drop je nodig hebt, met de tussenstappen die je nog niet hebt (tier 70 → 80 → 90)
  const needOf = (r, via, depth = 0) => (r.m || []).reduce((a, [n, q]) => {
    if (n === via) return a + q;
    const prev = depth < 4 && !mine.has(n) ? byName.get(n)?.make.find((p) => p.m.some(([k]) => k === via)) : null;
    return a + (prev ? needOf(prev, via, depth + 1) : 0);
  }, 0);
  const out = [];
  for (const x of items) {
    if (EXTRA.has(x.s) || ODD.test(x.n) || (x.s === 'oh' && !(doll?.left?.owned && doll.left.slot === 'oh'))) continue;
    const now = cur(x);
    if (now ? x.score <= now.score : x.t < floor(x)) continue;
    const c = ch.get(norm(x.n));
    if (c && c.p < 1) { out.push({ it: x, now, p: c.p, kills: 1 / c.p }); continue; }
    for (const r of x.make) {
      const part = (r.m || []).map(([n, q]) => ({ n, q, c: ch.get(norm(n)) })).find((y) => y.c && y.c.p < 1 && rare.has(norm(y.n)));
      if (!part) continue;
      const need = needOf(r, part.n);
      const rest = r.m.filter(([n]) => n !== part.n && !necroPiece(n));
      const mats = rest.reduce((a, [n, q]) => a + (price(n) ?? 0) * q, 0);
      out.push({ it: x, now, via: part.n, need, p: part.c.p, kills: need / (part.c.p * Math.max(1, part.c.q)), mats, skills: r.sk });
      break;
    }
  }
  if (!out.length) return null;
  // Eerst een hele set van één tier, anders de beste losse stukken
  const tiers = new Map();
  for (const u of out.filter((y) => ARMOUR_SLOTS.includes(y.it.s))) { const k = `${u.it.t}|${u.via || ''}|${necroPiece(u.it.n)?.line || ''}`; if (!tiers.has(k)) tiers.set(k, []); if (!tiers.get(k).some((y) => y.it.s === u.it.s)) tiers.get(k).push(u); }
  // Een set die je nu kunt dragen gaat voor, dan die met meer schade, dan de dichtstbijzijnde stap (maken) of de hoogste tier (drops)
  const can = (l) => (l.every((u) => !u.it.missing.length) ? 1 : 0);
  const dmg = (l) => (l.some((u) => u.it.bonus > 0) ? 1 : 0);
  const step = (l) => (l[0].via || !can(l) ? -l[0].it.t : l[0].it.t);
  const set = [...tiers.values()].filter((l) => l.length >= 3).sort((a, b) => can(b) - can(a) || dmg(b) - dmg(a) || step(b) - step(a) || b.length - a.length)[0];
  const order = (l) => [...l].sort((a, b) => ARMOUR_SLOTS.indexOf(a.it.s) - ARMOUR_SLOTS.indexOf(b.it.s));
  const list = set ? order(set) : [...out].sort((a, b) => b.it.score - a.it.score).filter((u, i, all) => all.findIndex((y) => y.it.s === u.it.s) === i).slice(0, 5);
  const via = list.every((u) => u.via && u.via === list[0].via) ? list[0].via : null;
  const plates = via ? list.reduce((a, u) => a + u.need, 0) : null;
  const priced = list.every((u) => u.it.price != null);
  const total = priced ? list.reduce((a, u) => a + u.it.price, 0) : null;
  const all = via ? list.reduce((a, u) => a + u.kills, 0) : list.some((u) => u.via) ? null : killsForAll(list.map((u) => u.p));
  const first = 1 / Math.min(1, via ? list[0].p : list.reduce((a, u) => a + u.p, 0));
  const missing = [...new Map(list.flatMap((u) => u.it.missing).map((m) => [m.quest || m.skill, m])).entries()].map(([k]) => list.flatMap((u) => u.it.missing).filter((m) => (m.quest || m.skill) === k).sort((a, b) => (b.level || 0) - (a.level || 0))[0]);
  const np = necroPiece(list[0].it.n);
  const unlock = np ? unlockOf(np.line, np.tier) : null;
  return {
    set: !!set, tier: list[0].it.t, list, via, plates, total, all, first, missing, unlock,
    mats: via ? list.reduce((a, u) => a + (u.mats || 0), 0) : null,
    thin: priced && list.some((u) => { const r = row(u.it.n); return !r || r.rel !== 'ok'; }),
    // In hoeveel kills verdien je de aankoop met wat hij gemiddeld dropt?
    buyKills: total != null && ev > 0 ? total / ev : null,
  };
}

// ---------- collection log ----------
export const collId = (key, item) => `${logKey(key)}:${item}`;
const bare = (s) => norm(s).replace(/^(?:pair|set) of /, '');
// Drops uit je Adventurer's Log die bij een collection log horen → Set van collId
export function collFromLog(stored, bosses, prep) {
  const found = new Set();
  const by = new Map();
  for (const b of bosses) for (const [n, via] of prep?.[b.key]?.log || []) for (const k of [n, via].filter(Boolean).map(bare)) { if (!by.has(k)) by.set(k, []); by.get(k).push({ b, n }); }
  for (const e of stored || []) {
    if (kindOf(e) !== 'drop') continue;
    const it = dropItem(e);
    const hits = it ? by.get(bare(it)) : null;
    if (!hits) continue;
    const t = norm(`${e.details}`);
    const named = hits.filter(({ b }) => [b.n, b.s, b.page, ...(b.al || []), ...(BOSS_PREP[b.key]?.mon || []), ...(MINIONS[b.key] || [])].filter(Boolean).some((n) => t.includes(norm(n))));
    const logs = new Set(hits.map(({ b }) => logKey(b.key)));
    for (const h of named.length ? named : logs.size === 1 ? hits : []) found.add(collId(h.b.key, h.n));
  }
  return found;
}
// others: [{ b, drops, kills }] van bosses met hetzelfde log (de drie Dagannoth Kings)
export function collectionOf({ b, prep, drops, manual = new Set(), auto = new Set(), kills: own = 0, others = [] }) {
  const maps = [{ ch: chanceMap(drops), kills: own }, ...others.map((o) => ({ ch: chanceMap(o.drops), kills: o.kills || 0, from: bossName(o.b) }))];
  const items = (prep?.log || []).map(([n, via, , pet]) => {
    const id = collId(b.key, n);
    const hit = maps.map((m) => ({ ...m, c: m.ch.get(norm(via || n)) || m.ch.get(norm(n)) })).find((m) => m.c);
    const c = hit?.c || null, kills = hit?.kills || 0;
    const p = c?.p || null, k = p ? kills95(p) : null;
    return { id, n, via: via || null, from: hit?.from || null, pet: b.o ? !!pet : !!via || /\(pet\)$/.test(n), p, k95: k, prog: k ? Math.min(1, kills / k) : null, found: manual.has(id) || auto.has(id), auto: auto.has(id) };
  });
  return { items, found: items.filter((i) => i.found).length, total: items.length };
}
// Zonder "(pet)" erachter
export const collName = (n) => n.replace(/ \((?:pet|override|incomplete)\)$/, '');
// De drie Dagannoth Kings delen één log: voor de wand één tegel per log
export const uniqueLogs = (list) => list.filter((x, i) => list.findIndex((y) => logKey(y.b.key) === logKey(x.b.key)) === i);
