// Het brein voor het actieve account. Haalt alles bij elkaar en geeft elke pagina dezelfde uitkomst.
import { useMemo } from 'react';
import { useApp, acctKey } from './store.jsx';
import { useAsync } from './api.js';
import { useQuestPlan } from './useQuestPlan.js';
import { useBosses } from './useBosses.js';
import { usePriceBook } from './pricebook.js';
import { useBossBoard } from './usePrep.js';
import { useFocus } from './useFocus.js';
import { loadMethods } from './intel.js';
import { useJudgedMethods } from './mmg.js';
import { useRealMethods } from './realprofit.js';
import { methodsFor } from './purse.js';
import { wealthNow } from './wealth.js';
import { unlockTracks } from './unlocks.js';
import { mergeLog } from './advlog.js';
import { readLog } from './logbook.js';
import { daysOnTop, dayKey } from './home.js';
import { playstyle, rank } from './brain.js';

// Wat je op je Overview wegklikt ("Niet vandaag") en wat er al dagen bovenaan stond. Alle pagina's lezen hetzelfde.
export const homeKey = (owner) => `tick.home.${owner}`;
export const loadHome = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch { return {}; } };

export function useBrain(enabled = true, { skip = null } = {}) {
  const { game, cfg, rsn, player, levels, questMap, goals, wealth, journal, settings, sessions, advlog } = useApp();
  const on = enabled && !!rsn, rs3 = game === 'rs3', owner = acctKey(game, rsn), w = wealth?.[owner];
  const { plan, data } = useQuestPlan(null, on), bosses = useBosses(on && rs3), B = useBossBoard(bosses, on && rs3), { skill: recent } = useFocus();
  const methods = useAsync(() => loadMethods(game, cfg), [on, game], { enabled: on });
  const J = useJudgedMethods(game, on ? methods.data?.methods : null, levels, questMap, { limit: 30 });
  const own = usePriceBook(on && !rs3 ? game : null), book = rs3 ? bosses.book?.data : own.data;
  const cash = useMemo(() => (on && w?.cash != null && book ? Math.max(0, wealthNow(w, journal, game, owner, settings, book).cashNow) : null), [on, w, book, journal, owner, settings]);
  const weak = useMemo(() => new Set(B.board ? [...B.board.later, ...B.board.locked].map((y) => y.x.b.key) : []), [B.board]);
  const R = useRealMethods(J.judged, { on, book, cash, settings, weak });
  const busy = on && ((methods.loading && !methods.data) || R.loading);
  const xp = useMemo(() => Object.fromEntries((player.data?.skills || []).map((s) => [s.name, s.xp])), [player.data]);
  const tracks = useMemo(() => (on && player.data ? unlockTracks({ quests: data.data?.quests || [], missing: plan?.missing || {}, bosses: bosses.plan?.list || [], methods: J.judged, levels, xp }) : []), [on, player.data, data.data, plan, bosses.plan, J.judged, levels, xp]);
  const money = useMemo(() => (busy ? [] : methodsFor(R.list)), [busy, R.list]);
  const stored = advlog?.[owner];
  const style = useMemo(() => playstyle({ hist: (sessions?.history || []).filter((h) => h.game === game), kills: readLog(mergeLog(stored, player.data?.activities) || stored || []).filter((e) => e.boss) }), [sessions?.history, stored, player.data]);
  // Pas een oordeel als levels, quests en bosses er zijn (of niet te laden waren), zodat er niet eerst iets anders staat
  const ready = on && !!player.data && (!rs3 || !!B.board || !!B.error) && (!!data.data || !!data.error) && !(methods.loading && !methods.data);
  const brain = useMemo(() => {
    if (!ready) return null;
    const mem = loadHome(homeKey(owner)), gone = skip || (mem.skip?.d === dayKey() ? mem.skip.ids : []);
    return rank({ route: plan?.route || [], quests: data.data?.quests || [], missing: plan?.missing || {}, tracks, boss: B.next, money, goals: (goals || []).filter((g) => !g.owner || g.owner === owner), list: bosses.plan?.list || [], levels: levels || {}, xp, style, recent, history: mem.top, skip: gone, onTop: daysOnTop });
  }, [ready, plan, data.data, tracks, B.next, money, goals, bosses.plan, levels, xp, style, recent, owner, skip]);
  return { brain, ready, busy, plan, questData: data, bosses, prep: B.prep, board: B.board, nextBoss: B.next, error: B.error, tracks, methods: R.list, money, cash, weak };
}
