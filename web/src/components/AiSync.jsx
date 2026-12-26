import { useEffect, useRef } from 'react';
import { useApp } from '../lib/store.jsx';
import { applyAdj, removeAdj } from '../lib/wealth.js';
import { short } from '../lib/format.js';
import { aiOps } from '../lib/aiops.js';
import { storeChange } from '../lib/sync.js';

// In het AI-logboek onthouden dat deze wijziging is teruggedraaid
export async function markUndone(id) {
  if (!id) return;
  await storeChange('ailog', (log) => (Array.isArray(log) ? log.map((e) => (e.id === id ? { ...e, undoneAt: Date.now() } : e)) : undefined)).catch(() => {});
  window.dispatchEvent(new Event('tick:ailog'));
}

const signed = (v) => `${v >= 0 ? '+' : '−'}${short(Math.abs(v))}`;
const onAcct = (up, acct, fn) => up('wealth', (all) => {
  const cur = all?.[acct];
  if (!cur) return all;
  const next = fn(cur);
  return next && next !== cur ? { ...(all || {}), [acct]: next } : all;
});

// Luistert naar de server: heeft de AI (via de AI-koppeling) iets toegevoegd, dan passen we dat hier in het
// geheugen van de app toe. Zo overschrijft de volgende opslag van de app de toevoeging niet, en zie je het meteen.
export default function AiSync() {
  const { update, toast } = useApp();
  const api = useRef({ update, toast });
  api.current = { update, toast };

  useEffect(() => {
    if (typeof EventSource === 'undefined') return undefined;
    const es = new EventSource('/api/events');
    // Na de eerste keer betekent 'open': de verbinding was weg, dus er kan iets gemist zijn
    let first = true;
    es.onopen = () => { if (!first) window.dispatchEvent(new Event('tick:online')); first = false; };
    es.onmessage = (m) => {
      let ev;
      try { ev = JSON.parse(m.data); } catch { return; }
      if (ev?.type === 'store') { window.dispatchEvent(new CustomEvent('tick:store', { detail: ev })); return; }
      const { update: up, toast: tt } = api.current;
      // GE-sync (Flipping Utilities): nieuwe aan- en verkopen
      if (ev?.type === 'ge' && ev.key && Array.isArray(ev.adj) && ev.adj.length) {
        onAcct(up, ev.key, (w) => applyAdj(w, ev.adj));
        const sum = ev.adj.reduce((a, x) => a + x.amt, 0);
        const sells = ev.adj.filter((x) => x.side === 'sell').length;
        const buys = ev.adj.length - sells;
        const what = ev.adj.length === 1 ? `${ev.adj[0].side === 'sell' ? 'verkocht' : 'gekocht'}: ${ev.adj[0].qty}× ${ev.adj[0].name}` : [sells && `${sells} verkoop${sells === 1 ? '' : 'en'}`, buys && `${buys} aankoop${buys === 1 ? '' : 'en'}`].filter(Boolean).join(', ');
        const ids = ev.adj.map((x) => x.id);
        tt(`GE ${what} · ${signed(sum)} cash`, {
          kind: 'ai',
          ms: 9000,
          action: { label: 'Ongedaan maken', run: () => { onAcct(up, ev.key, (w) => removeAdj(w, ids)); tt('Ongedaan gemaakt', 'ok'); } },
        });
        return;
      }
      if (ev?.type !== 'ai' || !ev.value) return;
      window.dispatchEvent(new Event('tick:ailog'));
      const ops = aiOps(ev);
      if (!ops) return;
      for (const [key, fn] of ops.apply) up(key, fn);
      const undo = () => { for (const [key, fn] of ops.undo) up(key, fn); markUndone(ev.id); };
      tt(['sessions', 'lodestones', 'rs3log'].includes(ev.key) ? `AI: ${ev.summary}` : `AI heeft ${ev.key === 'wealth' ? 'bijgewerkt' : 'toegevoegd'}: ${ev.summary}`, {
        kind: 'ai',
        ms: 9000,
        action: { label: 'Ongedaan maken', run: () => { undo(); tt('Ongedaan gemaakt', 'ok'); } },
      });
    };
    return () => es.close();
  }, []);

  return null;
}
