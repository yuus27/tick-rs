import { useEffect } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { usePriceBook } from '../lib/pricebook.js';
import { wealthNow, recordDay } from '../lib/wealth.js';
import { checkPrices, everyOf } from '../lib/count.js';

// Bewaart elke dag de stand van je vermogen (als je het hebt ingevuld), ook als je de pagina niet opent.
// In RS3 vergelijkt hij je duurste items ook met de GE, zo vaak als jij kiest (elk uur tot één keer per dag).
export default function WealthWatcher() {
  const { game, rsn, wealth, journal, settings, update } = useApp();
  const key = rsn ? acctKey(game, rsn) : null;
  const w = key ? wealth?.[key] : null;
  const book = usePriceBook(w ? game : null);
  const hours = everyOf(settings), last = w?.checks?.at(-1)?.t || 0, watch = game === 'rs3' && !!w?.holdings?.length, reload = book.reload;
  // Is het weer tijd? Haal dan verse prijzen op. De controle zelf gebeurt hieronder, zodra ze binnen zijn.
  useEffect(() => {
    if (!watch) return undefined;
    const due = () => { if (Date.now() - last >= hours * 36e5) reload(); };
    const t = setInterval(due, 60e3);
    return () => clearInterval(t);
  }, [watch, hours, last, reload]);
  useEffect(() => {
    if (!watch || !book.data || Date.now() - book.data.at > 10 * 60e3) return;
    if (!checkPrices(w, book.data, hours)) return;
    update('wealth', (all) => { const next = checkPrices(all?.[key], book.data, hours); return next ? { ...(all || {}), [key]: next } : all; });
  }, [watch, book.data, hours, w, key, update]);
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
  }, [book.data, key, w?.cash, w?.cashAt, w?.holdings, w?.other, journal]);
  return null;
}
