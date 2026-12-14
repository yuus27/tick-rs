import { useEffect, useRef } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { dueResets } from '../lib/rs3ink.js';
import { href } from '../lib/router.js';

// Meldt het als een GE-koop-limiet (4 uur, zie de koop-limiet-timer op de Money-pagina) weer vrij is,
// ook als je op een andere pagina zit. Eén keer per venster: onthouden in rs3log[account].buysTold.
export default function LimitWatcher() {
  const { settings, rs3log, update, notify, toast } = useApp();
  const rsn = String(settings?.rs3Name || '').trim();
  const key = rsn ? acctKey('rs3', rsn) : null;
  const buys = key ? rs3log?.[key]?.buys || [] : [];
  const told = key ? rs3log?.[key]?.buysTold || [] : [];
  const ref = useRef({ buys, told });
  ref.current = { buys, told };

  useEffect(() => {
    if (!key || !buys.length) return;
    const check = () => {
      const { buys: b, told: t } = ref.current;
      const due = dueResets(b, new Set(t));
      if (!due.length) return;
      const now = Date.now();
      update('rs3log', (all) => {
        const cur = (all || {})[key] || {};
        const keep = (cur.buysTold || []).filter((k) => now - Number(k.split('@').pop()) < 24 * 3600e3);
        return { ...(all || {}), [key]: { ...cur, buysTold: [...new Set([...keep, ...due.map((d) => `${d.item}@${d.start}`)])] } };
      });
      for (const d of due) {
        // Langer dan een uur geleden vrijgekomen (app stond uit)? Alleen een stille regel in de bel.
        const fresh = now - d.resetAt < 3600e3;
        const msg = `Je koop-limiet voor ${d.item} is weer vrij`;
        notify({ key: `limit:${d.item}@${d.start}`, kind: 'price', game: 'rs3', title: 'Koop-limiet vrij', text: msg, href: href('money') });
        if (fresh) {
          toast(msg, { kind: 'info', ms: 6000 });
          if (settings?.notify && 'Notification' in window && Notification.permission === 'granted') {
            try { new Notification('tick. koop-limiet', { body: msg }); } catch { /* ok */ }
          }
        }
      }
    };
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, buys.length]);

  return null;
}
