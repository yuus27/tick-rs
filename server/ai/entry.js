// Rekenfuncties van tick. voor de AI-koppeling (MCP). Dezelfde code als in de app zelf,
// gebundeld voor Node met een virtuele DOM (happy-dom) in plaats van de browser.
import { lodesOf, lodePlan } from '../shared/lodestones.js';
import { bossRoute } from '../shared/bossroutes.js';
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
import { ownedBest, betterNow } from '../../web/src/lib/gearset.js';
import { enrichGear, gearPlan, gearUpkeep, GEAR_SLOTS, scoreOf } from '../../web/src/lib/rs3gear.js';
import { forgingPlan } from '../../web/src/lib/rs3smith.js';
import { parseSteps, stepsFromPath, editSteps } from '../../web/src/lib/goals.js';
export { parseSteps, editSteps };
import { restoreMap, bestHotspots, restoreList, collectionsFor } from '../../web/src/lib/rs3arch.js';
import { judgeAch } from '../../web/src/lib/rs3ach.js';
import { searchClues, parseCoords, coordToTile, fmtCoords } from '../../web/src/lib/clues.js';
import { timeline, compare, records, earnedBetween, countedBetween, goalsBetween, dropsBetween, threeWay } from '../../web/src/lib/progress.js';
import { kindOf, dropItem, killTally, mergeLog } from '../../web/src/lib/advlog.js';
import { snapshot, diff as sessionDiff } from '../../web/src/lib/session.js';
import { loadPriceBook, priceOf } from '../../web/src/lib/pricebook.js';
import { xpFor, levelFor } from '../../web/src/lib/xp.js';
import { skillMax } from '../../web/src/lib/games.js';

import { questPlanFor, bossPlanFor } from '../../web/src/lib/rs3plans.js';
import { bossName, bossValue, RS3_BOSSES, BOSS_TIERS } from '../../web/src/lib/bosses.js';
import { wealthNow } from '../../web/src/lib/wealth.js';
import { addReal, loadTables, methodOk, worth, gpOf } from '../../web/src/lib/realprofit.js';
import * as Prep from '../../web/src/lib/bossprep.js';
import { bossBoard, nextOf, nextSteps } from '../../web/src/lib/bossboard.js';
import { questHours } from '../../web/src/lib/questroute.js';
import { sortTitles, titleParts } from '../../web/src/lib/titles.js';
import { titleFacts, collFacts } from '../../web/src/lib/bossproof.js';
import { mentioned, ownItems, otherItems, priceMoves } from '../../web/src/lib/patch.js';
import { timeseries } from '../../web/src/lib/market.js';
import { SKILL_SPOTS, spotLabel, wayTo, spotsNear, bestResource, placeName, direction } from '../../web/src/lib/mapplaces.js';
import { rank, playstyle } from '../../web/src/lib/brain.js';
import { chainOf } from '../../web/src/lib/chain.js';
import { gearState, armourOf } from '../../web/src/lib/gearstate.js';
import { unlockTracks } from '../../web/src/lib/unlocks.js';
import { methodsFor as purseMethods } from '../../web/src/lib/purse.js';
import { readLog } from '../../web/src/lib/logbook.js';
import { daysOnTop, dayKey } from '../../web/src/lib/home.js';
import { focusSkill } from '../../web/src/lib/focus.js';
import { skillView, virtualOn } from '../../web/src/lib/vlevels.js';
import { stepDone } from '../../web/src/lib/goals.js';
import { goalTargetXp } from '../../web/src/lib/xptrack.js';
export { bossName, RS3_BOSSES };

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
const REAL = { ok: 'reliable', limit: 'reliable, but the 4-hour buy limit runs out first', supply: 'too few inputs traded for a full hour', demand: 'sells slowly', cash: 'too expensive for the user\'s cash for a full hour', luck: 'gamble: profit comes from a rare drop', unsold: 'nobody bought this in the last hour', nosupply: 'inputs are not for sale right now', loss: 'loses money at current prices' };
async function cashOf(ctx, book) {
  const [w, journal] = await Promise.all([storeGet('wealth'), storeGet('journal')]), mine = (w || {})[ctx.akey];
  return mine?.cash != null ? Math.max(0, wealthNow(mine, journal || [], 'rs3', ctx.akey, ctx.settings, book).cashNow) : null;
}
async function realMethods(judged, player) {
  const ctx = await ctxOf('rs3', player), book = await loadPriceBook('rs3');
  const plan = await bossPlan(ctx, player).catch(() => null), J = plan ? await bossJudge(ctx, player, plan, book).catch(() => null) : null;
  const cash = await cashOf(ctx, book), titles = judged.filter((m) => methodOk(m) && m.title).sort((a, b) => b.profit - a.profit).slice(0, 80).map((m) => m.title);
  const list = addReal(judged, { tables: await loadTables(titles), book, cash, taxPct: Number(ctx.settings?.rs3TaxPct ?? 2), weak: new Set(J ? [...J.board.later, ...J.board.locked].map((y) => y.x.b.key) : []) });
  return { list, cash };
}

async function judgeMoney(game, player, members = null) {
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
  // RS3: wat houd je echt over, met je cash, de buy limit en de handel van het laatste uur? En kun je de boss eigenlijk aan?
  const real = game === 'rs3' ? await realMethods(judged, player).catch(() => null) : null;
  return { real, all: real?.list || judged };
}
export async function moneyMaking(game, player, { members = null, limit = 10, includeStretch = true } = {}) {
  const cfg = GAMES[game], { real, all } = await judgeMoney(game, player, members), gp = (m) => gpOf(m);
  const pick = (st) => all.filter((m) => st.includes(m.status) && !m.hardBoss && worth(m.real)).sort((a, b) => gp(b) - gp(a));
  const fmt = (m) => ({
    method: m.name,
    wikiPage: m.title,
    profitPerHour: m.profit,
    realistic: m.real ? { profit: m.real.gp, minutesOfWork: Math.max(1, Math.round(m.real.hours * 60)), upfrontCost: m.real.cost, shareOfCashPct: m.real.share != null ? Math.round(m.real.share * 100) : undefined, verdict: REAL[m.real.state], limitedBy: m.real.limit ? `${m.real.limit.n || 'cash'}: ${Math.round(m.real.limit.have)} available, ${Math.round(m.real.limit.need)} needed for a full hour` : undefined } : undefined,
    status: m.status,
    members: m.members,
    category: m.category,
    intensity: m.intensity || undefined,
    missingRecommended: (m.missRec || []).map((s) => `${s.skill} ${s.level} (you: ${s.cur})`),
    missingRecommendedQuests: m.missRecQuests?.length ? m.missRecQuests : undefined,
  });
  return {
    note: 'status "ok" = you meet the required and recommended levels/quests; "stretch" = requirements met but a few recommended levels short; "unverified" = requirements could not be read from the wiki.' + (game === 'rs3' ? ' profitPerHour is the wiki figure on paper. Use "realistic": what the user can really make in at most one hour of work, given their cash, buy limits and the GE trades of the last hour.' : ''),
    canDoNow: pick(['ok']).slice(0, limit).map(fmt),
    almost: includeStretch ? pick(['stretch']).slice(0, Math.ceil(limit / 2)).map(fmt) : undefined,
    unverified: pick(['unverified']).slice(0, 5).map(fmt),
    cash: real ? real.cash ?? 'unknown: the user has not filled in cash' : undefined,
    skipped: real ? all.filter((m) => methodOk(m) && (m.hardBoss || !worth(m.real))).sort((a, b) => b.profit - a.profit).slice(0, 6).map((m) => ({ method: m.name, profitOnPaper: m.profit, why: m.hardBoss ? `the user can not beat ${bossName(m.hardBoss)} yet` : REAL[m.real.state] })) : undefined,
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
      geTax: it.tax, ...(it.bond ? { convertFee: it.fee, feeNote: 'A bought bond is untradeable: making it tradeable again costs 10% of its GE value (estimated here). Bonds have no GE tax. marginAfterTax includes the fee.' } : {}), marginAfterTax: it.margin, roiPct: it.roi != null ? Math.round(it.roi * 100) / 100 : null,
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
  return { settings, rsn, akey, questMap, levels: levelsOf(player), achIds: player?.achIds || null };
}

// ---------- gear-advies ----------
const SLOT_NAMES = { '2h': 'two-handed', mh: 'main-hand', ohw: 'off-hand weapon', oh: 'shield/defender', head: 'head', torso: 'body', legs: 'legs', hands: 'hands', feet: 'feet', back: 'cape', neck: 'necklace', ring: 'ring', pocket: 'pocket', sigil: 'sigil', ammo: 'ammo' };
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
  const plan = gearPlan(enriched, ctx.levels);
  const up = gearUpkeep(plan);
  const fmt = (x) => (!x ? null : {
    item: x.n, tier: x.t, damage: x.d > 0 ? r0(x.d) : undefined, abilityDamage: x.ad || undefined, accuracy: x.a || undefined, armour: x.ar || undefined, lifePoints: x.lp || undefined, prayer: x.b?.[4] || undefined, bonus: x.bonus || undefined,
    requirements: x.req.map((r) => `${r.level} ${r.skill} (you: ${ctx.levels[r.skill] || 1})`),
    questsNeeded: x.questsNeeded.length ? x.questsNeeded.map((q) => `${q.q}${q.done ? ' (done)' : ' (not done)'}`) : undefined,
    otherRequirement: x.x || undefined,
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
  // Wat de gebruiker zelf al heeft: dan nooit "koop dit" voor iets wat hij draagt
  const logged = ((await storeGet('rs3log')) || {})[ctx.akey] || {}, owned = new Set([...(logged.own || []), ...(logged.necroCrafted || [])]), cash = await cashOf(ctx, book).catch(() => null);
  const mine = ownedBest(d.items, st, owned, (it) => { const e = enriched.find((x) => x.n === it.n); return !e || !e.missing.some((m) => m.skill); }, saved.wear?.[st]);
  const better = betterNow(plan, mine, st), scoreMine = (k) => (mine[k] ? scoreOf(mine[k], st) : null);
  const buy = (x) => (x && x.cost != null && cash != null ? { shareOfCashPct: cash > 0 ? Math.round((x.cost / cash) * 100) : null, affordable: x.cost <= cash } : {});
  const want = Array.isArray(slots) && slots.length ? GEAR_SLOTS.filter((k) => slots.includes(k)) : GEAR_SLOTS;
  const out = want.filter((k) => plan[k]).map((k) => ({ slot: SLOT_NAMES[k], slotId: k, userHas: mine[k]?.n || (owned.size ? 'nothing ticked off for this slot' : 'unknown'), alreadyBest: mine[k] && plan[k].now ? scoreMine(k) >= plan[k].now.score : undefined, bestNow: plan[k].now && { ...fmt(plan[k].now), ...buy(plan[k].now), owned: owned.has(plan[k].now.n) || undefined }, ...(plan[k].budget && !(mine[k] && scoreMine(k) >= plan[k].budget.score) ? { budgetPick: fmt(plan[k].budget) } : {}), nextUpgrades: plan[k].ups.filter((x) => !owned.has(x.n) && !(mine[k] && x.score <= scoreMine(k))).map((x) => ({ ...fmt(x), ...buy(x) })) }));
  // Je PvM-set (zelf gekozen op de PvM-pagina) en wat die per uur kost
  const pvm = (saved.pvmSet || []).map((n) => { const c = usagePerHour(d.usage[n], book, { inv }); return { item: n, upkeepPerHour: c?.gp ? r0(c.gp) : 0, how: c?.how }; });
  return {
    style: st, armour: ar, sourcesOn: Object.keys(srcOn).filter((k) => srcOn[k]), onlyWhatICanMake: only,
    weapons: up.two != null || up.dual != null ? `best now: ${up.useTwo ? 'two-handed' : 'dual-wield'} (2h damage ${r0(up.two) ?? '–'}, dual ${r0(up.dual) ?? '–'})` : undefined,
    currentSetUpkeepPerHour: up.upkeep ? { gp: r0(up.upkeep.gp), items: up.upkeep.parts } : 0,
    cash: cash ?? 'unknown: the user has not filled in cash',
    buyNow: better == null ? 'unknown: the user has not ticked off enough gear in tick.' : better.length ? better.map((x) => ({ slot: SLOT_NAMES[x.slot], item: x.it.n, replaces: x.from?.n, cost: x.cost != null ? r0(x.cost) : undefined, ...(x.cost != null && cash > 0 ? { shareOfCashPct: Math.round((x.cost / cash) * 100), advice: x.cost > cash ? 'too expensive' : x.cost > cash / 2 ? 'better wait: more than half of the cash' : 'fits the budget' } : {}) })) : 'Nothing: the user already wears the best gear they can wear in this style.',
    slots: out,
    pvmSet: pvm.length ? { items: pvm, totalPerHour: pvm.reduce((a, x) => a + x.upkeepPerHour, 0) } : undefined,
    note: '"buyNow" is the short answer; never tell the user to buy what "userHas" already covers. "bestNow" = the best item for this slot you can wear now (levels and quests). "budgetPick" = nearly as good (at most 10 tiers lower) for less than half the price, when bestNow is expensive. "nextUpgrades" = up to three tiers above it, the cheapest per tier. Costs: GE price, coin shop or materials at GE price, whichever is cheapest among the enabled sources. Upkeep per hour uses the wiki\'s Module:UsageCost (average fight, 1,800 charges/hour; divine charges with the research for the user\'s Invention level). Settings default to what the user picked on tick.\'s Gear page.',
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
    netWorthChange: w?.hist?.length ? (({ cur, soFar, prev }) => ({ now: cur, prevSameMoment: soFar, prevFull: prev }))(three((a, b) => earnedBetween(w, a, b))) : undefined,
    onlyCountedNotEarned: w?.hist?.length ? r0(three((a, b) => countedBetween(w, a, b)).cur || 0) || undefined : undefined,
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

// ======================================================================
// Bosses, quest route, plekken, patch impact, titles en "wat zal ik doen?" (RS3)
// Zelfde berekening als de pagina's: web/src/lib/rs3plans.js, titles.js, patch.js en mapplaces.js
// ======================================================================
const DIR = { oosten: 'east', noordoosten: 'north-east', noorden: 'north', noordwesten: 'north-west', westen: 'west', zuidwesten: 'south-west', zuiden: 'south', zuidoosten: 'south-east' };
const clip = (n, lo, hi, d) => (Number.isFinite(Number(n)) && n != null ? Math.max(lo, Math.min(hi, Math.round(Number(n)))) : d);
const norm = (x) => String(x || '').toLowerCase().replace(/[’`]/g, "'").replace(/^the /, '').trim();
const LODE_NOTE = 'The user has not filled in their lodestones, so every lodestone counts as unlocked.';

// Teleports en eisen van het account (node-versie van web/src/lib/useTravel.js)
async function travelCtx(ctx) {
  const [tp, lodes] = await Promise.all([getJSON('/api/rs3/teleports', 24 * 3600e3).catch(() => null), storeGet('lodestones')]);
  const mine = lodesOf((lodes || {})[ctx.akey], ctx.achIds);
  const known = Object.keys(ctx.questMap || {}).length > 0;
  return {
    teleports: tp?.teleports || [],
    lodestonesKnown: Array.isArray(mine),
    req: { levels: ctx.levels, questOf: (q) => (known ? questStatus(ctx.questMap, q) || 'none' : null), lodestones: Array.isArray(mine) ? new Set(mine) : null },
  };
}
const fmtWay = (w) => (!w ? undefined : w.island
  ? { island: w.island.name, note: w.island.text }
  : { teleport: w.t.name, distanceTiles: w.dist, direction: DIR[w.dir] || undefined });

const LODE_HOW = (r) => (r.quest && r.ok === false ? `Needs the quest ${r.quest}${r.part ? ' (started is enough)' : ''}.` : r.how ? `How: ${r.how}.` : r.near ? `Walk ${r.near.dist} tiles ${DIR[direction(r.near.l, r.l)]} from the ${r.near.name} lodestone.` : 'Walk there to activate it.');
// Route naar een boss: dezelfde stappen als op zijn pagina
const bossWay = (r, tr) => {
  const x = bossRoute(r.b, r.status === 'done'), lode = x.from && tr.teleports.find((t) => t.name === x.from.name), locked = lode && tr.req.lodestones && !tr.req.lodestones.has(lode.id);
  return {
    startAt: x.from ? x.from.name : undefined, startLodestoneLocked: locked ? `The user has not activated the ${x.from.name} yet. ${LODE_HOW(lodePlan(tr.teleports.filter((t) => t.kind === 'lodestone'), [...tr.req.lodestones], tr.req.questOf).find((r) => r.l.id === lode.id))}` : undefined, howToGetThere: x.steps.length ? x.steps.join('. ') : undefined,
    fasterWays: x.fast.length ? x.fast.map(([n, t]) => `${n}: ${t}`) : undefined, goodToKnow: x.info || undefined,
    nearestTeleport: x.from == null ? fmtWay(wayTo(x.pin, tr.teleports, tr.req)) : undefined,
  };
};

async function questPlan(ctx, player, { mode = null, count = 10 } = {}) {
  if (!player?.quests && !Object.keys(ctx.questMap || {}).length) return null;
  // Zelfde volgorde als in de app: je eigen keuze op de Quest route, en anders wat het beste bij je past
  const [d, goals] = await Promise.all([rs3Data('quests'), storeGet('goals').catch(() => null)]);
  return questPlanFor({ player, questMap: ctx.questMap, quests: d.quests, mode: mode || ctx.settings?.questRoute || 'slim', count, goals: (goals || []).filter((g) => !g.owner || g.owner === ctx.akey) });
}
const QUESTS_UNKNOWN = "Quest progress is unknown: the Adventurer's Log is private and the user has not ticked off quests on tick.'s Quests page, so there is no route.";
const missList = (m) => (!m ? null : [...m.levels.map(([s, l, h]) => `${s} ${l} (you: ${h})`), ...m.quests, ...(m.qp ? [`${m.qp} quest points`] : [])]);

// ---------- bosses ----------
async function bossPlan(ctx, player) {
  const [advlog, log, ach] = await Promise.all([storeGet('advlog'), storeGet('rs3log'), player?.achIds?.length ? rs3Data('ach').catch(() => null) : null]);
  return bossPlanFor({ player, ach: ach?.achievements || null, levels: ctx.levels, questMap: ctx.questMap, stored: (advlog || {})[ctx.akey] || [], manual: (log || {})[ctx.akey]?.bosses || [] });
}
export function matchBoss(q) {
  const t = norm(q);
  if (!t) return [];
  const names = (b) => [b.key, b.n, b.s, b.page, ...(b.al || [])].filter(Boolean).map(norm);
  const exact = RS3_BOSSES.filter((b) => names(b).some((n) => n === t));
  return exact.length ? exact.slice(0, 1) : t.length < 3 ? [] : RS3_BOSSES.filter((b) => names(b).some((n) => n.includes(t)));
}
// Eén oordeel voor alle bosses: levels, Prayer, quests, life points en de gear die de gebruiker heeft afgevinkt (zoals useBossBoard in de app)
async function bossJudge(ctx, player, plan, book) {
  const [prep, gear, logs, gearCfg] = await Promise.all([rs3Data('prep').catch(() => null), rs3Data('gear').catch(() => null), storeGet('rs3log'), storeGet('gear')]);
  if (!prep) return null;
  const mine = (logs || {})[ctx.akey] || {}, owned = new Set([...(mine.own || []), ...(mine.necroCrafted || [])]);
  const iron = ctx.settings?.acct?.rs3?.iron ?? player?.ironman ?? false, price = (n) => gePrice(book, n), cache = {};
  const gearOf = (s) => (cache[s] ||= Prep.styleGear(gear, s, { levels: ctx.levels, questDone: (q) => questStatus(ctx.questMap, q) === 'done', price, cost: (r) => (book ? recipeCost(r, book) : { cost: 0, missing: (r.m || []).map(([n]) => n) }), upkeep: () => null }));
  const judge = (x, prefer = null) => {
    const p = prep.bosses?.[x.b.key] || null, options = Prep.styleOptions(x.b, p, ctx.levels), style = Prep.pickStyle(options, prefer), rec = Prep.recOf(x.b, p);
    const items = gear ? gearOf(style) : null, doll = items ? Prep.gearDoll({ items, owned, rec, iron, level: Prep.styleLevel(ctx.levels, style), style }) : null;
    return { p, options, style, rec, items, doll, a: Prep.assess({ x, prep: p, levels: ctx.levels, style, doll: doll || { weaponTier: null, armourTier: null, canWeapon: Prep.styleLevel(ctx.levels, style), canArmour: ctx.levels.Defence ?? 1 }, owned }) };
  };
  const board = bossBoard(plan.list, (x) => judge(x)), xp = Object.fromEntries((player?.skills || []).map((s) => [s.name, s.xp]));
  return { prep, mine, iron, price, prefer: gearCfg?.rs3?.bossStyle || null, judge, board, next: nextOf(plan.list, board, (s) => xp[s]), steps: nextSteps(board, (s) => xp[s], 4), of: (x) => Object.entries(board).flatMap(([g, l]) => l.map((y) => ({ g, ...y }))).find((y) => y.x === x) };
}
// Boss prep: dezelfde beoordeling als op de bosspagina in tick.
async function bossPrep(ctx, player, plan, x, drops, J, ev) {
  const p = J?.prep?.bosses?.[x.b.key];
  if (!p) return { note: 'No preparation data from the wiki right now.' };
  const [adv, ach] = await Promise.all([storeGet('advlog'), player?.achIds?.length ? rs3Data('ach').catch(() => null) : null]);
  const { mine, prep, iron, price } = J, { options, style, rec, items, doll, a } = J.judge(x, J.prefer);
  const u = items ? Prep.lootUpgrades({ items, drops: drops?.[x.b.key], log: p.log, doll, rec, ev, price }) : null;
  const stored = (adv || {})[ctx.akey] || [];
  const same = plan.list.filter((y) => y !== x && Prep.logKey(y.b.key) === Prep.logKey(x.b.key));
  const c = Prep.collectionOf({ b: x.b, prep: p, drops: drops?.[x.b.key], manual: new Set(mine.coll || []), auto: new Set([...Prep.collFromLog(mergeLog(stored, player?.activities) || stored, RS3_BOSSES, prep.bosses), ...collFacts(ach?.achievements, player?.achIds, prep.bosses)]), kills: x.logged, others: same.map((y) => ({ b: y.b, drops: drops?.[y.b.key], kills: y.logged })) });
  return {
    style, immuneStyles: options.filter((o) => o.off).map((o) => o.s), verdict: { ready: 'ready', almost: 'possible but tight', check: 'levels fine, gear or access not confirmed by the user', no: 'not ready yet' }[a.verdict],
    checks: a.checks.map((r) => ({ [r.title]: { ok: 'ok', soft: 'tight', no: 'missing', ask: 'unknown', info: 'reminder' }[r.st], info: r.text })),
    hardestHit: a.hit.big ? { damage: a.hit.big.v, yourLifePoints: a.hit.lp, withoutPrayer: true } : undefined, alwaysLethalAttack: a.hit.kill || undefined, tip: a.tip || undefined,
    bring: Prep.bagFor({ rec, prep: p, levels: ctx.levels, style }).map((b) => `${b.q ? `${b.q}x ` : ''}${b.n}`),
    upgradesForYou: u ? { items: u.list.map((l) => l.it.n), tier: u.tier, needs: u.via ? `${u.plates}x ${u.via}` : undefined, averageKills: r0(u.all ?? u.first), buyPrice: iron ? undefined : r0(u.total) ?? undefined } : undefined,
    collection: { found: `${c.found}/${c.total}`, missing: c.items.filter((i) => !i.found).slice(0, 12).map((i) => `${i.n}${i.p ? ` (1/${Math.round(1 / i.p)})` : ''}`) },
  };
}
export async function rs3Bosses(player, { boss = null, status = null, limit = 10 } = {}) {
  const ctx = await ctxOf('rs3', player);
  const [plan, data, book, tr] = await Promise.all([bossPlan(ctx, player), rs3Data('bosses').catch(() => null), loadPriceBook('rs3').catch(() => null), travelCtx(ctx)]);
  if (!plan) throw new Error('Geen levels bekend voor dit account.');
  const J = await bossJudge(ctx, player, plan, book).catch(() => null);
  const value = (b) => bossValue(b, data?.bosses?.[b.key], (n) => gePrice(book, n));
  const why = (r) => (r.status === 'done' ? (r.least ? `at least ${r.kills} kills according to achievements` : r.kills ? `${r.kills} kills in the Adventurer's Log` : r.feat ? 'proven by achievements' : r.proof ? "a drop from this boss is in the Adventurer's Log" : 'ticked off in tick.') : undefined);
  const stat = (r) => { const y = J?.of(r); return y ? { now: y.a?.verdict === 'check' ? 'ready_if_gear_ok' : 'ready', tight: 'tight', later: 'too_weak', locked: 'locked', done: 'done' }[y.g] : { open: 'unknown', locked: 'locked', done: 'done' }[r.status]; };
  const fmt = (r) => ({
    boss: bossName(r.b), status: stat(r), whyThisStatus: r.status !== 'done' && J ? (({ a }) => [...a.no, ...a.soft].slice(0, 5).map((c) => `${c.title}: ${c.need ? `needs ${c.need}` : c.id === 'lp' ? `hardest hit ${c.hit}` : 'missing'}`))(J.of(r)) : undefined, doneBecause: why(r),
    tier: BOSS_TIERS[r.b.t], skillingBoss: r.b.skill ? true : undefined, groupBoss: r.b.team ? true : undefined, combatLevel: r.b.lv ?? undefined, lifePoints: r.b.lp ?? undefined,
    missing: r.miss.length ? r.miss : undefined, alsoNeeds: r.b.need || undefined,
    immuneToYourStyle: r.immune || undefined, onlyStyle: r.b.only || undefined,
    gpPerKill: r0(value(r.b).ev) ?? 'not fixed (enrage, mechanics or unknown drop rates)',
    where: r.b.where || undefined,
  });
  const full = (r) => {
    const v = value(r.b);
    return {
      ...fmt(r), ...bossWay(r, tr),
      exactLocationKnown: r.b.loc ? undefined : false, killCountNeeded: r.b.kc || undefined, solo: r.b.solo ? true : undefined,
      topDrops: v.rows.filter((x) => x.gp > 0).sort((a, b) => b.gp - a.gp).slice(0, 6).map((x) => ({ item: x.n, chancePct: Math.round(Math.min(1, x.p) * 1e5) / 1e3, price: r0(x.price), gpPerKill: r0(x.gp) })),
      wikiPage: Prep.guidePage(r.b),
    };
  };
  const head = { bestStyle: `${plan.style} ${plan.styleLevel}`, defeated: `${plan.done}/${plan.list.length}` };
  const note = `Tiers are from the RuneScape Wiki; the order inside a tier is tick.'s estimate. status compares levels, Prayer, quests, life points and the gear the user ticked off with the wiki advice: ready, ready_if_gear_ok (gear not ticked off yet), tight (possible but risky), too_weak (may enter, not strong enough), locked. tick. cannot see how well the user knows the fight. gpPerKill = average from drop rates × GE prices.${tr.lodestonesKnown ? '' : ` ${LODE_NOTE}`}`;
  if (boss) {
    const hit = matchBoss(boss);
    if (!hit.length) throw new Error(`Onbekende boss "${boss}". Kies uit: ${RS3_BOSSES.map(bossName).join(', ')}.`);
    if (hit.length > 1) return { ambiguous: hit.map(bossName), note: 'More bosses match. Ask again with one of these names.' };
    const x = plan.list.find((r) => r.b.key === hit[0].key);
    const preparation = await bossPrep(ctx, player, plan, x, data?.bosses, J, value(x.b).ev).catch(() => ({ note: 'Preparation data could not be loaded from the wiki right now.' }));
    return { ...head, ...full(x), preparation, note, source: 'RuneScape Wiki, GE prices' };
  }
  const want = { ready: ['ready', 'ready_if_gear_ok', 'tight'], too_weak: ['too_weak'], locked: ['locked'], done: ['done'] }[status];
  const list = plan.list.filter((r) => (want ? want.includes(stat(r)) : status === 'all' ? true : r.status !== 'done')).slice(0, clip(limit, 1, 40, 10));
  const nx = J ? J.next : plan.next && { x: plan.next, ok: false };
  return {
    ...head, counts: J ? Object.fromEntries(['now', 'tight', 'later', 'locked', 'done'].map((k) => [{ now: 'ready', tight: 'tight', later: 'too_weak', locked: 'locked', done: 'done' }[k], J.board[k].length])) : undefined,
    next: nx ? { ...full(nx.x), canDoNow: J ? nx.ok : 'unknown' } : null,
    closestUnlocks: J?.steps.map((s) => ({ bosses: s.list.slice(0, 6).map((y) => bossName(y.x.b)), needs: [...s.skills.map((k) => `${k.skill} ${k.level}`), ...s.quests, ...Object.entries(s.gear).map(([k, t]) => `tier ${t} ${k}`)], xpToGo: r0(s.xp) })),
    list: list.filter((r) => r !== nx?.x || status).map(fmt), note, source: 'RuneScape Wiki, GE prices',
  };
}

// ---------- quest route ----------
const MODES = { best_for_you: 'slim', best_xp: 'zwak', short: 'kort', quest_points: 'qp' };
const minutesOf = (q) => (q.len ? Math.round(questHours(q.len) * 60) : null);
async function questFormat(ctx) {
  const [tr, starts] = await Promise.all([travelCtx(ctx), getJSON('/api/rs3/queststarts', 6 * 3600e3).catch(() => null)]);
  const byName = new Map((starts?.quests || []).map((q) => [q.title.toLowerCase(), q]));
  const fmt = (q, i) => {
    const p = byName.get(q.n.toLowerCase());
    const up = (q.jumps || []).filter((j) => j.to > j.from).slice(0, 4);
    return {
      n: i + 1, quest: q.n, readyNow: q.now, length: q.len || undefined, estimatedMinutes: minutesOf(q) ?? undefined, questPoints: q.qp || undefined,
      opensQuests: q.opens || undefined, neededForBosses: q.gates?.length ? q.gates : undefined,
      why: up.length ? up.map((j) => `${j.skill} ${j.from} → ${j.to}`) : Object.entries(q.xp || {}).slice(0, 4).map(([s, x]) => `${x} ${s} XP`),
      xpLampsOfChoice: q.ch?.length ? q.ch.map(([kind, x]) => `${x} XP (${kind})`) : undefined, checkYourself: q.m?.length ? q.m : undefined,
      startAt: p ? { x: p.x, y: p.y, plane: p.plane || 0 } : undefined, nearestTeleport: p ? fmtWay(wayTo(p, tr.teleports, tr.req)) : undefined,
    };
  };
  return { fmt, tr };
}
export async function rs3QuestRoute(player, { mode = null, count = 5 } = {}) {
  const ctx = await ctxOf('rs3', player);
  const [plan, f] = await Promise.all([questPlan(ctx, player, { mode: MODES[mode] || null }), questFormat(ctx)]);
  if (!plan) return { route: [], note: QUESTS_UNKNOWN };
  return {
    mode: MODES[mode] ? mode : Object.keys(MODES).find((k) => MODES[k] === (ctx.settings?.questRoute || 'slim')), readyNow: plan.ready, openQuests: plan.open, questPointsNow: plan.qp[0],
    route: plan.route.slice(0, clip(count, 1, 10, 5)).map(f.fmt),
    note: `Do them in this order: XP and quest points of earlier quests unlock later ones (readyNow: false = unlocks along the way). estimatedMinutes is a rough guess from the wiki's length label. Distance is a straight line, not a walking route. checkYourself = requirements tick. cannot check.${f.tr.lodestonesKnown ? '' : ` ${LODE_NOTE}`}`,
    source: 'RuneScape Wiki',
  };
}

// ---------- waar vind je het? ----------
const singular = (x) => x.replace(/\b(ores?|rocks?|logs?|trees?|wisps?|energy|spots?|raw|dig sites?|hunter areas?)\b/g, ' ').replace(/\s+/g, ' ').trim().replace(/ies$/, 'y').replace(/s$/, '');
export function matchSpots(what) {
  const t = norm(what);
  const all = Object.entries(SKILL_SPOTS).flatMap(([skill, l]) => l.map((r) => ({ skill, r, label: norm(spotLabel(r)), page: norm(r[0]) })));
  const exact = all.filter((x) => x.label === t || x.page === t);
  if (exact.length) return exact;
  const s = singular(t);
  if (s.length < 3) return [];
  const same = all.filter((x) => singular(x.label) === s);
  return same.length ? same : all.filter((x) => singular(x.label).split(/[ ,]+/).includes(s) || (s.length > 4 && x.label.includes(s)));
}
async function spotPlaces(ctx, skill, r, n) {
  const [d, tr, pts] = await Promise.all([rs3Data('spots'), travelCtx(ctx), getJSON('/api/rs3/mappoints', 12 * 3600e3).catch(() => null)]);
  const e = d.skills?.[skill]?.[r[0]];
  const named = skill === 'Archaeology' || skill === 'Hunter';
  const places = spotsNear(e?.spots, tr.teleports, tr.req, n).map((x) => ({ place: named ? r[0] : placeName(x, pts?.points, x.way).replace(/^Omgeving /, 'near '), amount: x.n > 1 ? x.n : undefined, x: x.x, y: x.y, nearestTeleport: fmtWay(x.way) }));
  return { places, under: e?.under || 0, tr, data: d };
}
export async function rs3Where(player, { what = null, skill = null, limit = 5 } = {}) {
  const ctx = await ctxOf('rs3', player);
  const skills = Object.keys(SKILL_SPOTS);
  const sk = skills.find((k) => k.toLowerCase() === String(skill || (skills.some((x) => x.toLowerCase() === norm(what)) ? what : '')).trim().toLowerCase());
  let hit;
  if (what && !(sk && norm(what) === sk.toLowerCase())) {
    const l = matchSpots(what).filter((x) => !sk || x.skill === sk);
    if (!l.length) return { found: false, note: `tick. has no gathering spot for "${what}". For shops, banks, NPCs and other places use map_search.`, choices: Object.fromEntries(Object.entries(SKILL_SPOTS).filter(([k]) => !sk || k === sk).map(([k, v]) => [k, v.map(spotLabel)])) };
    if (l.length > 1) return { ambiguous: l.map((x) => `${spotLabel(x.r)} (${x.skill})`), note: 'More things match. Ask again with one of these.' };
    hit = l[0];
  } else if (sk) {
    const r = bestResource(sk, ctx.levels[sk], (await rs3Data('spots')).skills);
    if (!r) return { found: false, note: `No spots known for ${sk}.` };
    hit = { skill: sk, r };
  } else throw new Error(`Geef what (bv. "runite") of skill (${skills.join(', ')}).`);
  const { places, under, tr } = await spotPlaces(ctx, hit.skill, hit.r, clip(limit, 1, 10, 5));
  const lvl = ctx.levels[hit.skill] ?? null;
  return {
    what: spotLabel(hit.r), skill: hit.skill, levelNeeded: hit.r[1] ?? 'unknown', yourLevel: lvl ?? 'unknown',
    canGatherNow: hit.r[1] == null || lvl == null ? 'unknown' : lvl >= hit.r[1], places, alsoUnderground: under > 0 || undefined,
    note: `Closest to a teleport first; islands last. Distance is a straight line, not a walking route.${places.length ? '' : ' No surface spots are known.'}${tr.lodestonesKnown ? '' : ` ${LODE_NOTE}`}`,
    source: 'RuneScape Wiki',
  };
}

// ---------- patch impact ----------
export async function rs3PatchImpact({ update = null } = {}) {
  const ctx = await ctxOf('rs3', null);
  const [d, book, wealth, watch] = await Promise.all([rs3Data('updates'), loadPriceBook('rs3'), storeGet('wealth'), storeGet('watchlist')]);
  const list = d.updates || [];
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  const q = String(update ?? '').trim();
  const u = !q ? list[0] : /^\d+$/.test(q) ? list[Number(q) - 1] : list.find((x) => norm(x.n) === norm(q)) || list.find((x) => norm(x.n).includes(norm(q)));
  const recent = list.map((x, i) => `${i + 1}: ${x.n} (${day(x.t)})`);
  if (!u) return { found: false, recentUpdates: recent, note: 'No such update. Pass a number or name from recentUpdates.' };
  const own = ownItems((wealth || {})[ctx.akey]?.holdings, (watch || {}).rs3);
  const named = mentioned(u.text, Object.values(book.byId));
  const others = otherItems(named, own);
  const mv = await priceMoves([...own, ...others], u.t, (id, range) => timeseries('rs3', id, range));
  const row = (x) => ({ item: x.name, before: mv[x.id].before, now: mv[x.id].after, changePct: Math.round(mv[x.id].pct * 1000) / 10, ...(x.qty ? { youHold: x.qty, valueChange: r0((mv[x.id].after - mv[x.id].before) * x.qty) } : {}), namedInUpdate: named.some((n) => n.id === x.id) || undefined });
  const mine = own.filter((x) => mv[x.id]);
  const held = mine.filter((x) => x.qty > 0);
  return {
    update: u.n, date: day(u.t),
    holdings: held.map(row), holdingsValueChange: held.length ? r0(held.reduce((a, x) => a + (mv[x.id].after - mv[x.id].before) * x.qty, 0)) : null,
    watchlist: mine.filter((x) => !x.qty).map(row),
    otherItemsInUpdate: others.filter((x) => mv[x.id]).sort((a, b) => Math.abs(mv[b.id].pct) - Math.abs(mv[a.id].pct)).slice(0, 10).map(row),
    withoutEnoughPriceData: own.filter((x) => !mv[x.id]).map((x) => x.name), recentUpdates: recent,
    note: `Median price of the 3 days before the update against the last 24 hours. Prices also move for other reasons, so this is no proof that the update caused it.${own.length ? '' : " The user has no holdings (Wealth page) or watchlist items in tick., so only items named in the update are shown."}`,
    source: 'RuneScape Wiki',
  };
}

// ---------- titles ----------
const TITLE_SHAPE = (t) => { const p = titleParts(t); return `${p.before}${p.before ? p.gap : ''}[name]${p.after ? p.gap : ''}${p.after}`; };
export async function rs3Titles(player, { query = null, limit = 10 } = {}) {
  const ctx = await ctxOf('rs3', player);
  const [d, plan, log, ach] = await Promise.all([rs3Data('titles'), questPlan(ctx, player), storeGet('rs3log'), player?.achIds?.length ? rs3Data('ach').catch(() => null) : null]);
  const s = sortTitles(d.titles, { questStatus: (n) => questStatus(ctx.questMap, n), manual: (log || {})[ctx.akey]?.titles || [], proven: titleFacts(d.titles, ach?.achievements, player?.achIds), missing: plan?.missing });
  const n = clip(limit, 1, 50, 10);
  const src = 'RuneScape Wiki';
  if (query) {
    const t = norm(query);
    const l = s.list.filter((x) => `${x.n} ${x.how}`.toLowerCase().includes(t));
    return { total: l.length, titles: l.slice(0, n).map((x) => ({ title: x.n, shownAs: TITLE_SHAPE(x), how: x.how, source: x.src, owned: x.own })), note: 'owned: false can also mean that the user did not tick it off yet; tick. only sees titles from quests.', source: src };
  }
  const q = (r) => ({ quest: r.q, titles: r.ts.map(TITLE_SHAPE), readyNow: r.ready ?? 'unknown', missing: r.ready ? undefined : missList(r.miss) ?? undefined });
  return {
    owned: s.count, ownedTitles: s.wall.slice(0, n).map(TITLE_SHAPE), next: s.quests[0] ? q(s.quests[0]) : null, thenQuests: s.quests.slice(1, n).map(q),
    note: `"next" is the quest with a title that needs the least. Titles from other sources only count when the user ticked them off.${plan ? '' : ` ${QUESTS_UNKNOWN}`}`, source: src,
  };
}
export async function titleList() { return (await rs3Data('titles')).titles || []; }

// ---------- wat zal ik doen? ----------
// Elk onderdeel los: is er één traag of kapot, dan komt de rest gewoon.
const PART_MS = 9000;
const timed = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('timeout')), ms); })]).finally(() => clearTimeout(t)); };

// Het doel dat het verst is. Alleen doelen waarvan de voortgang echt te berekenen is.
export function closestGoal(goals, { akey, player, questMap, levels, missing }) {
  const rows = [];
  for (const g of goals || []) {
    if (g.game !== 'rs3' || g.doneAt || (g.owner && g.owner !== akey)) continue;
    const name = g.title || g.name || (g.skill ? `${g.skill} ${g.level ? `level ${g.level}` : `${g.targetXp} XP`}` : g.type);
    if (g.type === 'skill') {
      const xp = (player?.skills || []).find((x) => x.name === g.skill)?.xp;
      if (xp == null) continue;
      const to = goalTargetXp(g), from = g.startXp ?? 0;
      if (xp < to) rows.push({ id: g.id, goal: name, skill: g.skill, p: Math.max(0, (xp - from) / Math.max(1, to - from)), left: `${to - xp} ${g.skill} XP to go` });
    } else if (g.type === 'plan' && g.steps?.length) {
      const open = g.steps.filter((x) => !stepDone(x, levels));
      if (open.length) rows.push({ id: g.id, goal: name, p: 1 - open.length / g.steps.length, left: `${open.length} of ${g.steps.length} steps to go`, nextStep: open[0].text });
    } else if (g.type === 'quest' && questStatus(questMap, g.title) !== 'done') {
      const m = missing?.[g.title];
      if (m) { const l = missList(m); rows.push({ id: g.id, goal: name, estimate: true, p: l.length ? Math.max(0, 0.9 - l.length * 0.2) : 0.95, left: l.length ? `missing: ${l.slice(0, 4).join(', ')}` : 'ready to start' }); }
    }
  }
  return rows.sort((a, b) => b.p - a.p)[0] || null;
}

// Dezelfde volgorde en dezelfde weg naar je volgende boss als in de app (useBrain en useChain), voor elke AI die gekoppeld is
async function brainFor(ctx, player) {
  const [plan, bosses, qd, goals, book, logs, sessions, advlog, gearCfg, gearData] = await Promise.all([questPlan(ctx, player), bossPlan(ctx, player), rs3Data('quests').catch(() => null), storeGet('goals'), loadPriceBook('rs3').catch(() => null), storeGet('rs3log'), storeGet('sessions'), storeGet('advlog'), storeGet('gear'), rs3Data('gear').catch(() => null)]);
  const [J, M, cash] = await Promise.all([bosses ? bossJudge(ctx, player, bosses, book).catch(() => null) : null, judgeMoney('rs3', player).catch(() => null), cashOf(ctx, book).catch(() => null)]);
  const levels = ctx.levels, log = (logs || {})[ctx.akey] || {}, mem = log.home || {}, quests = qd?.quests || [], missing = plan?.missing || {}, list = bosses?.list || [], money = M ? purseMethods(M.all) : [];
  const xp = Object.fromEntries((player?.skills || []).map((s) => [s.name, s.xp])), hist = (sessions?.history || []).filter((h) => h.game === 'rs3'), stored = (advlog || {})[ctx.akey] || [];
  const mine = (goals || []).filter((g) => !g.owner || g.owner === ctx.akey), virtual = virtualOn(ctx.settings, 'rs3');
  const recent = focusSkill({ game: 'rs3', goals: mine.filter((g) => !g.doneAt), hist: hist.filter((h) => !h.rsn || `rs3:${String(h.rsn).trim().toLowerCase()}` === ctx.akey), views: Object.fromEntries((player?.skills || []).filter((x) => x.name !== 'Overall').map((x) => [x.name, skillView('rs3', x, virtual)])) });
  const brain = rank({ route: plan?.route || [], quests, missing, tracks: unlockTracks({ quests, missing, bosses: list, methods: M?.all || [], levels, xp }), boss: J?.next || null, money, goals: mine, list, levels, xp, recent, style: playstyle({ hist, kills: readLog(mergeLog(stored, player?.activities) || stored).filter((e) => e.boss) }), history: mem.top, skip: mem.skip?.d === dayKey() ? mem.skip.ids : [], onTop: daysOnTop });
  const next = J?.next || null, style = String((next && J.judge(next.x, J.prefer)?.style) || 'necromancy').toLowerCase(), saved = (gearCfg || {}).rs3;
  const gear = gearData && book ? gearState({ data: gearData, book, style, armour: armourOf(saved, style), levels, questDone: (q) => questStatus(ctx.questMap, q) === 'done', owned: new Set([...(log.own || []), ...(log.necroCrafted || [])]), wear: saved?.wear?.[style], cash }) : null;
  return { brain, chain: gear ? chainOf({ next, gear, style, cash, money: brain.of('money')?.money || null, skill: brain.of('skill') || null, levels }) : null };
}
export async function rs3Today(player, { minutes = null, focus = 'any' } = {}) {
  const ctx = await ctxOf('rs3', player);
  const time = Number(minutes) > 0 ? Number(minutes) : null;
  const plan = questPlan(ctx, player);
  plan.catch(() => {});
  const goalsP = storeGet('goals');
  goalsP.catch(() => {});
  const B = brainFor(ctx, player);
  B.catch(() => {});
  const parts = {
    order: async () => (await B).brain.order.slice(0, 5).map((x) => ({ kind: x.kind, do: x.title, why: x.why.join(' ') })),
    pathToNextBoss: async () => { const c = (await B).chain; return c ? { boss: c.boss, style: c.style, steps: c.steps.map((s) => ({ kind: s.kind, do: s.title, why: s.text })) } : { note: 'No next boss known.' }; },
    quests: async () => {
      const pl = await plan;
      if (!pl) return { note: QUESTS_UNKNOWN };
      const ready = pl.route.filter((q) => q.now);
      const fits = time ? ready.find((q) => minutesOf(q) != null && minutesOf(q) <= time) : ready[0];
      const q = fits || ready[0];
      if (!q) return { note: 'No quest in the route can be done right now.' };
      const { n, ...x } = (await questFormat(ctx)).fmt(q, 0); // eslint-disable-line no-unused-vars
      return { ...x, ...(time ? { fitsInTime: minutesOf(q) == null ? 'unknown' : minutesOf(q) <= time } : {}) };
    },
    bosses: async () => {
      const r = (await rs3Bosses(player, { limit: 1 })).next;
      return r ? { boss: r.boss, gpPerKill: r.gpPerKill, alsoNeeds: r.alsoNeeds, where: r.where, startAt: r.startAt, howToGetThere: r.howToGetThere, nearestTeleport: r.nearestTeleport, canDoNow: r.canDoNow, status: r.status, stillNeeds: r.canDoNow ? undefined : r.whyThisStatus, why: r.canDoNow ? 'next boss the user is strong enough for (levels, gear, Prayer, quests)' : 'closest boss to train for; the user can NOT do it yet' } : { note: 'No boss left that the user has the known requirements for.' };
    },
    lodestone: async () => {
      const tr = await travelCtx(ctx);
      if (!tr.lodestonesKnown) return { note: LODE_NOTE };
      const r = lodePlan(tr.teleports.filter((t) => t.kind === 'lodestone'), [...tr.req.lodestones], tr.req.questOf).find((x) => !x.have && x.ok !== false);
      return r ? { lodestone: r.name, how: LODE_HOW(r) } : { note: 'Nothing to activate without another quest first.' };
    },
    goal: async () => {
      const g = closestGoal(await goalsP, { akey: ctx.akey, player, questMap: ctx.questMap, levels: ctx.levels, missing: (await plan.catch(() => null))?.missing });
      return g ? { id: g.id, goal: g.goal, progressPct: g.estimate ? undefined : Math.round(g.p * 100), left: g.left, nextStep: g.nextStep } : { note: 'No open goal with measurable progress.' };
    },
    skilling: async () => {
      const [goals, sessions, d] = await Promise.all([goalsP, storeGet('sessions'), rs3Data('spots')]);
      const virtual = virtualOn(ctx.settings, 'rs3');
      const views = Object.fromEntries((player?.skills || []).filter((x) => x.name !== 'Overall').map((x) => [x.name, skillView('rs3', x, virtual)]));
      const f = focusSkill({ game: 'rs3', goals: (goals || []).filter((g) => !g.doneAt && (!g.owner || g.owner === ctx.akey)), hist: (sessions?.history || []).filter((h) => h.game === 'rs3' && (!h.rsn || `rs3:${String(h.rsn).trim().toLowerCase()}` === ctx.akey)), views });
      const skill = SKILL_SPOTS[f] ? f : 'Mining';
      const r = bestResource(skill, ctx.levels[skill], d.skills);
      if (!r) return { note: `No spots known for ${skill}.` };
      const v = views[skill];
      return { skill, yourLevel: ctx.levels[skill], xpToNextLevel: v?.toNext ?? undefined, gather: spotLabel(r), levelNeeded: r[1] ?? undefined, spot: (await spotPlaces(ctx, skill, r, 1)).places[0], why: SKILL_SPOTS[f] ? 'the skill the user is working on' : `gathering skill to do on the side${f ? ` (working on ${f})` : ''}` };
    },
    money: async () => {
      const m = await moneyMaking('rs3', player, { limit: 3, includeStretch: false });
      return m.canDoNow.length ? { methods: m.canDoNow.map((x) => ({ method: x.method, profitPerHour: x.profitPerHour, realistic: x.realistic, intensity: x.intensity })) } : { note: 'No verified method found; see money_making_for_me.' };
    },
  };
  const keys = Object.keys(parts);
  const first = keys.includes(focus) ? [focus, ...keys.filter((k) => k !== focus)] : keys; // zonder voorkeur staat de volgorde van tick. voorop
  const res = await Promise.allSettled(first.map((k) => timed(parts[k](), PART_MS)));
  const out = {}, unavailable = {};
  first.forEach((k, i) => { if (res[i].status === 'fulfilled') out[k] = res[i].value; else unavailable[k] = res[i].reason?.message === 'timeout' ? 'took too long; try the separate tool' : String(res[i].reason?.message || res[i].reason).slice(0, 160); });
  return {
    minutes: time ?? undefined, focus: keys.includes(focus) ? focus : 'any', ...out,
    unavailable: Object.keys(unavailable).length ? unavailable : undefined,
    note: `"order" = what tick. itself puts first, second, … on every page: follow it and say so if you deviate. "pathToNextBoss" = what to buy, how to pay, what to train, then the boss; same as in the app. Their texts are Dutch: translate if needed. Below that one suggestion per kind, the user's focus first. Make a short plan from this; do not list everything. Only quests have a time estimate (rough, from the wiki's length label); say so if you guess other times. More detail: rs3_quest_route, rs3_bosses, rs3_where, money_making_for_me, rs3_achievements.`,
  };
}
