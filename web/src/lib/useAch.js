// Alle RS3-achievements, beoordeeld voor het actieve account (gedeeld door Achievements, Comp cape en de quest helper)
import { useCallback, useMemo } from 'react';
import { useApp, acctKey } from './store.jsx';
import { useAsync } from './api.js';
import { rs3Data } from './rs3cost.js';
import { questStatus } from './wiki.js';
import { judgeAch } from './rs3ach.js';

// asDone: een quest die je net af hebt, ook als de bronnen dat nog niet weten
export function useAch(enabled = true, asDone = null) {
  const { game, levels, questMap, rsn, rs3log, update, player } = useApp();
  const on = enabled && game === 'rs3', key = acctKey('rs3', rsn);
  const data = useAsync(() => rs3Data('ach'), [on], { enabled: on });
  const synced = player.data?.achIds?.length ? player.data.achIds : null, mine = rs3log?.[key]?.achDone;
  const judged = useMemo(() => (on && data.data ? judgeAch(data.data.achievements, { levels: levels || {}, quest: (t) => (t === asDone ? 'done' : questStatus(questMap, t)), done: new Set(mine || []), syncedIds: synced }) : null), [on, data.data, levels, questMap, mine, synced, asDone]);
  const toggle = useCallback((n) => update('rs3log', (all) => {
    const cur = new Set(all?.[key]?.achDone || []);
    if (cur.has(n)) cur.delete(n); else cur.add(n);
    return { ...(all || {}), [key]: { ...((all || {})[key] || {}), achDone: [...cur] } };
  }), [update, key]);
  return { judged, data, toggle, synced: !!synced };
}
