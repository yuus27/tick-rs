// Rekenfuncties van tick. voor de AI-koppeling (MCP). Dezelfde code als in de app zelf,
// gebundeld voor Node met een virtuele DOM (happy-dom) in plaats van de browser.
import { Window } from 'happy-dom';
import { GAMES } from '../../web/src/lib/games.js';
import { questList, myQuestPoints, playerQuestPoints, questStatus } from '../../web/src/lib/wiki.js';
import { loadAllDiaries, judgeDiaries } from '../../web/src/lib/diaries.js';
import { GUIDES, loadGuide, judgeSteps } from '../../web/src/lib/pathway.js';
import { loadMethods } from '../../web/src/lib/intel.js';
import { judgeMethod, methodDetails, pool } from '../../web/src/lib/mmg.js';
import { buildItems } from '../../web/src/lib/market.js';
import { osrsCombat, rs3Combat } from '../../web/src/lib/xp.js';
import { prices, storeGet, wikiApi, getJSON } from './node-api.js';
import { necroOverview, missingText, NECRO_LINE_KEYS } from '../../web/src/lib/rs3necro.js';
import { inkCalc, INKS_PER_HOUR, activeLimits } from '../../web/src/lib/rs3ink.js';
import { slayerCompare, missingLabel, SLAYER_MASTERS, DEFAULT_MASTER, DEFAULT_SKIP_COST } from '../../web/src/lib/rs3slayer.js';
import { rs3Data, gePrice, recipeCost, usagePerHour, methodsFor, cheapestPath, perItem, researchFactor, usable } from '../../web/src/lib/rs3cost.js';
import { enrichGear, gearPlan, gearUpkeep, GEAR_SLOTS } from '../../web/src/lib/rs3gear.js';
import { forgingPlan } from '../../web/src/lib/rs3smith.js';
import { parseSteps, stepsFromPath } from '../../web/src/lib/goals.js';
export { parseSteps };
import { restoreMap, bestHotspots, restoreList, collectionsFor } from '../../web/src/lib/rs3arch.js';
import { judgeAch } from '../../web/src/lib/rs3ach.js';
import { searchClues, parseCoords, coordToTile, fmtCoords } from '../../web/src/lib/clues.js';
import { timeline, compare, records, wealthBetween, goalsBetween, dropsBetween, threeWay } from '../../web/src/lib/progress.js';
import { kindOf, dropItem, killTally } from '../../web/src/lib/advlog.js';
import { snapshot, diff as sessionDiff } from '../../web/src/lib/session.js';
import { loadPriceBook, priceOf } from '../../web/src/lib/pricebook.js';
import { xpFor, levelFor } from '../../web/src/lib/xp.js';
import { skillMax } from '../../web/src/lib/games.js';

const win = new Window();
globalThis.DOMParser = win.DOMParser;
globalThis.CSS = globalThis.CSS || { escape: (s) => String(s).replace(/["\\\]]/g, '\\$&') };

const unwrap = (r) => (r && typeof r === 'object' && 'data' in r ? r.data : r);
const levelsOf = (player) => Object.fromEntries((player?.skills || []).map((s) => [s.name, s.level]));
const combatOf = (game, lv) => (game === 'osrs' ? osrsCombat(lv) : rs3Combat(lv));

export { GAMES, GUIDES, questStatus };

// Quest points: RuneMetrics (RS3) als die er is, anders opgeteld uit de questlijst + WikiSync
export async function questPointsOf(game, player) {
  if (player?.questPoints != null) return player.questPoints;
  if (!player?.quests) return null;
  return playerQuestPoints(player, await questList(game), player.quests);
}

// ---------- money-making ----------
export async function moneyMaking(game, player, { members = null, limit = 10, includeStretch = true } = {}) {
  const cfg = GAMES[game];
  const levels = levelsOf(player);
  const questMap = player?.quests || {};
  const { methods } = await loadMethods(game, cfg);
  const candidates = [...new Set(methods
    .filter((m) => m.title && m.profit > 0 && !m.structured)
    .filter((m) => { const st = judgeMethod(m, null, levels, questMap).status; return st !== 'locked' && st !== 'far'; })
    .sort((a, b) => b.profit - a.profit)
    .map((m) => m.title))].slice(0, 50);
  const res = await pool(candidates, 4, (t) => methodDetails(game, t));
  const det = Object.fromEntries(candidates.map((t, i) => [t, res[i]]));
  const judged = methods.map((m) => judgeMethod(m, det[m.title], levels, questMap))
    .filter((m) => m.profit > 0)
    .filter((m) => members == null || m.members == null || m.members === members);
  const pick = (st) => judged.filter((m) => st.includes(m.status)).sort((a, b) => b.profit - a.profit);
  const fmt = (m) => ({
    method: m.name,
    wikiPage: m.title,
    profitPerHour: m.profit,
    status: m.status,
    members: m.members,
    category: m.category,
    intensity: m.intensity || undefined,
    missingRecommended: (m.missRec || []).map((s) => `${s.skill} ${s.level} (you: ${s.cur})`),
    missingRecommendedQuests: m.missRecQuests?.length ? m.missRecQuests : undefined,
  });
  return {
    note: 'status "ok" = you meet the required and recommended levels/quests; "stretch" = requirements met but a few recommended levels short; "unverified" = requirements could not be read from the wiki.',
    canDoNow: pick(['ok']).slice(0, limit).map(fmt),
    almost: includeStretch ? pick(['stretch']).slice(0, Math.ceil(limit / 2)).map(fmt) : undefined,
    unverified: pick(['unverified']).slice(0, 5).map(fmt),
    source: `${cfg.wikiBase}/w/Money_making_guide`,
  };
}

// ---------- achievement diaries (OSRS) ----------
export async function diaryTasks(game, player, { status = 'ready', region = null, limit = 25 } = {}) {
  if (game !== 'osrs') throw new Error('Achievement diaries zijn alleen voor OSRS.');
  const levels = levelsOf(player);
  const questMap = player?.quests || {};
  const [data, list] = await Promise.all([loadAllDiaries(game), questList(game)]);
  const judged = judgeDiaries(data, player?.diaries || {}, levels, questMap, myQuestPoints(list, questMap), osrsCombat(levels));
  const regions = judged.filter((r) => !region || r.region.toLowerCase().includes(String(region).toLowerCase()));
  const tasks = regions.flatMap((r) => Object.values(r.tiers).flat())
    .filter((t) => (status === 'all_open' ? t.status !== 'done' : t.status === status))
    .slice(0, limit)
    .map((t) => ({
      region: t.region, tier: t.tier, task: t.text, status: t.status,
      missingSkills: t.missSk?.length ? t.missSk.map((s) => `${s.skill} ${s.level} (you: ${s.cur}${s.boostable ? ', boostable' : ''})`) : undefined,
      missingQuests: t.missQ?.length ? t.missQ : undefined,
    }));
  const progress = regions.map((r) => ({ region: r.region, ...Object.fromEntries(Object.entries(r.counts).map(([tier, c]) => [tier, `${c.done}/${c.total}${c.complete ? ' (claimed)' : ''}`])) }));
  return { note: '"ready" = you meet all requirements now; "near" = a few (boostable) levels short.', tasks, progress };
}

// ---------- stappenplan ----------
export async function pathwayNext(game, player, { guide = null, count = 5 } = {}) {
  const guides = GUIDES[game] || [];
  const settings = (await storeGet('settings')) || {};
  const gid = guide && guides.some((g) => g.id === guide) ? guide : settings.pathGuide?.[game] || guides[0]?.id;
  const g = guides.find((x) => x.id === gid);
  if (!g) throw new Error('Geen stappengids voor dit spel.');
  // Vinkjes per account: "osrs:naam|gids" (oude opslag: alleen de gids)
  const name = String((game === 'osrs' ? settings.osrsName : settings.rs3Name) || '').trim().toLowerCase();
  const allManual = (await storeGet('pathway')) || {};
  const manual = allManual[`${game}:${name}|${gid}`] || allManual[gid] || {};
  const steps = await loadGuide(game, g);
  const j = judgeSteps(steps, { levels: levelsOf(player), questMap: player?.quests || {}, manual });
  const iron = settings.acct?.[game]?.iron ?? player?.ironman ?? false;
  const hideGE = settings.pathHideGE ?? !iron;
  const done = new Set(['done', 'likely']);
  const open = j.steps.filter((s, i) => i > j.front && !done.has(s.status) && !(hideGE && s.gather));
  const fmt = (s) => ({
    step_id: s.id, step: s.n, section: s.section, activity: s.text.length > 600 ? s.text.slice(0, 600) + '…' : s.text,
    missingQuests: s.qMiss?.length ? s.qMiss : undefined,
    missingLevels: s.lMiss?.length ? s.lMiss.map((l) => `${l.skill} ${l.level} (you: ${l.cur})`) : undefined,
  });
  return {
    guide: { id: g.id, title: g.title, by: g.by, pages: g.pages.map((p) => `${GAMES[game].wikiBase}/w/${encodeURIComponent(p.replace(/ /g, '_'))}`) },
    otherGuides: guides.filter((x) => x.id !== g.id).map((x) => ({ id: x.id, title: x.title })),
    progress: `${j.doneish}/${j.total} steps done (${Math.round((j.doneish / (j.total || 1)) * 100)}%)`,
    next: open.slice(0, count).map(fmt),
    missedEarlier: j.missed.slice(0, 5).map(fmt),
    note: 'Steps are auto-checked from quests and levels; steps without a quest or level are assumed done when they lie before your current position.',
  };
}

// ---------- GE-prijzen ----------
// Itemnaam → GE-item. Eerst exact, dan via de wiki (redirects zoals "Rune bar" → "Runite bar"), dan op losse woorden.
// Staat de wikipagina er wel maar het item niet in de prijsdata, dan is het (meestal) niet verhandelbaar.
const TINY_MARGIN = 10; // gp per stuk: daaronder zegt ROI weinig
export async function gePrices(game, names = []) {
  const [m, l, h] = await Promise.all([
    prices(game, 'mapping', {}, 6 * 3600e3),
    prices(game, 'latest', {}, 55e3),
    prices(game, '1h', {}, 5 * 60e3).catch(() => null),
  ]);
  const settings = (await storeGet('settings')) || {};
  const items = buildItems(game, unwrap(m) || [], unwrap(l) || {}, unwrap(h) || {}, settings);
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const byNorm = new Map(items.map((i) => [norm(i.name), i]));
  const exact = (q) => byNorm.get(norm(q));
  const words = (q) => {
    const ws = String(q).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1);
    if (!ws.length) return null;
    return items.filter((i) => { const n = i.name.toLowerCase(); return ws.every((w) => n.includes(w)); }).sort((a, b) => (b.vol || 0) - (a.vol || 0))[0] || null;
  };
  const pageTitle = async (q) => {
    try {
      const r = await wikiApi(game, { action: 'query', titles: String(q).slice(0, 200), redirects: '1' }, 24 * 3600e3);
      return (r?.query?.pages || []).find((p) => !p.missing && !p.invalid)?.title || null;
    } catch { return null; }
  };
  const searchTitle = async (q) => {
    try { return (await wikiApi(game, { action: 'opensearch', search: String(q).slice(0, 200), limit: '1' }, 24 * 3600e3))?.[1]?.[0] || null; } catch { return null; }
  };
  const out = [];
  for (const q of names.slice(0, 25)) {
    let it = exact(q);
    let via = null;
    let page = null;
    if (!it) { // wiki-redirect, bv. "Rune bar" → "Runite bar"
      page = await pageTitle(q);
      if (page && (it = exact(page) || exact(page.replace(/\s*\(.*\)\s*$/, '')))) via = page;
    }
    if (!it) it = words(q); // losse woorden, bv. "nature" → Nature rune
    if (!it) { // laatste poging: zoekfunctie van de wiki, alleen als die precies op een GE-item uitkomt
      const t = await searchTitle(q);
      if (t && (it = exact(t))) via = t;
    }
    if (!it) {
      out.push(page
        ? { query: q, found: false, wikiPage: page, note: 'This page exists on the wiki but has no Grand Exchange price: the item is most likely not tradeable on the GE (e.g. made by combining items, or untradeable). Check its components on the wiki page.' }
        : { query: q, found: false, note: 'No item with this name. Try search_wiki to find the exact item name.' });
      continue;
    }
    const cap = Math.min(it.limit || Infinity, Math.max(0, Math.round((it.vol || 0) * 4)));
    const tiny = it.margin != null && Math.abs(it.margin) < TINY_MARGIN;
    out.push({
      query: q, item: it.name, id: it.id, members: it.members,
      ...(via && norm(via) !== norm(q) ? { matchedVia: `wiki: "${q}" is "${via}"` } : norm(it.name) !== norm(q) ? { matchedVia: `name contains "${q}"` } : {}),
      instantBuy: it.high, instantSell: it.low,
      geTax: it.tax, marginAfterTax: it.margin, roiPct: it.roi != null ? Math.round(it.roi * 100) / 100 : null,
      buyLimit: it.limit, volumeLastHour: it.vol,
      maxProfitPerBuyLimit: it.margin != null && Number.isFinite(cap) ? it.margin * cap : null,
      highAlch: it.highalch,
      lastTradeMinutesAgo: Number.isFinite(it.age) && it.age < 1e8 ? Math.round(it.age / 60) : null,
      reliability: it.rel, ...(it.relWhy?.length ? { reliabilityReason: it.relWhy.join('; ') } : {}),
      realisticSellPrice: it.realSell,
      ...(tiny ? { warning: `Tiny margin (${it.margin} gp per item): the ROI percentage looks high but is meaningless here. Judge by maxProfitPerBuyLimit instead.` } : {}),
    });
  }
  return {
    note: 'maxProfitPerBuyLimit = margin after tax × what you can realistically buy in one 4-hour buy-limit window (buy limit, capped by ~4h of volume). Use it, not ROI, to compare flips: a 1 gp margin is 100% ROI on a 1 gp item. reliability: "onbetrouwbaar" = instant sell above instant buy (reversed spread), under 5 traded in the last hour, last trade over 120 minutes ago, or a spread over 25%; "laag" = under 25 per hour, older than 30 minutes or a spread over 10%. Do not advise instant-buying items marked onbetrouwbaar. realisticSellPrice = the lower of instant buy and instant sell, minus GE tax: what you can count on when selling.',
    prices: out,
  };
}

export { combatOf, levelsOf, snapshot, sessionDiff };

// ======================================================================
// RS3-gereedschap en je eigen voortgang (zelfde rekenwerk als de pagina's in tick.)
// ======================================================================
const r0 = (v) => (v == null ? null : Math.round(v));
// Account-context: instellingen, accountsleutel, quests (WikiSync of je handmatige lijst) en levels
async function ctxOf(game, player) {
  const settings = (await storeGet('settings')) || {};
  const rsn = String((game === 'osrs' ? settings.osrsName : settings.rs3Name) || '').trim();
  const akey = `${game}:${rsn.toLowerCase()}`;
  let questMap = player?.quests || null;
  if (!questMap) questMap = ((await storeGet('quests')) || {})[rsn ? akey : game] || {};
  return { settings, rsn, akey, questMap, levels: levelsOf(player) };
}

// ---------- gear-advies ----------
const SLOT_NAMES = { '2h': 'two-handed', mh: 'main-hand', ohw: 'off-hand weapon', oh: 'shield/defender', head: 'head', torso: 'body', legs: 'legs', hands: 'hands', feet: 'feet', back: 'cape', ring: 'ring', ammo: 'ammo' };
export async function rs3GearAdvice(player, { style = null, armour = null, sources = null, canOnly = null, slots = null } = {}) {
  const ctx = await ctxOf('rs3', player);
  const saved = ((await storeGet('gear')) || {}).rs3 || {};
  const st = ['melee', 'ranged', 'magic', 'necromancy'].includes(style) ? style : ['melee', 'ranged', 'magic', 'necromancy'].includes(saved.style) ? saved.style : 'melee';
  const ar = ['power', 'tank', 'hybrid'].includes(armour) ? armour : ['power', 'tank', 'hybrid'].includes(saved.armour) ? saved.armour : 'power';
  const srcOn = { ge: true, make: true, drop: true, shop: true, quest: true, ...(saved.src || {}) };
  if (Array.isArray(sources) && sources.length) for (const k of Object.keys(srcOn)) srcOn[k] = sources.includes(k);
  const only = typeof canOnly === 'boolean' ? canOnly : !!saved.canOnly;
  const [d, book] = await Promise.all([rs3Data('gear'), loadPriceBook('rs3')]);
  const inv = ctx.levels.Invention || 1;
  const enriched = enrichGear(d, {
    style: st, armour: ar, srcOn, canOnly: only, levels: ctx.levels,
    questDone: (q) => questStatus(ctx.questMap, q) === 'done',
    price: (n) => gePrice(book, n), cost: (r) => recipeCost(r, book), upkeep: (u) => usagePerHour(u, book, { inv }),
  });
  const plan = gearPlan(enriched);
  const up = gearUpkeep(plan);
  const fmt = (x) => (!x ? null : {
    item: x.n, tier: x.t, damage: x.d > 0 ? r0(x.d) : undefined, bonus: x.bonus || undefined,
    requirements: x.req.map((r) => `${r.level} ${r.skill} (you: ${ctx.levels[r.skill] || 1})`),
    questsNeeded: x.questsNeeded.length ? x.questsNeeded.map((q) => `${q.q}${q.done ? ' (done)' : ' (not done)'}`) : undefined,
    canWearNow: !x.missing.length,
    sources: Object.keys(x.src).filter((k) => x.src[k]),
    cheapest: x.cost != null ? { gp: r0(x.cost), how: x.costHow || 'GE' } : undefined,
    gePrice: x.price ?? undefined,
    make: x.make.length ? x.make.slice(0, 2).map((r) => ({ skills: r.sk.map(([s2, l]) => `${l} ${s2}`), facility: r.f || undefined, materials: r.m.map(([n, q]) => `${q}x ${n}`), materialCost: r0(r.cost) })) : undefined,
    droppedBy: x.drops.length ? x.drops.slice(0, 5).map((dr) => `${dr.m}${dr.r ? ` (${dr.r})` : ''}`) : undefined,
    shops: x.shops.length ? x.shops.slice(0, 3).map((s2) => `${s2.w}: ${s2.p} ${s2.c}`) : undefined,
    questReward: x.quests.length ? x.quests : undefined,
    upkeepPerHour: x.upkeep ? { gp: r0(x.upkeep.gp), how: x.upkeep.how } : undefined,
    degrades: x.dg && !x.upkeep ? x.dg : undefined,
  });
  const want = Array.isArray(slots) && slots.length ? GEAR_SLOTS.filter((k) => slots.includes(k)) : GEAR_SLOTS;
  const out = want.filter((k) => plan[k]).map((k) => ({ slot: SLOT_NAMES[k], slotId: k, bestNow: fmt(plan[k].now), ...(plan[k].budget ? { budgetPick: fmt(plan[k].budget) } : {}), nextUpgrades: plan[k].ups.map(fmt) }));
  // Je PvM-set (zelf gekozen op de PvM-pagina) en wat die per uur kost
  const pvm = (saved.pvmSet || []).map((n) => { const c = usagePerHour(d.usage[n], book, { inv }); return { item: n, upkeepPerHour: c?.gp ? r0(c.gp) : 0, how: c?.how }; });
  return {
    style: st, armour: ar, sourcesOn: Object.keys(srcOn).filter((k) => srcOn[k]), onlyWhatICanMake: only,
    weapons: up.two != null || up.dual != null ? `best now: ${up.useTwo ? 'two-handed' : 'dual-wield'} (2h damage ${r0(up.two) ?? '–'}, dual ${r0(up.dual) ?? '–'})` : undefined,
    currentSetUpkeepPerHour: up.upkeep ? { gp: r0(up.upkeep.gp), items: up.upkeep.parts } : 0,
    slots: out,
    pvmSet: pvm.length ? { items: pvm, totalPerHour: pvm.reduce((a, x) => a + x.upkeepPerHour, 0) } : undefined,
    note: '"bestNow" = the best item for this slot you can wear now (levels and quests). "budgetPick" = nearly as good (at most 10 tiers lower) for less than half the price, when bestNow is expensive. "nextUpgrades" = up to three tiers above it, the cheapest per tier. Costs: GE price, coin shop or materials at GE price, whichever is cheapest among the enabled sources. Upkeep per hour uses the wiki\'s Module:UsageCost (average fight, 1,800 charges/hour; divine charges with the research for the user\'s Invention level). Settings default to what the user picked on tick.\'s Gear page.',
    source: 'RuneScape Wiki (infobox_bonuses, recipe, dropsline, storeline, quest_rewards, usage_cost), GE prices',
  };
}

// ---------- kosten per XP ----------
export async function rs3XpCost(player, { skill, toLevel = null, onlyNow = true, limit = 10 } = {}) {
  const ctx = await ctxOf('rs3', player);
  const [rec, book] = await Promise.all([rs3Data('recipes'), loadPriceBook('rs3')]);
  const skills = new Set();
  for (const r of rec.recipes || []) for (const [k, , x] of r.sk || []) if (x > 0) skills.add(k);
  const sk = [...skills].find((k) => k.toLowerCase() === String(skill || '').trim().toLowerCase());
  if (!sk) throw new Error(`Geen recepten voor "${skill}". Kies uit: ${[...skills].sort().join(', ')}.`);
  const me = (player?.skills || []).find((x) => x.name === sk);
  const cap = skillMax('rs3', sk);
  const curXp = me?.xp ?? 0;
  const curLvl = me?.level ?? 1;
  const to = Math.max(curLvl + 1, Math.min(cap, Number(toLevel) || Math.min(cap, curLvl < 99 ? 99 : cap)));
  const methods = methodsFor(rec.recipes, sk, book);
  const path = cheapestPath(methods, { fromXp: curXp, fromLevel: Math.max(curLvl, levelFor(curXp, sk, cap)), toLevel: to, xpFor: (l) => xpFor(l, sk) });
  const m2 = (m) => ({ method: m.o, level: m.level, xpEach: m.xp, materials: m.m.map(([n, q]) => `${q}x ${n}`), facility: m.f || undefined, materialCost: r0(m.cost), productValue: m.sellable ? r0(m.value) : 'not tradeable', gpPerXp: Math.round(m.perXp * 100) / 100, ...(m.unreliable ? { unreliablePrice: (m.relWhy || []).join('; ') || true } : {}) });
  const fp = sk === 'Smithing' ? forgingPlan({ fromXp: curXp, fromLevel: Math.max(curLvl, levelFor(curXp, sk, cap)), toLevel: to, book, recipes: rec.recipes, xpFor: (l) => xpFor(l, sk) }) : null;
  return {
    skill: sk, from: { level: curLvl, xp: curXp }, toLevel: to, xpNeeded: Math.max(0, xpFor(to, sk) - curXp),
    cheapestPath: {
      totalGp: r0(path.total), meaning: path.total <= 0 ? 'you earn this much' : 'this costs you',
      steps: path.steps.map((s2) => ({ levels: `${s2.from}-${s2.to}`, method: s2.m.o, actions: s2.actions, gp: r0(s2.gp), gpPerXp: Math.round(s2.m.perXp * 100) / 100, ...(s2.m.valueNote ? { warning: s2.m.valueNote } : {}) })),
      blockedFromLevel: path.blocked || undefined,
      skippedUnreliablePrices: path.excluded || undefined,
    },
    ...(fp ? { forging: {
      note: 'Smithing by forging bars into armour (the wiki levelling sheets): per 10-level range the wiki\'s metal and upgrade, XP per bar = that range\'s XP divided by the bars the wiki lists (adamant ~170, rune ~240). Bars at instant-buy price; the item sold at the realistic sell price if it trades enough, otherwise at high alch.',
      segments: fp.segments.map((g) => ({ levels: `${g.from}-${g.to}`, metal: g.metal, xpPerBar: g.xpPerBar, bars: g.bars, barCost: r0(g.barCost), product: g.product, items: g.items, expectedProceeds: r0(g.proceeds), valuedAt: g.valueHow || undefined, netCost: r0(g.net), xpPerHourWiki: g.xph, hours: Math.round(g.hours * 10) / 10, warnings: g.warnings.length ? g.warnings : undefined })),
      totals: { bars: fp.bars, barCost: r0(fp.cost) ?? 'unknown', proceeds: r0(fp.proceeds) ?? 'unknown', netCost: r0(fp.net) ?? 'unknown', hours: Math.round(fp.hours * 10) / 10 },
      below30: fp.note || undefined, source: fp.source,
    } } : {}),
    cheapestMethods: (() => { const now = methods.filter((m) => !onlyNow || m.level <= curLvl); const ok = new Set(usable(methods.filter((m) => m.level <= curLvl))); return now.slice(0, Math.max(1, Math.min(30, limit))).map((m) => ({ ...m2(m), ...(m.level <= curLvl && !ok.has(m) ? { tooLittleXp: true } : {}) })); })(),
    note: 'Products are valued at the realistic sell price (the lower of instant buy and instant sell, after tax). Methods whose product price is unreliable (see get_ge_prices reliability) are listed with unreliablePrice and skipped by the path; when the path would need to sell more than ~8 hours of trade volume, that product counts at high alch (or 0) and the step carries a warning. gpPerXp: positive = costs gp per XP, negative = you earn gp. tooLittleXp = so little XP per action compared to the typical method at this level that the path skips it (often a GE-price quirk, not real training). Materials at GE price (also ones you could gather yourself); the product is valued at its GE price. Time per hour is not included. Only recipes whose materials are all on the GE. The user can save this plan as a goal on tick.\'s Tools page ("Als doel opslaan"); with write access, add_goal adds the goal.',
    source: 'RuneScape Wiki (recipe bucket), GE prices',
  };
}

// ---------- een doel met plan: de goedkoopste route als afvinkbare stappen ----------
export async function rs3GoalPlan(player, { skill, toLevel }) {
  const [rec, book] = await Promise.all([rs3Data('recipes'), loadPriceBook('rs3')]);
  const me = (player?.skills || []).find((x) => x.name === skill);
  const cap = skillMax('rs3', skill);
  const curXp = me?.xp ?? 0;
  const curLvl = me?.level ?? 1;
  const methods = methodsFor(rec.recipes, skill, book);
  if (!methods.length) return null;
  const path = cheapestPath(methods, { fromXp: curXp, fromLevel: Math.max(curLvl, levelFor(curXp, skill, cap)), toLevel, xpFor: (l) => xpFor(l, skill) });
  return {
    plan: { gp: Math.round(path.total), steps: path.steps.map((st) => ({ o: st.m.o, from: st.from, to: st.to, actions: st.actions, gp: Math.round(st.gp) })) },
    steps: stepsFromPath(skill, path),
  };
}

// ---------- Invention: goedkoopste onderdeel ----------
export async function rs3Invention(player, { component = null, limit = 10 } = {}) {
  const lv = levelsOf(player);
  const inv = lv.Invention || 1;
  const [data, book] = await Promise.all([rs3Data('disassembly'), loadPriceBook('rs3')]);
  const all = new Set();
  for (const d of data.items) for (const k of Object.keys(d.w || {})) all.add(k);
  const mats = [...all].sort();
  const norm = (x) => String(x || '').toLowerCase().replace(/s$/, '').trim();
  const pick = mats.find((m) => norm(m) === norm(component)) || mats.find((m) => norm(m).includes(norm(component)));
  if (!component || !pick) return { note: component ? `Unknown component "${component}". Pick one from the list.` : 'Pass a component name.', components: mats };
  const rows = [];
  for (const d of data.items) {
    const each = perItem(d, pick, inv);
    if (!(each > 0)) continue;
    const price = gePrice(book, d.n);
    if (price == null) continue;
    const lim = book.byName[d.n.toLowerCase()]?.limit ?? null;
    rows.push({ item: d.n, perItem: Math.round(each * 1000) / 1000, gePrice: price, gpPerComponent: r0(price / each), junkPct: Math.round(Math.min(100, (d.j || 0) * researchFactor(inv)) * 10) / 10, per4hBuyLimit: lim ? Math.floor(lim * each) : null, itemLevel: d.l, xp: d.x });
  }
  rows.sort((a, b) => a.gpPerComponent - b.gpPerComponent);
  return {
    component: pick, inventionLevel: inv, junkFactor: researchFactor(inv),
    cheapest: rows.slice(0, Math.max(1, Math.min(40, limit))),
    note: 'perItem = expected components per item disassembled (components per disassembly × (1 − junk) × chance). per4hBuyLimit = components you can get within one GE buy limit. Special components with no fixed chance are not listed.',
    source: 'RuneScape Wiki (disassembly bucket), GE prices',
  };
}

// ---------- Archaeology ----------
export async function rs3Archaeology(player, { onlyMine = true, collections = 12 } = {}) {
  const ctx = await ctxOf('rs3', player);
  const lvl = ctx.levels.Archaeology || 1;
  const [arch, rec, book] = await Promise.all([rs3Data('arch'), rs3Data('recipes'), loadPriceBook('rs3')]);
  const restore = restoreMap(rec.recipes, (r) => recipeCost(r, book));
  const have = new Set(((await storeGet('rs3log')) || {})[ctx.akey]?.arch || []);
  const cols = collectionsFor(arch.collections, have, restore, lvl);
  return {
    archaeologyLevel: lvl,
    bestHotspots: bestHotspots(arch.hotspots, lvl, onlyMine).map((h) => ({ hotspot: h.n, digSite: h.d || h.s, level: h.l, xpPerDig: h.x, materials: h.mat.slice(0, 4) })),
    restoring: restoreList(restore, lvl, onlyMine).map((r) => ({ artefact: r.o, level: r.l, xp: r0(r.x), materials: r.mats.map(([n, q]) => `${q}x ${n}`), materialCostGp: r.missing.length ? null : r0(r.cost) })),
    collections: {
      artefactsTicked: have.size,
      note: have.size ? 'Progress is what the user ticked off on tick.\'s Archaeology page.' : 'The user has not ticked off any artefacts in tick. yet, so every collection shows as empty.',
      open: cols.filter((c) => !c.done).slice(0, Math.max(1, Math.min(40, collections))).map((c) => ({ collection: c.n, collector: c.by, level: c.l, inReach: c.reach, have: c.a.length - c.missing.length, of: c.a.length, missing: c.missing, restoreCostGp: r0(c.cost) || undefined, reward: c.rw.length ? c.rw : undefined, chronotes: c.ch || undefined })),
      complete: cols.filter((c) => c.done).map((c) => c.n),
    },
    note: 'xpPerDig from the wiki; mattock and outfit also matter. Materials at GE price; the ones you dig up yourself cost nothing.',
    source: 'RuneScape Wiki (excavation hotspots, artefacts, collections, restoration recipes), GE prices',
  };
}

// ---------- clue-hulp ----------
export async function rs3Clue({ text, type = '', difficulty = '', limit = 5 } = {}) {
  const data = await rs3Data('clues');
  const hits = searchClues(data.clues, text, { type: type || '', diff: difficulty || '' }).slice(0, Math.max(1, Math.min(15, limit)));
  return {
    matches: hits.map((c) => ({ clue: c.c, type: c.ty, difficulty: c.d, solution: c.so || undefined, location: c.lo || c.lt || undefined, requirements: c.rq || undefined, travel: c.tv || undefined, coordinates: c.x != null ? { x: c.x, y: c.y, plane: c.p, mapId: c.m } : undefined, area: c.ti || undefined })),
    ...(() => { const co = parseCoords(text); if (!co || hits.length) return {}; const t = coordToTile(co); return { computed: { coordinates: fmtCoords(co), x: t.x, y: t.y, plane: 0, mapId: 28, note: 'Not in the wiki clue list; tile computed with the sextant formula (origin 2440,3161; 1.875 tiles per minute), which matches all 71 known coordinate clues.' } }; })(),
    note: hits.length ? 'Anagrams also match on the same letters in another order. Coordinates (e.g. "05 37 N 31 15 E") match on the exact spot. For map, compass and scan clues the user has dedicated tools on tick.\'s Clue-hulp page (map gallery, compass triangulation from lodestones, scan distance filter).' : 'No match. Try fewer or other words from the clue, or the anagram text exactly. For map, compass and scan clues, point the user to tick.\'s Clue-hulp page.',
    source: 'RuneScape Wiki (clue bucket)',
  };
}

// ---------- RS3 achievements ----------
export async function rs3Achievements(player, { status = 'ready', category = null, query = null, limit = 25 } = {}) {
  const ctx = await ctxOf('rs3', player);
  const data = await rs3Data('ach');
  const log = ((await storeGet('rs3log')) || {})[ctx.akey] || {};
  const judged = judgeAch(data.achievements, { levels: ctx.levels, quest: (t) => questStatus(ctx.questMap, t), done: new Set(log.achDone || []), syncedIds: player?.achIds || null });
  const cats = new Map();
  for (const a of judged) {
    const c = cats.get(a.c1) || { category: a.c1, total: 0, done: 0, readyNow: 0, runescore: 0, runescoreDone: 0 };
    c.total++; c.runescore += a.rs;
    if (a.status === 'done') { c.done++; c.runescoreDone += a.rs; } else if (a.status === 'ready') c.readyNow++;
    cats.set(a.c1, c);
  }
  const t = String(query || '').trim().toLowerCase();
  const cat = String(category || '').trim().toLowerCase();
  const req = (r) => (r.t === 's' ? `${r.l} ${r.n} (you: ${r.have})` : r.t === 'q' ? `quest ${r.n}${r.partial ? ' (started is enough)' : ''}${r.ok === false ? ' – not done' : r.ok ? ' – done' : ' – status unknown'}` : r.t === 'a' ? `achievement ${r.n}${r.ok === false ? ' – not done' : r.ok ? ' – done' : ''}` : `one of: ${r.alts.map(req).join(' | ')}`);
  const list = judged.filter((a) => (!cat || a.c1.toLowerCase().includes(cat) || a.c2.toLowerCase().includes(cat)) && (!t || `${a.n} ${a.d} ${a.c2}`.toLowerCase().includes(t)) && (status === 'all' || a.status === status || (status === 'open' && a.status !== 'done')))
    .sort((a, b) => (a.status === 'ready' ? 0 : 1) - (b.status === 'ready' ? 0 : 1) || (a.rq?.length ? 0 : 1) - (b.rq?.length ? 0 : 1) || a.gap - b.gap || a.rs - b.rs)
    .slice(0, Math.max(1, Math.min(100, limit)));
  return {
    progressSource: player?.achIds?.length ? 'WikiSync plus what the user ticked off in tick.' : 'Only what the user ticked off in tick. (Jagex does not share achievement progress; WikiSync rarely has RS3 data)',
    categories: [...cats.values()].sort((a, b) => b.total - a.total),
    achievements: list.map((a) => ({ name: a.n, category: [a.c1, a.c2].filter(Boolean).join(' > '), runescore: a.rs, status: a.status, members: a.mem ? true : undefined, description: a.d || undefined, requirements: a.rq?.length ? a.rq.map(req) : undefined, levelsShort: a.gap || undefined, ...(a.status === 'ready' && !a.rq?.length ? { checkable: false } : {}) })),
    note: 'status "ready" = all checkable requirements met. checkable:false = the wiki lists no requirements tick. can check (raids, bosses, collections), so ready only means "nothing known blocks it"; those are listed last. "locked" = something missing; levelsShort is a rough distance. With write access, tick_rs3_achievements marks one as done.',
    source: 'RuneScape Wiki (achievement buckets)',
  };
}

// ---------- activiteit (Adventurer's Log, RS3) ----------
export async function activityLog(game, { kind = 'all', days = 30, limit = 40 } = {}) {
  const settings = (await storeGet('settings')) || {};
  const rsn = String((game === 'osrs' ? settings.osrsName : settings.rs3Name) || '').trim();
  const log = ((await storeGet('advlog')) || {})[`${game}:${rsn.toLowerCase()}`];
  if (!Array.isArray(log) || !log.length) return { events: [], note: game === 'rs3' ? 'No Adventurer\'s Log saved yet. tick. stores the last 20 events each time it loads the player (RS3 members only; the profile must be public).' : 'The Adventurer\'s Log is RS3 only.' };
  const since = Date.now() - Math.max(1, Math.min(3650, days)) * 864e5;
  const inRange = log.filter((e) => Date.parse(e.date) >= since);
  const book = await loadPriceBook(game).catch(() => null);
  const ev = inRange.filter((e) => kind === 'all' || kindOf(e) === kind).slice(0, Math.max(1, Math.min(200, limit))).map((e) => {
    const k = kindOf(e);
    const it = k === 'drop' ? dropItem(e) : null;
    const p = it ? priceOf(book, it)?.price ?? null : null;
    return { at: e.date, kind: k, text: e.text, details: e.details && e.details !== e.text ? e.details : undefined, ...(p ? { valueGp: p } : {}) };
  });
  return {
    savedEvents: log.length, oldest: log[log.length - 1]?.date,
    events: ev,
    killsPerBoss: killTally(inRange).slice(0, 15).map((k) => ({ boss: k.name, kills: k.n, last: k.last })),
    note: 'Kills are counted from the log text, so only kills Jagex logged. Drop values at current GE price.',
  };
}

// ---------- progressie: dag / week / maand ----------
export async function progressCompare(game, player, { period = 'week' } = {}) {
  const ctx = await ctxOf(game, player);
  const [xphist, sessions, advlog, wealth, goals] = await Promise.all(['xphist', 'sessions', 'advlog', 'wealth', 'goals'].map((k) => storeGet(k)));
  const log = Array.isArray(advlog?.[ctx.akey]) ? advlog[ctx.akey] : null;
  const tl = timeline(xphist, game, ctx.rsn, player?.skills || [], Date.now(), log);
  if (!tl.length) return { note: 'tick. has no XP measurements for this account yet. It saves one every time it loads the player; the first comparison shows up after a day.' };
  const hist = [...(sessions?.history || []), ...(sessions?.active ? [{ ...sessions.active, end: Date.now() }] : [])].filter((h) => h.game === game);
  const kind = ['day', 'week', 'month'].includes(period) ? period : 'week';
  const c = compare(kind, { tl, game, log, sessions: hist });
  const now = Date.now();
  const w = wealth?.[ctx.akey];
  const mine = (goals || []).filter((g) => g.game === game && (!g.owner || g.owner === ctx.akey));
  const book = game === 'rs3' && log ? await loadPriceBook(game).catch(() => null) : null;
  const three = (fn) => threeWay(c.P, now, fn);
  const rec = records(tl);
  const iso = (t) => (t ? new Date(t).toISOString() : null);
  return {
    period: kind, current: { from: iso(c.P.cur), label: c.P.curName }, previous: { from: iso(c.P.prev), label: c.P.prevName },
    explain: 'Each metric has "now" (this period so far), "prevSameMoment" (the previous period up to the same point in time) and "prevFull" (the whole previous period).',
    xp: { now: c.cur, prevSameMoment: c.prevSoFar, prevFull: c.prev },
    levels: { now: c.levels.cur, prevSameMoment: c.levels.soFar, prevFull: c.levels.prev },
    quests: { now: c.quests.cur, prevSameMoment: c.quests.soFar, prevFull: c.quests.prev },
    playtimeMinutes: { now: Math.round((c.play.cur || 0) / 60e3), prevSameMoment: Math.round((c.play.soFar || 0) / 60e3), prevFull: Math.round((c.play.prev || 0) / 60e3) },
    netWorthChange: w?.hist?.length ? (({ cur, soFar, prev }) => ({ now: cur, prevSameMoment: soFar, prevFull: prev }))(three((a, b) => wealthBetween(w.hist, a, b))) : undefined,
    goalsReached: (({ cur, soFar, prev }) => ({ now: cur, prevSameMoment: soFar, prevFull: prev }))(three((a, b) => goalsBetween(mine, a, b))),
    drops: log ? (({ cur, soFar, prev }) => ({ now: cur, prevSameMoment: soFar, prevFull: prev }))(three((a, b) => dropsBetween(log, a, b, kindOf, dropItem, (n) => priceOf(book, n)?.price ?? null))) : undefined,
    xpPerSkill: c.perSkill.filter((s2) => s2.cur || s2.prev).slice(0, 12).map((s2) => ({ skill: s2.skill, now: s2.cur, prevFull: s2.prev })),
    records: rec ? { bestDay: rec.day ? { date: iso(rec.day.start), xp: rec.day.total } : undefined, bestWeek: rec.week ? { from: iso(rec.week.start), xp: rec.week.total } : undefined, bestMonth: rec.month ? { from: iso(rec.month.start), xp: rec.month.total } : undefined, longestStreakDays: rec.longest, currentStreakDays: rec.current } : undefined,
    catchUpSync: c.catchUp?.cur || c.catchUp?.prev ? Object.fromEntries(['cur', 'soFar', 'prev'].filter((k) => c.catchUp[k]).map((k) => [{ cur: 'now', soFar: 'prevSameMoment', prev: 'prevFull' }[k], { label: 'inclusief inhaal-synchronisatie', xp: c.catchUp[k].xp, notMeasuredFrom: iso(c.catchUp[k].since), until: iso(c.catchUp[k].until), skills: c.catchUp[k].skills }])) : undefined,
    note: [c.partialPrev ? 'tick. started measuring during the previous period, so it is incomplete.' : null, c.catchUp?.cur || c.catchUp?.prev ? 'catchUpSync: tick. did not measure for a while (the app was closed), so XP from that time landed in the period of the next measurement. Where the RS3 Adventurer\'s Log had level-ups from that time, tick. spread the XP over the right days; catchUpSync.xp is what could not be placed and may partly belong to an earlier period. Say so when you compare.' : null].filter(Boolean).join(' ') || undefined,
  };
}

// ---------- Necromancy-uitrusting (Kili) ----------
export async function rs3NecroGear(player, { line = null } = {}) {
  const ctx = await ctxOf('rs3', player);
  const [d, book, ach, all] = await Promise.all([rs3Data('gear'), loadPriceBook('rs3'), rs3Data('ach').catch(() => null), storeGet('rs3log')]);
  const log = (all || {})[ctx.akey] || {};
  const done = new Set(log.achDone || []);
  const ids = new Set(player?.achIds || []);
  if (ids.size && ach) for (const a of ach.achievements) if (a.id != null && ids.has(a.id)) done.add(a.n);
  const lines = necroOverview(d, {
    levels: ctx.levels,
    questDone: (q) => { const st = questStatus(ctx.questMap, q); return st == null ? null : st === 'done'; },
    taskDone: (t) => (done.has(t) ? true : null),
    crafted: new Set(log.necroCrafted || []),
    price: (n) => gePrice(book, n), cost: (r) => recipeCost(r, book),
  });
  const want = NECRO_LINE_KEYS.filter((k) => !line || k === line);
  const tier = (r) => (!r ? null : {
    tier: r.tier, status: { klaar: 'done (crafted and wearable)', maken: 'can craft now', controleren: 'levels ok; tick. cannot see the Kili task or quest (user can tick it off)', 'nog-niet': 'not yet' }[r.status],
    missing: r.missing.map(missingText),
    kiliTask: r.tasks.length ? r.tasks.map((t) => `${t.n}${t.done ? ' (done)' : ' (not ticked off)'}`).join(' or ') : undefined,
    quests: r.quests.length ? r.quests.map((q) => `${q.n} (${q.done ? 'done' : q.done === false ? 'not done' : 'unknown'})`) : undefined,
    upgradeMaterialsGp: r0(r.upgradeCost) ?? undefined, buyOnGeGp: r0(r.buyCost) ?? undefined,
    pieces: r.pieces.map((p) => ({ item: p.n, craftedByUser: p.crafted, wear: p.wear.map((w) => `${w.level} ${w.skill} (you: ${w.have})`), make: p.craft ? { skills: p.craft.skills.map((w) => `${w.level} ${w.skill} (you: ${w.have})`), facility: p.craft.facility || undefined, materials: [...(p.prev ? [`1x ${p.prev}`] : []), ...p.craft.materials.map(([n, q]) => `${q}x ${n}`)], materialsGp: r0(p.craft.cost) ?? undefined } : undefined, gePrice: p.price ?? undefined, tradeable: p.tradeable })),
  });
  return {
    necromancyLevel: ctx.levels.Necromancy ?? 1,
    lines: want.filter((k) => lines[k].rows.length).map((k) => {
      const L = lines[k];
      return { line: k, name: `${L.label} (${L.sub})`, current: L.now ? L.now.tier : null, next: tier(L.next), tiers: L.rows.map((r) => ({ tier: r.tier, status: r.status, upgradeMaterialsGp: r0(r.upgradeCost) ?? undefined, buyOnGeGp: r0(r.buyCost) ?? undefined })) };
    }),
    note: "Necromancy gear can only be worn after the player has crafted that piece once; tick. only knows that from what the user ticked off ('craftedByUser'). Kili's Knowledge tasks are achievements: 'not ticked off' means tick. does not know, not that it is missing. Upgrades: tier 20 needs the quest Kili Row, 30–60 Kili's Knowledge I–IV, 70–90 Kili's Knowledge V–VII (the (power) version for Deathdealer) plus The Spirit of War. upgradeMaterialsGp = materials on top of the previous tier piece, at GE prices.",
    source: 'RuneScape Wiki (gear and recipe buckets, Kili) + GE prices',
  };
}

// ---------- Ghostly ink ----------
export async function rs3GhostlyInk(player, { perHour = null } = {}) {
  const ctx = await ctxOf('rs3', player);
  const [book, rec, all] = await Promise.all([loadPriceBook('rs3'), rs3Data('recipes').catch(() => null), storeGet('rs3log')]);
  const log = (all || {})[ctx.akey] || {};
  const ph = Number(perHour) > 0 ? Number(perHour) : log.inkPerHour || INKS_PER_HOUR;
  const rows = inkCalc(book, { levels: ctx.levels, recipes: rec?.recipes || [], perHour: ph });
  const limits = Object.fromEntries((log.buys || []).map((b) => [b.item, book.byName[String(b.item).toLowerCase()]?.limit ?? null]));
  return {
    inksPerHour: ph,
    inks: rows.map((r) => ({ ink: r.n, necromancyLevel: r.level, canMake: r.can, xpEach: r.xp, materials: r.parts.map((p) => `${p.q}x ${p.n} (${p.price != null ? `${p.price} gp` : 'no price'})`), costEach: r.missing.length ? undefined : r0(r.cost), sellEach: r0(r.sell) ?? undefined, profitEach: r0(r.profit) ?? undefined, profitPerHour: r0(r.profitPerHour) ?? undefined, xpPerHour: r.xpPerHour, gpPerXp: r.gpPerXp != null ? Math.round(r.gpPerXp * 10) / 10 : undefined, inksPerBuyLimitWindow: r.limitInks ?? undefined, minutesOfWorkPerWindow: r.limitMinutes != null ? Math.round(r.limitMinutes) : undefined, priceReliability: r.rel || undefined })),
    buyLimitTimers: activeLimits(log.buys || [], limits).map((a) => ({ item: a.item, bought: a.used, left: a.left ?? undefined, freeAt: new Date(a.resetAt).toISOString() })),
    note: 'Materials at instant-buy price, ink at the realistic sell price (lowest of instant buy/sell, minus tax). gpPerXp negative = profit per XP. Necroplasm has a GE buy limit of 50,000 per 4 hours (2,500 inks). The wiki assumes up to 2,600 inks per hour (2 ticks each, including banking).',
    source: 'RuneScape Wiki (Making ghostly ink, recipes) + GE prices',
  };
}

// ---------- Slayer-taken ----------
export async function rs3SlayerTasks(player, { master = null, blocks = null, skips = null, limit = 40 } = {}) {
  const ctx = await ctxOf('rs3', player);
  const all = (await storeGet('rs3log')) || {};
  const cfg = all[ctx.akey]?.slayer || {};
  const m = SLAYER_MASTERS.find((x) => x.toLowerCase() === String(master || cfg.master || DEFAULT_MASTER).toLowerCase());
  if (!m) return { error: `Unknown Slayer master. Choose one of: ${SLAYER_MASTERS.join(', ')}` };
  const data = await getJSON(`/api/rs3/slayer/${encodeURIComponent(m)}`, 6 * 3600e3);
  const combat = player?.combat ?? combatOf('rs3', ctx.levels);
  const res = slayerCompare(data.tasks, {
    levels: ctx.levels, combat, questStatus: (t) => questStatus(ctx.questMap, t),
    blocks: Array.isArray(blocks) ? blocks : cfg.blocks || [], skips: Array.isArray(skips) ? skips : cfg.skips || [], xpKill: cfg.xp || {}, skipCost: cfg.skipCost ?? DEFAULT_SKIP_COST,
  });
  return {
    master: m, slayerLevel: ctx.levels.Slayer ?? 1, combatLevel: combat,
    averageSlayerXpPerTask: r0(res.avgXpPerTask), possibleTasks: res.poolSize, notYetAvailable: res.locked, uncertain: res.unknown,
    skipsPerCompletedTask: res.skipsPerTask != null ? Math.round(res.skipsPerTask * 100) / 100 : null, slayerPointsSpentOnSkipsPerTask: res.pointsPerTask != null ? r0(res.pointsPerTask) : null,
    bestToBlock: res.blockAdvice.map((b) => ({ task: b.n, chance: Math.round(b.p * 1000) / 10, xpPerTaskGain: r0(b.gain) })),
    belowHalfAverage: res.skipAdvice.map((b) => ({ task: b.n, chance: Math.round(b.p * 1000) / 10, xpPerTask: r0(b.xpTask) })),
    tasks: res.rows.slice(0, Math.max(1, Math.min(60, limit))).map((r) => ({ task: r.n, chancePct: Math.round(r.p * 1000) / 10, amount: r.amountRange, xpPerKill: r.xpKill, xpPerKillRange: r.xpRange, xpPerKillIsGuess: r.xpGuess || undefined, xpPerTask: r0(r.xpTask), available: r.eligible === true ? true : r.eligible === false ? false : 'unknown', missing: r.missing.length ? r.missing.map(missingLabel) : undefined, unknown: r.unknown.length ? r.unknown.map(missingLabel) : undefined, blocked: r.blocked || undefined, skip: r.skip || undefined })),
    note: "Chance = weight / total weight of tasks the user can get (not blocked). XP per kill is the lowest wiki variant unless the user filled in their own; xpPerKillIsGuess means the wiki range is wide. This is Slayer XP per task, not per hour, and ignores task streaks. Blocks/skips default to what the user set in tick. (PvM page).",
    source: data.source, sourceFrom: data.from,
  };
}
