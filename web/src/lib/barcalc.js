// Vraagt een bar aan de werker, en onthoudt wat al is uitgerekend. Lukt een werker niet, dan rekent tick. het zelf uit.
import { useEffect, useState } from 'react';
import { barFor } from '../../../server/shared/actionbars.js';

let worker, count = 0;
const open = new Map(), done = new Map();
const start = () => {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./barworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { const j = open.get(e.data.id); open.delete(e.data.id); if (e.data.bar) j?.ok(e.data.bar); else j?.self(); };
    worker.onerror = () => { worker = null; for (const j of open.values()) j.self(); open.clear(); };
  } catch { worker = null; }
  return worker;
};
const ask = (key, style, me) => {
  if (done.has(key)) return done.get(key);
  const p = new Promise((ok) => {
    const self = () => ok(barFor(style, me)), w = start();
    if (!w) { setTimeout(self, 0); return; }
    open.set(++count, { ok, self }); w.postMessage({ id: count, style, me });
  }).then((bar) => { p.bar = bar; return bar; });
  if (done.size > 60) done.delete(done.keys().next().value);
  done.set(key, p);
  return p;
};
// Zonder scherm eromheen, voor het brein: vast laten uitrekenen, en later kijken of hij er is
export const askBar = (style, me) => ask(JSON.stringify([style, me]), style, me);
export const readyBar = (style, me) => done.get(JSON.stringify([style, me]))?.bar || null;
// De bar bij wat je hebt. Tijdens het rekenen blijft de vorige staan; busy zegt dat er een nieuwe komt.
export function useBar(style, me, on = true) {
  const key = on ? JSON.stringify([style, me]) : '', [got, setGot] = useState(null);
  useEffect(() => {
    if (!key) return undefined;
    let live = true; const t = setTimeout(() => ask(key, style, me).then((bar) => live && setGot({ key, bar })), done.has(key) ? 0 : 60);
    return () => { live = false; clearTimeout(t); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = done.get(key)?.bar, bar = now || (got?.bar?.style === style ? got.bar : null);
  return { bar, busy: !!key && !now && got?.key !== key };
}
