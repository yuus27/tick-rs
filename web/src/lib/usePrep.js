// Boss prep voor het actieve RS3-account: voegt stats, wiki-advies, je gear en je collection samen.
// De sommen staan in bossprep.js; dit bestand haalt alleen de gegevens op en bewaart wat je afvinkt.
import { useMemo } from 'react';
import { useApp, acctKey } from './store.jsx';
import { useAsync } from './api.js';
import { rs3Data, gameData, gePrice, recipeCost } from './rs3cost.js';
import { questStatus } from './wiki.js';
import { mergeLog } from './advlog.js';
import { RS3_BOSSES, bossesOf } from './bosses.js';
import { judgeOld, collFromIds } from './oldprep.js';
import * as P from './bossprep.js';
import { bossBoard, nextOf } from './bossboard.js';
import { collFacts } from './bossproof.js';

const EMPTY = [];
// Het hele bord: wat kun je nu, wat is krap, waar ben je te zwak voor en waar mag je niet in, plus je volgende boss.
// null tot levels, wiki-advies en gear er zijn, zodat er nooit even een verkeerd oordeel staat.
export function useBossBoard(bosses, on = true) {
  const { player } = useApp();
  const prep = usePrep(on ? bosses : { ...bosses, plan: null });
  const list = bosses.plan?.list, judge = prep.full;
  const board = useMemo(() => (on && list && judge ? bossBoard(list, (x) => judge(x)) : null), [on, list, judge]);
  const xp = useMemo(() => Object.fromEntries((player.data?.skills || []).map((s) => [s.name, s.xp])), [player.data]);
  const next = useMemo(() => (board ? nextOf(list, board, (s) => xp[s]) : null), [board, list, xp]);
  return { prep, board, next, xp, error: prep.error };
}

export function usePrep(bosses, opt) {
  const { game } = useApp(), old = game === 'osrs';
  const a = useNewPrep(old ? { ...bosses, plan: null } : bosses, opt), b = useOldPrep(old ? bosses : { ...bosses, plan: null });
  return old ? b : a;
}
// OSRS: geen tiers, maar de gear-lijst van de wiki per boss
function useOldPrep({ plan, data, book }) {
  const { rsn, levels, player, settings, rs3log, wealth, gear: gearCfg, update } = useApp();
  const on = !!plan, key = acctKey('osrs', rsn), log = rs3log?.[key], iron = settings.acct?.osrs?.iron ?? player.data?.ironman ?? false, cash = wealth?.[key]?.cash ?? null;
  const prep = useAsync(() => gameData('prep', 'osrs'), [on], { enabled: on });
  const own = log?.own || EMPTY, coll = log?.coll || EMPTY, owned = useMemo(() => new Set(own), [own]), manual = useMemo(() => new Set(coll), [coll]);
  const auto = useMemo(() => (prep.data ? collFromIds(player.data?.collectionLog, bossesOf('osrs'), prep.data.bosses) : new Set()), [prep.data, player.data]);
  const price = useMemo(() => (n) => gePrice(book?.data, n), [book?.data]);
  const judge = useMemo(() => (on && prep.data && (book?.data || book?.error) ? (x, chosen = null) => judgeOld(x, { prep: prep.data, levels, chosen, owned, price, cash, iron }) : null), [on, prep.data, book?.data, book?.error, levels, owned, price, cash, iron]);
  const collection = (x) => {
    const drops = (b) => (b.raid ? null : data.data?.bosses?.[b.key]), same = plan.list.filter((y) => y !== x && P.logKey(y.b.key) === P.logKey(x.b.key));
    return P.collectionOf({ b: x.b, prep: prep.data?.bosses?.[x.b.key], drops: drops(x.b), manual, auto, kills: x.logged, others: same.map((y) => ({ b: y.b, drops: drops(y.b), kills: y.logged })) });
  };
  const flip = (field, names, force = null) => update('rs3log', (all) => { const cur = new Set(all?.[key]?.[field] || []); for (const n of names) { if (force ?? !cur.has(n)) cur.add(n); else cur.delete(n); } return { ...(all || {}), [key]: { ...((all || {})[key] || {}), [field]: [...cur] } }; });
  const setStyle = (s) => update('gear', (g) => ({ ...(g || {}), osrs: { ...((g || {}).osrs || {}), bossStyle: s } }));
  return { full: judge, ready: !!prep.data, error: prep.error, retry: prep.reload, gearLoading: false, gearError: null, judge, collection, loot: () => null, owned, crafted: new Set(), iron, prefer: gearCfg?.osrs?.bossStyle || null, setStyle, price, toggleOwn: (names, force) => flip('own', names, force), toggleColl: (id) => flip('coll', [].concat(id)) };
}
function useNewPrep({ plan, data, book, value, ach = null }, { gear = true } = {}) {
  const { game, rsn, levels, questMap, player, settings, advlog, rs3log, gear: gearCfg, update } = useApp();
  const on = game === 'rs3' && !!plan;
  const key = acctKey('rs3', rsn);
  const log = rs3log?.[key];
  const iron = settings.acct?.rs3?.iron ?? player.data?.ironman ?? false;
  const prep = useAsync(() => rs3Data('prep'), [on], { enabled: on });
  const items = useAsync(() => rs3Data('gear'), [on, gear], { enabled: on && gear });
  const own = log?.own || EMPTY, crafted = log?.necroCrafted || EMPTY, coll = log?.coll || EMPTY;
  const owned = useMemo(() => new Set([...own, ...crafted]), [own, crafted]);
  const manual = useMemo(() => new Set(coll), [coll]);
  const stored = advlog?.[key];
  const auto = useMemo(() => (prep.data ? new Set([...P.collFromLog(mergeLog(stored || [], player.data?.activities) || stored || [], RS3_BOSSES, prep.data.bosses), ...collFacts(ach, player.data?.achIds, prep.data.bosses)]) : new Set()), [prep.data, stored, player.data, ach]);

  const price = (n) => gePrice(book.data, n);
  // Per stijl de gear die je kunt krijgen; pas uitrekenen als een boss die stijl nodig heeft
  const styleGear = useMemo(() => {
    if (!items.data || (!book.data && !book.error)) return null;
    const cache = {};
    return (s) => (cache[s] ||= P.styleGear(items.data, s, {
      levels: levels || {}, questDone: (q) => questStatus(questMap, q) === 'done',
      price: (n) => gePrice(book.data, n), cost: (r) => (book.data ? recipeCost(r, book.data) : { cost: 0, missing: (r.m || []).map(([n]) => n) }), upkeep: () => null,
    }));
  }, [items.data, book.data, book.error, levels, questMap]);

  const prefer = gearCfg?.rs3?.bossStyle || null;
  const judge = useMemo(() => {
    if (!on || !prep.data) return null;
    return (x, chosen = null) => {
      const p = prep.data.bosses?.[x.b.key] || null;
      const options = P.styleOptions(x.b, p, levels);
      const style = P.pickStyle(options, chosen);
      const rec = P.recOf(x.b, p);
      const list = styleGear ? styleGear(style) : null;
      const doll = list ? P.gearDoll({ items: list, owned, rec, iron, level: P.styleLevel(levels, style), style }) : null;
      // Zonder gear-data: alleen wat je met je levels zou kunnen dragen
      const d = doll || (items.error ? { weaponTier: null, armourTier: null, canWeapon: P.styleLevel(levels, style), canArmour: levels?.Defence ?? 1 } : null);
      return { p, options, style, rec, items: list, doll, a: P.assess({ x, prep: p, levels, style, doll: d, owned }) };
    };
  }, [on, prep.data, levels, styleGear, owned, iron, items.error]);

  const collection = (x) => {
    const same = plan.list.filter((y) => y !== x && P.logKey(y.b.key) === P.logKey(x.b.key));
    const drops = (b) => data.data?.bosses?.[b.key];
    return P.collectionOf({ b: x.b, prep: prep.data?.bosses?.[x.b.key], drops: drops(x.b), manual, auto, kills: x.logged, others: same.map((y) => ({ b: y.b, drops: drops(y.b), kills: y.logged })) });
  };
  const loot = (x, r) => (r?.items && data.data ? P.lootUpgrades({ items: r.items, drops: data.data.bosses?.[x.b.key], log: r.p?.log, doll: r.doll, rec: r.rec, ev: value(x.b).ev, price, row: (n) => book.data?.byName?.[n.toLowerCase()] }) : null);

  const flip = (field, names, force = null) => update('rs3log', (all) => {
    const cur = new Set(all?.[key]?.[field] || []);
    for (const n of names) { if (force ?? !cur.has(n)) cur.add(n); else cur.delete(n); }
    return { ...(all || {}), [key]: { ...((all || {})[key] || {}), [field]: [...cur] } };
  });
  const setStyle = (s) => update('gear', (g) => ({ ...(g || {}), rs3: { ...((g || {}).rs3 || {}), bossStyle: s } }));
  const full = styleGear || items.error ? judge : null;
  return { full, ready: !!prep.data, error: prep.error, retry: prep.reload, gearLoading: gear && !styleGear && !items.error, gearError: items.error, judge, collection, loot, owned, crafted: new Set(crafted), iron, prefer, setStyle, price, toggleOwn: (names, force) => flip('own', names, force), toggleColl: (id) => flip('coll', [id]), setColl: (ids, on) => flip('coll', ids, on) };
}
