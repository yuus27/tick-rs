// Achievements in het kleine venster. Dat venster heeft geen eigen opslag: een vinkje gaat naar het grote venster, dat het bewaart.
// Staat er geen groot venster open, dan schrijft het kleine venster het zelf weg.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { storeGet, playerApi, useAsync } from './api.js';
import { storeChange } from './sync.js';
import { normalizeLevels, acctKey } from './store.jsx';
import { rs3Data } from './rs3cost.js';
import { questStatus } from './wiki.js';
import { judgeAch } from './rs3ach.js';

const NAME = 'tick:ach';
const flip = (all, key, n, on) => { const cur = new Set(all?.[key]?.achDone || []); if (on) cur.add(n); else cur.delete(n); return { ...(all || {}), [key]: { ...((all || {})[key] || {}), achDone: [...cur] } }; };
export function useMiniAch(rsn, asDone = null) {
  const key = acctKey('rs3', rsn), on = !!rsn;
  const data = useAsync(() => rs3Data('ach'), [on], { enabled: on }), pl = useAsync(() => playerApi('rs3', rsn), [rsn], { enabled: on });
  const log = useAsync(() => storeGet('rs3log'), [key], { enabled: on }), man = useAsync(() => storeGet('quests'), [key], { enabled: on });
  const [mine, setMine] = useState(null);
  useEffect(() => { if (!log.loading) setMine(log.data?.[key]?.achDone || []); }, [log.loading, log.data, key]);
  const judged = useMemo(() => {
    if (!data.data || !pl.data || !mine) return null;
    const p = normalizeLevels('rs3', pl.data), quests = { ...(p.quests || {}), ...(man.data?.[key] || {}) };
    return judgeAch(data.data.achievements, { levels: Object.fromEntries(p.skills.map((s) => [s.name, s.level])), quest: (t) => (t === asDone ? 'done' : questStatus(quests, t)), done: new Set(mine), syncedIds: p.achIds?.length ? p.achIds : null });
  }, [data.data, pl.data, man.data, mine, key, asDone]);
  const toggle = useCallback((n) => {
    const want = !(mine || []).includes(n);
    setMine((m) => (want ? [...(m || []), n] : (m || []).filter((x) => x !== n)));
    let heard = false, ch = null;
    try { ch = new BroadcastChannel(NAME); ch.onmessage = (e) => { if (e.data?.ok) heard = true; }; ch.postMessage({ key, n, on: want }); } catch { /* geen kanaal */ }
    setTimeout(() => { ch?.close(); if (!heard) storeChange('rs3log', (all) => flip(all, key, n, want)).catch(() => {}); }, 500);
  }, [key, mine]);
  return { judged, toggle };
}
// In het grote venster: luisteren naar vinkjes uit het kleine
export function useAchFromMini(update) {
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const ch = new BroadcastChannel(NAME);
    ch.onmessage = (e) => { const { key, n, on } = e.data || {}; if (!key || !n) return; update('rs3log', (all) => flip(all, key, n, on)); ch.postMessage({ ok: 1 }); };
    return () => ch.close();
  }, [update]);
}
