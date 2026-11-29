import { useEffect } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { usePriceBook } from '../lib/pricebook.js';
import { wealthNow, recordDay } from '../lib/wealth.js';

// Bewaart elke dag de stand van je vermogen (als je het hebt ingevuld), ook als je de pagina niet opent.
export default function WealthWatcher() {
  const { game, rsn, wealth, journal, settings, update } = useApp();
  const key = rsn ? acctKey(game, rsn) : null;
  const w = key ? wealth?.[key] : null;
  const book = usePriceBook(w ? game : null);
  useEffect(() => {
    if (!w || !book.data) return;
    const now = wealthNow(w, journal, game, key, settings, book.data);
    if (!recordDay(w, now)) return;
    update('wealth', (all) => {
      const cur = all?.[key];
      const next = recordDay(cur, wealthNow(cur, journal, game, key, settings, book.data));
      return next ? { ...(all || {}), [key]: next } : all;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.data, key, w?.cash, w?.cashAt, w?.holdings, journal]);
  return null;
}
