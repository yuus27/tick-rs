// De boss-ladder voor het actieve account (gedeeld door de ladder en het Overzicht)
import { useMemo } from 'react';
import { useApp, acctKey } from './store.jsx';
import { useAsync } from './api.js';
import { rs3Data, gameData, gePrice } from './rs3cost.js';
import { usePriceBook } from './pricebook.js';
import { bossPlanFor } from './rs3plans.js';
import { bossValue, ladder } from './bosses.js';
import { questStatus } from './wiki.js';

export function useBosses(enabled = true) {
  const { game, levels, questMap, player, rsn, advlog, rs3log, update } = useApp();
  const on = enabled && !!game;
  const key = acctKey(game, rsn), old = game === 'osrs';
  const data = useAsync(() => gameData('bosses', game), [on, game], { enabled: on });
  const book = usePriceBook(on ? game : null);
  const synced = !old && !!player.data?.achIds?.length;
  const ach = useAsync(() => rs3Data('ach'), [on && synced], { enabled: on && synced });
  const manual = rs3log?.[key]?.bosses || null;
  const plan = useMemo(() => {
    // Even wachten op je achievements, anders flitst er eerst een verkeerde ladder langs
    if (!on || !player.data?.skills?.length || (synced && !ach.data && !ach.error)) return null;
    // OSRS: de hiscores weten precies hoe vaak je een boss versloeg
    if (old) return ladder({ levels, tally: (player.data.activities || []).filter((a) => a.score > 0).map((a) => ({ name: a.name, n: a.score })), manual: manual || [], questDone: (q, part) => { const s = questStatus(questMap, q); return s == null ? null : s === 'done' ? true : part && s === 'started' ? null : false; } });
    return bossPlanFor({ player: player.data, levels, questMap, stored: advlog?.[key] || [], manual, ach: ach.data?.achievements || null });
  }, [on, old, synced, ach.data, ach.error, levels, questMap, player.data, advlog, key, manual]);
  const value = (b) => bossValue(b, data.data?.bosses?.[b.key], (n) => gePrice(book.data, n));
  const toggle = (k) => update('rs3log', (all) => {
    const cur = new Set(all?.[key]?.bosses || []);
    if (cur.has(k)) cur.delete(k); else cur.add(k);
    return { ...(all || {}), [key]: { ...((all || {})[key] || {}), bosses: [...cur] } };
  });
  return { plan, data, book, ach: ach.data?.achievements || null, value, toggle, manual: manual || [] };
}
