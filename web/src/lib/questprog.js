// Voortgang per quest, per account. Los van de grote store: het kleine venster (een eigen venster) leest en schrijft hetzelfde.
import { curGame } from './games.js';
import { useMemo, useSyncExternalStore } from 'react';
import { storeGet } from './api.js';
import { storeChange } from './sync.js';
import { normTitle } from './format.js';

const KEY = 'questprog', KEEP = 60;
let data = null, timer = null, loading = null;
const subs = new Set();
const chan = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('tick:questprog');
chan?.unref?.(); // alleen in Node (tests): niet openhouden
const emit = () => subs.forEach((f) => f());
// Per quest wint de nieuwste stand; zo mist een net geopend venster niets wat het andere nog niet had opgeslagen
export function merge(a, b) {
  const out = { ...(a || {}) };
  for (const [acct, qs] of Object.entries(b || {})) { out[acct] = { ...(out[acct] || {}) }; for (const [q, v] of Object.entries(qs || {})) if (!(out[acct][q]?.at > v?.at)) out[acct][q] = v; }
  return out;
}
if (chan) chan.onmessage = (e) => {
  const m = e.data || {};
  if (m.hello) { if (data) chan.postMessage({ all: data }); return; }
  if (!m.all) return;
  data = merge(data, m.all);
  emit();
};
const load = () => { loading ||= storeGet(KEY).catch(() => null).then((v) => { data = merge(v, data); emit(); chan?.postMessage({ hello: 1 }); }); return loading; };
// Een ander apparaat heeft een stap afgevinkt
if (typeof window !== 'undefined') window.addEventListener?.('tick:store', (e) => { if (data && ['*', KEY].includes(e.detail?.key)) storeGet(KEY).then((v) => { data = merge(data, v); emit(); }, () => {}); });
const sub = (f) => { subs.add(f); load(); return () => subs.delete(f); };

export const acctOf = (rsn) => `${curGame()}:${String(rsn || '').trim().toLowerCase()}`;
export function setProg(acct, title, patch) {
  const q = normTitle(title), old = data?.[acct]?.[q] || { t: title, d: [], p: [] };
  const v = { ...old, ...(typeof patch === 'function' ? patch(old) : patch), t: title, at: Date.now() };
  let mine = { ...(data?.[acct] || {}), [q]: v };
  const l = Object.entries(mine);
  if (l.length > KEEP) mine = Object.fromEntries(l.sort((a, b) => b[1].at - a[1].at).slice(0, KEEP));
  data = { ...(data || {}), [acct]: mine };
  chan?.postMessage({ all: { [acct]: { [q]: v } } });
  clearTimeout(timer);
  timer = setTimeout(() => storeChange(KEY, (saved) => merge(saved, data)).catch(() => {}), 250);
  emit();
}
const snap = () => data;
export function useProgress(acct) {
  const d = useSyncExternalStore(sub, snap);
  return { ready: !!d, map: d?.[acct] || null };
}
// d = gedane stappen, c = de stap waar je bent, p = wat je al bij je hebt, n = aantal stappen
export function useQuestProg(acct, title) {
  const { ready, map } = useProgress(acct);
  const v = map?.[normTitle(title)] || null;
  return useMemo(() => ({ ready, v, done: new Set(v?.d || []), pack: new Set(v?.p || []), set: (patch) => setProg(acct, title, patch) }), [ready, v, acct, title]);
}
// Quests waar je middenin zit, laatste eerst
export const busy = (map, isDone = () => false) => Object.values(map || {}).filter((x) => x.n && x.d?.length && x.d.length < x.n && !isDone(x.t)).sort((a, b) => b.at - a.at);
