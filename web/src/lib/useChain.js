import { useMemo } from 'react';
import { useApp, acctKey } from './store.jsx';
import { useAsync } from './api.js';
import { rs3Data } from './rs3cost.js';
import { questStatus } from './wiki.js';
import { gearState, armourOf } from './gearstate.js';
import { chainOf } from './chain.js';

// B = useBrain(). Zo rekenen Gear, Money en Skills met precies dezelfde boss, cash en methode.
export function useChain(B, on = true) {
  const { game, rsn, levels, questMap, rs3log, gear: cfg } = useApp();
  const go = on && game === 'rs3' && !!rsn && B.ready, key = acctKey('rs3', rsn), log = rs3log?.[key], book = B.bosses.book?.data;
  const items = useAsync(() => rs3Data('gear'), [go], { enabled: go });
  const next = B.nextBoss, full = B.prep?.full;
  const style = useMemo(() => String((go && next && full?.(next.x)?.style) || 'necromancy').toLowerCase(), [go, next, full]);
  const gear = useMemo(() => (go && items.data && book ? gearState({ data: items.data, book, style, armour: armourOf(cfg?.rs3, style), levels: levels || {}, questDone: (q) => questStatus(questMap, q) === 'done', owned: new Set([...(log?.own || []), ...(log?.necroCrafted || [])]), wear: cfg?.rs3?.wear?.[style], cash: B.cash }) : null), [go, items.data, book, style, cfg, levels, questMap, log, B.cash]);
  return useMemo(() => (go && !B.busy && gear ? chainOf({ next, gear, style, cash: B.cash, money: B.brain?.of('money')?.money || null, skill: B.brain?.of('skill') || null, levels: levels || {} }) : null), [go, B.busy, gear, next, style, B.cash, B.brain, levels]);
}
