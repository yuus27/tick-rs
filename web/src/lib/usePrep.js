// Boss prep voor het actieve RS3-account: voegt stats, wiki-advies, je gear en je collection samen.
// De sommen staan in bossprep.js; dit bestand haalt alleen de gegevens op en bewaart wat je afvinkt.
import { useMemo } from 'react';
import { useApp, acctKey } from './store.jsx';
import { useAsync } from './api.js';
import { rs3Data, gePrice, recipeCost } from './rs3cost.js';
import { questStatus } from './wiki.js';
import { mergeLog } from './advlog.js';
import { RS3_BOSSES } from './bosses.js';
import * as P from './bossprep.js';
import { collFacts } from './bossproof.js';

const EMPTY = [];
export function usePrep({ plan, data, book, value, ach = null }, { gear = true } = {}) {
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
      return { p, options, style, rec, items: list, doll, a: P.assess({ x, prep: p, levels, style, doll, owned }) };
    };
  }, [on, prep.data, levels, styleGear, owned, iron]);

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
  return { ready: !!prep.data, error: prep.error, retry: prep.reload, gearLoading: gear && !styleGear && !items.error, gearError: items.error, judge, collection, loot, owned, crafted: new Set(crafted), iron, prefer, setStyle, price, toggleOwn: (names, force) => flip('own', names, force), toggleColl: (id) => flip('coll', [id]), setColl: (ids, on) => flip('coll', ids, on) };
}
