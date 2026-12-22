// Wijzigingen van de AI (via de AI-koppeling) toepassen en terugdraaien. Puur rekenwerk: elke functie geeft een lijst
// [opslagsleutel, (huidige waarde) => nieuwe waarde] terug, die de app met update() uitvoert. Zo gebruiken de toast
// met "Ongedaan maken" en het AI-logboek in Instellingen precies dezelfde logica.
import { applyAdj, removeAdj } from './wealth.js';
import { markDone, reopenGoal, removeGoal, restoreGoal, editSteps } from './goals.js';

export { AI_TOPICS, TOPIC_OF_KEY, TOOL_TOPIC, permsFrom } from '../../../server/shared/aiperms.js';

const onAcct = (acct, fn) => (all) => {
  const cur = all?.[acct];
  if (!cur) return all;
  const next = fn(cur);
  return next && next !== cur ? { ...(all || {}), [acct]: next } : all;
};

function holdQty(v, qty) {
  return (w) => {
    const list = [...(w.holdings || [])];
    const i = list.findIndex((h) => h.id === v.id);
    if (i >= 0) list[i] = { ...list[i], qty }; else if (qty > 0) list.push({ id: v.id, name: v.name, qty });
    return { ...w, holdings: list.filter((h) => h.qty > 0) };
  };
}

// { apply: [[key, fn]…], undo: [[key, fn]…] } of null als het event onbekend is
export function aiOps(ev) {
  const v = ev?.value;
  if (!v) return null;
  const k = ev.key;
  if (k === 'goals') {
    if (v.op === 'complete') return { apply: [['goals', (g) => markDone(g, [v.id], v.doneAt || Date.now(), { manual: true, doneBy: 'ai' })]], undo: [['goals', (g) => reopenGoal(g, v.id)]] };
    if (v.op === 'reopen') return { apply: [['goals', (g) => reopenGoal(g, v.id)]], undo: [['goals', (g) => markDone(g, [v.id], Date.now(), { manual: true })]] };
    if (v.op === 'remove') return { apply: [['goals', (g) => removeGoal(g, v.id).list]], undo: [['goals', (g) => restoreGoal(g, v.goal, v.index)]] };
    if (v.op === 'steps') return { apply: [['goals', (g) => editSteps(g, v.id, { done: v.done, undone: v.undone, add: v.add })]], undo: [['goals', (g) => editSteps(g, v.id, { done: v.undone, undone: v.done, drop: (v.add || []).map((s) => s.id) })]] };
    return { apply: [['goals', (g) => ((g || []).some((x) => x.id === v.id) ? g : [...(g || []), v])]], undo: [['goals', (g) => (g || []).filter((x) => x.id !== v.id)]] };
  }
  if (k === 'watchlist' && v.op === 'remove') {
    return {
      apply: [['watchlist', (wl) => ({ ...(wl || {}), [ev.game]: (wl?.[ev.game] || []).filter((x) => x.id !== v.item.id) })]],
      undo: [['watchlist', (wl) => {
        const cur = [...(wl?.[ev.game] || [])];
        if (cur.some((x) => x.id === v.item.id)) return wl;
        cur.splice(v.index >= 0 && v.index <= cur.length ? v.index : cur.length, 0, v.item);
        return { ...(wl || {}), [ev.game]: cur };
      }]],
    };
  }
  if (k === 'watchlist') {
    return {
      apply: [['watchlist', (wl) => { const cur = wl?.[ev.game] || []; return cur.some((x) => x.id === v.id) ? wl : { ...(wl || {}), [ev.game]: [...cur, v] }; }]],
      undo: [['watchlist', (wl) => ({ ...(wl || {}), [ev.game]: (wl?.[ev.game] || []).filter((x) => !(x.id === v.id && x.aiId === v.aiId)) })]],
    };
  }
  if (k === 'journal') return { apply: [['journal', (j) => ((j || []).some((x) => x.id === v.id) ? j : [v, ...(j || [])])]], undo: [['journal', (j) => (j || []).filter((x) => x.id !== v.id)]] };
  if (k === 'pathway') {
    return {
      apply: [['pathway', (p) => ({ ...(p || {}), [v.pk]: { ...((p || {})[v.pk] || {}), [v.stepId]: 'done' } })]],
      undo: [['pathway', (p) => {
        const cur = { ...((p || {})[v.pk] || {}) };
        delete cur[v.stepId];
        const next = { ...(p || {}), [v.pk]: cur };
        if (!Object.keys(cur).length) delete next[v.pk];
        return next;
      }]],
    };
  }
  if (k === 'wealth') {
    const acct = v.acct;
    if (v.op === 'adj') return { apply: [['wealth', onAcct(acct, (w) => applyAdj(w, [v.adj]))]], undo: [['wealth', onAcct(acct, (w) => removeAdj(w, [v.adj.id]))]] };
    if (v.op === 'cash') {
      return {
        apply: [['wealth', (all) => ({ ...(all || {}), [acct]: { hist: [], holdings: [], ...((all || {})[acct] || {}), cash: v.cash, cashAt: v.cashAt } })]],
        undo: [['wealth', onAcct(acct, (w) => (w.cashAt === v.cashAt ? { ...w, cash: v.prev?.cash ?? null, cashAt: v.prev?.cashAt ?? null } : w))]],
      };
    }
    if (v.op === 'hold') return { apply: [['wealth', onAcct(acct, holdQty(v, v.qty))]], undo: [['wealth', onAcct(acct, holdQty(v, v.prev || 0))]] };
    return null;
  }
  if (k === 'sessions') {
    if (v.op === 'start') return { apply: [['sessions', (ss) => (ss?.active ? ss : { ...(ss || {}), active: v.active })]], undo: [['sessions', (ss) => (ss?.active?.startedAt === v.active.startedAt ? { ...ss, active: null } : ss)]] };
    if (v.op === 'stop') {
      return {
        apply: [['sessions', (ss) => ((ss?.history || []).some((h) => h.id === v.entry.id) ? ss : { active: ss?.active?.startedAt === v.prev.startedAt ? null : ss?.active || null, history: [v.entry, ...((ss?.history) || [])].slice(0, 1500) })]],
        undo: [['sessions', (ss) => ({ active: ss?.active || v.prev, history: (ss?.history || []).filter((h) => h.id !== v.entry.id) })]],
      };
    }
    return null;
  }
  if (k === 'pins') {
    return {
      apply: [['pins', (all) => ((all?.[ev.game] || []).some((x) => x.id === v.id) ? all : { ...(all || {}), [ev.game]: [...((all || {})[ev.game] || []), v] })]],
      undo: [['pins', (all) => ({ ...(all || {}), [ev.game]: ((all || {})[ev.game] || []).filter((x) => x.id !== v.id) })]],
    };
  }
  if (k === 'rs3log') {
    const edit = (fn) => (all) => { const cur = (all || {})[v.acct] || {}; return { ...(all || {}), [v.acct]: { ...cur, [v.field]: fn(new Set(cur[v.field] || [])) } }; };
    const put = ['rs3log', edit((have) => { v.names.forEach((n) => have.add(n)); return [...have]; })];
    const pull = ['rs3log', edit((have) => { v.names.forEach((n) => have.delete(n)); return [...have]; })];
    return v.op === 'remove' ? { apply: [pull], undo: [put] } : { apply: [put], undo: [pull] };
  }
  if (k === 'lodestones') {
    return {
      apply: [['lodestones', (all) => ({ ...(all || {}), [v.acct]: v.ids })]],
      undo: [['lodestones', (all) => { const next = { ...(all || {}) }; if (v.prev) next[v.acct] = v.prev; else delete next[v.acct]; return next; }]],
    };
  }
  return null;
}
