// House planner: jouw levels, quests, lodestones en GE-prijzen bij elkaar. Het rekenwerk staat in server/shared/house.js.
import { useMemo } from 'react';
import { useApp, acctKey } from './store.jsx';
import { usePriceBook } from './pricebook.js';
import { questStatus } from './wiki.js';
import { useLodes } from './useLodes.js';
import { housePlan, GOALS, MAX_LEVEL } from '../../../server/shared/house.js';

const NONE = {};
export function useHouse(tryLevel) {
  const { game, rsn, house, levels, questMap, update } = useApp(), acct = acctKey('rs3', rsn), saved = house?.[acct] || NONE, on = game === 'rs3';
  const book = usePriceBook(on ? 'rs3' : null), { mine: lodes } = useLodes();
  const own = levels?.Construction ?? null, level = Math.min(MAX_LEVEL, tryLevel ?? own ?? 1), goal = GOALS.includes(saved.goal) ? saved.goal : 'alles', have = saved.have || NONE, portals = saved.portals || NONE;
  const plan = useMemo(() => {
    if (!on) return null;
    const questOf = (q) => questStatus(questMap, q), all = Object.values(questMap || {});
    // Instant buy, want dat betaal je als je het nu koopt
    const price = (n) => { const r = book.data?.byName[n.toLowerCase()]; return r ? r.buy ?? r.price ?? null : null; };
    return housePlan({ level, goal, levels, have, questOf, questCape: all.length > 150 ? all.every((s) => s === 'done') : null, lodes, price, planned: { portals } });
  }, [on, level, goal, levels, have, questMap, lodes, book.data, portals]);
  const set = (patch) => update('house', (all) => { const cur = (all || {})[acct] || {}; return { ...(all || {}), [acct]: { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) } }; });
  const flip = (key, id, v) => set((c) => { const m = { ...(c[key] || {}) }; if (m[id] === v) delete m[id]; else m[id] = v; return { [key]: m }; });
  return { plan, level, own, goal, portals, book, start: questStatus(questMap, "There's No Place Like Home..."), setGoal: (g) => set({ goal: g }), tick: (x) => flip('have', x.id, x.n), tickPortal: (n) => flip('portals', n, true) };
}
