// De boss-ladder voor het actieve RS3-account (gedeeld door de ladder en het Overzicht)
import { useMemo } from 'react';
import { useApp, acctKey } from './store.jsx';
import { useAsync } from './api.js';
import { rs3Data, gePrice } from './rs3cost.js';
import { usePriceBook } from './pricebook.js';
import { questStatus } from './wiki.js';
import { mergeLog, killTally } from './advlog.js';
import { ladder, bossValue } from './bosses.js';

export function useBosses(enabled = true) {
  const { game, levels, questMap, player, rsn, advlog, rs3log, update } = useApp();
  const on = enabled && game === 'rs3';
  const key = acctKey('rs3', rsn);
  const data = useAsync(() => rs3Data('bosses'), [on], { enabled: on });
  const book = usePriceBook(on ? 'rs3' : null);
  const manual = rs3log?.[key]?.bosses || null;
  const plan = useMemo(() => {
    if (!on || !player.data?.skills?.length) return null;
    const stored = advlog?.[key] || [];
    return ladder({ levels, tally: killTally(mergeLog(stored, player.data?.activities) || stored), manual: manual || [], questDone: (q) => { const s = questStatus(questMap, q); return s == null ? null : s === 'done'; } });
  }, [on, levels, questMap, player.data, advlog, key, manual]);
  const value = (b) => bossValue(b, data.data?.bosses?.[b.key], (n) => gePrice(book.data, n));
  const toggle = (k) => update('rs3log', (all) => {
    const cur = new Set(all?.[key]?.bosses || []);
    if (cur.has(k)) cur.delete(k); else cur.add(k);
    return { ...(all || {}), [key]: { ...((all || {})[key] || {}), bosses: [...cur] } };
  });
  return { plan, data, book, value, toggle, manual: manual || [] };
}
