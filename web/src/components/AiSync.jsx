import { useEffect, useRef } from 'react';
import { useApp } from '../lib/store.jsx';
import { applyAdj, removeAdj } from '../lib/wealth.js';
import { short } from '../lib/format.js';
import { markDone, reopenGoal, removeGoal, restoreGoal } from '../lib/goals.js';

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
    es.onmessage = (m) => {
      let ev;
      try { ev = JSON.parse(m.data); } catch { return; }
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
      const v = ev.value;
      let undo = null;
      if (ev.key === 'goals' && v.op === 'complete') {
        up('goals', (g) => markDone(g, [v.id], v.doneAt || Date.now(), { manual: true, doneBy: 'ai' }));
        undo = () => up('goals', (g) => reopenGoal(g, v.id));
      } else if (ev.key === 'goals' && v.op === 'reopen') {
        up('goals', (g) => reopenGoal(g, v.id));
        undo = () => up('goals', (g) => markDone(g, [v.id], Date.now(), { manual: true }));
      } else if (ev.key === 'goals' && v.op === 'remove') {
        up('goals', (g) => removeGoal(g, v.id).list);
        undo = () => up('goals', (g) => restoreGoal(g, v.goal, v.index));
      } else if (ev.key === 'goals') {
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
      } else if (ev.key === 'wealth') {
        const acct = v.acct;
        if (v.op === 'adj') {
          onAcct(up, acct, (w) => applyAdj(w, [v.adj]));
          undo = () => onAcct(up, acct, (w) => removeAdj(w, [v.adj.id]));
        } else if (v.op === 'cash') {
          up('wealth', (all) => ({ ...(all || {}), [acct]: { hist: [], holdings: [], ...((all || {})[acct] || {}), cash: v.cash, cashAt: v.cashAt } }));
          undo = () => onAcct(up, acct, (w) => (w.cashAt === v.cashAt ? { ...w, cash: v.prev?.cash ?? null, cashAt: v.prev?.cashAt ?? null } : w));
        } else if (v.op === 'hold') {
          const setQ = (w, qty) => {
            const list = [...(w.holdings || [])];
            const i = list.findIndex((h) => h.id === v.id);
            if (i >= 0) list[i] = { ...list[i], qty }; else if (qty > 0) list.push({ id: v.id, name: v.name, qty });
            return { ...w, holdings: list.filter((h) => h.qty > 0) };
          };
          onAcct(up, acct, (w) => setQ(w, v.qty));
          undo = () => onAcct(up, acct, (w) => setQ(w, v.prev || 0));
        } else return;
      } else if (ev.key === 'sessions') {
        if (v.op === 'start') {
          up('sessions', (ss) => (ss?.active ? ss : { ...(ss || {}), active: v.active }));
          undo = () => up('sessions', (ss) => (ss?.active?.startedAt === v.active.startedAt ? { ...ss, active: null } : ss));
        } else if (v.op === 'stop') {
          up('sessions', (ss) => ((ss?.history || []).some((h) => h.id === v.entry.id) ? ss : { active: ss?.active?.startedAt === v.prev.startedAt ? null : ss?.active || null, history: [v.entry, ...((ss?.history) || [])].slice(0, 200) }));
          undo = () => up('sessions', (ss) => ({ active: ss?.active || v.prev, history: (ss?.history || []).filter((h) => h.id !== v.entry.id) }));
        } else return;
      } else if (ev.key === 'pins') {
        up('pins', (all) => ((all?.[ev.game] || []).some((x) => x.id === v.id) ? all : { ...(all || {}), [ev.game]: [...((all || {})[ev.game] || []), v] }));
        undo = () => up('pins', (all) => ({ ...(all || {}), [ev.game]: ((all || {})[ev.game] || []).filter((x) => x.id !== v.id) }));
      } else if (ev.key === 'rs3log') {
        const edit = (fn) => up('rs3log', (all) => {
          const cur = (all || {})[v.acct] || {};
          return { ...(all || {}), [v.acct]: { ...cur, [v.field]: fn(new Set(cur[v.field] || [])) } };
        });
        edit((have) => { v.names.forEach((n) => have.add(n)); return [...have]; });
        undo = () => edit((have) => { v.names.forEach((n) => have.delete(n)); return [...have]; });
      } else if (ev.key === 'lodestones') {
        up('lodestones', (all) => ({ ...(all || {}), [v.acct]: v.ids }));
        undo = () => up('lodestones', (all) => {
          const next = { ...(all || {}) };
          if (v.prev) next[v.acct] = v.prev; else delete next[v.acct];
          return next;
        });
      } else return;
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
