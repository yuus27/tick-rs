// De boss-ladder voor het actieve RS3-account (gedeeld door de ladder en het Overzicht)
import { useMemo } from 'react';
import { useApp, acctKey } from './store.jsx';
import { useAsync } from './api.js';
import { rs3Data, gePrice } from './rs3cost.js';
import { usePriceBook } from './pricebook.js';
import { bossPlanFor } from './rs3plans.js';
import { bossValue } from './bosses.js';

export function useBosses(enabled = true) {
  const { game, levels, questMap, player, rsn, advlog, rs3log, update } = useApp();
  const on = enabled && game === 'rs3';
  const key = acctKey('rs3', rsn);
  const data = useAsync(() => rs3Data('bosses'), [on], { enabled: on });
  const book = usePriceBook(on ? 'rs3' : null);
  const synced = !!player.data?.achIds?.length;
  const ach = useAsync(() => rs3Data('ach'), [on && synced], { enabled: on && synced });
  const manual = rs3log?.[key]?.bosses || null;
  const plan = useMemo(() => {
    // Even wachten op je achievements, anders flitst er eerst een verkeerde ladder langs
    if (!on || !player.data?.skills?.length || (synced && !ach.data && !ach.error)) return null;
    return bossPlanFor({ player: player.data, levels, questMap, stored: advlog?.[key] || [], manual, ach: ach.data?.achievements || null });
  }, [on, synced, ach.data, ach.error, levels, questMap, player.data, advlog, key, manual]);
  const value = (b) => bossValue(b, data.data?.bosses?.[b.key], (n) => gePrice(book.data, n));
  const toggle = (k) => update('rs3log', (all) => {
    const cur = new Set(all?.[key]?.bosses || []);
    if (cur.has(k)) cur.delete(k); else cur.add(k);
    return { ...(all || {}), [key]: { ...((all || {})[key] || {}), bosses: [...cur] } };
  });
  return { plan, data, book, ach: ach.data?.achievements || null, value, toggle, manual: manual || [] };
}
