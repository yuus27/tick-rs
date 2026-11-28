import { useEffect, useRef } from 'react';
import { useApp } from '../lib/store.jsx';

// Luistert naar de server: heeft de AI (via de AI-koppeling) iets toegevoegd, dan passen we dat hier in het
// geheugen van de app toe. Zo overschrijft de volgende opslag van de app de toevoeging niet, en zie je het meteen.
export default function AiSync() {
  const { update, toast } = useApp();
  const api = useRef({ update, toast });
  api.current = { update, toast };

  useEffect(() => {
    if (typeof EventSource === 'undefined') return undefined;
    const es = new EventSource('/api/events');
    es.onmessage = (m) => {
      let ev;
      try { ev = JSON.parse(m.data); } catch { return; }
      if (ev?.type !== 'ai' || !ev.value) return;
      window.dispatchEvent(new Event('tick:ailog'));
      const { update: up, toast: tt } = api.current;
      const v = ev.value;
      let undo = null;
      if (ev.key === 'goals') {
        up('goals', (g) => ((g || []).some((x) => x.id === v.id) ? g : [...(g || []), v]));
        undo = () => up('goals', (g) => (g || []).filter((x) => x.id !== v.id));
      } else if (ev.key === 'watchlist') {
        up('watchlist', (wl) => {
          const cur = wl?.[ev.game] || [];
          return cur.some((x) => x.id === v.id) ? wl : { ...(wl || {}), [ev.game]: [...cur, v] };
        });
        undo = () => up('watchlist', (wl) => ({ ...(wl || {}), [ev.game]: (wl?.[ev.game] || []).filter((x) => !(x.id === v.id && x.aiId === v.aiId)) }));
      } else if (ev.key === 'journal') {
        up('journal', (j) => ((j || []).some((x) => x.id === v.id) ? j : [v, ...(j || [])]));
        undo = () => up('journal', (j) => (j || []).filter((x) => x.id !== v.id));
      } else if (ev.key === 'pathway') {
        up('pathway', (p) => ({ ...(p || {}), [v.pk]: { ...((p || {})[v.pk] || {}), [v.stepId]: 'done' } }));
        undo = () => up('pathway', (p) => {
          const cur = { ...((p || {})[v.pk] || {}) };
          delete cur[v.stepId];
          return { ...(p || {}), [v.pk]: cur };
        });
      } else return;
      tt(`AI heeft toegevoegd: ${ev.summary}`, {
        kind: 'ai',
        ms: 9000,
        action: { label: 'Ongedaan maken', run: () => { undo(); tt('Ongedaan gemaakt', 'ok'); } },
      });
    };
    return () => es.close();
  }, []);

  return null;
}
