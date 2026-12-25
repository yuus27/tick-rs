import { useEffect, useState } from 'react';
// Terug of vooruit gaan brengt je naar de plek waar je was. Elke stap in je geschiedenis krijgt een eigen nummer (history.state.k) en onthoudt zijn scrollpositie.
// Pagina's laden hun inhoud pas later, dus tick. probeert het tot de pagina lang genoeg is. Scroll je zelf, dan stopt hij meteen.
const KEY = 'tick.scroll', HOLD = 700, MAX = 6000;
let cur = null, pos = {}, job = 0, busy = false, timer = 0;

const keep = () => { clearTimeout(timer); timer = 0; try { const ks = Object.keys(pos).slice(-80); pos = Object.fromEntries(ks.map((k) => [k, pos[k]])); sessionStorage.setItem(KEY, JSON.stringify(pos)); } catch { /* geen opslag */ } };
const stop = () => { if (busy) { busy = false; cancelAnimationFrame(job); } };
export const isRestoring = () => busy;

function restore(y) {
  stop();
  busy = true;
  const t0 = performance.now();
  let good = 0;
  const step = (t) => {
    if (!busy) return;
    if (Math.abs(window.scrollY - y) > 2) { good = 0; window.scrollTo({ top: y, behavior: 'instant' }); }
    if (Math.abs(window.scrollY - y) <= 2) { good ||= t; if (t - good > HOLD) { stop(); return; } }
    if (t - t0 > MAX) { stop(); return; }
    job = requestAnimationFrame(step);
  };
  job = requestAnimationFrame(step);
}

// Een nieuwe stap krijgt een nummer; een stap die er al een heeft, is er een waar je naar terugkeert
function arrive() {
  const k = window.history.state?.k;
  if (k && k === cur) return;
  stop();
  if (k) { cur = k; if (pos[k] > 0) restore(pos[k]); return; }
  cur = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  window.history.replaceState({ ...window.history.state, k: cur }, '');
}

export function initScroll() {
  try { window.history.scrollRestoration = 'manual'; pos = JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch { pos = {}; }
  arrive();
  window.addEventListener('popstate', arrive);
  window.addEventListener('hashchange', arrive);
  window.addEventListener('scroll', () => { if (busy || !cur) return; const y = window.scrollY; delete pos[cur]; pos[cur] = y; timer ||= setTimeout(keep, 250); }, { passive: true });
  window.addEventListener('pagehide', keep);
  for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(e, stop, { passive: true, capture: true });
}
// Bij een nieuwe pagina bovenaan beginnen, behalve als je terugkeert
export const topOrBack = () => { if (!busy) window.scrollTo({ top: 0 }); };

// useState voor wat je op een pagina open hebt staan (filter, tab, selectie). Ga je terug, dan staat het er weer; een nieuw bezoek begint gewoon opnieuw.
const kept = new Map();
export function useBack(name, init) {
  const [k] = useState(() => cur);
  const [v, set] = useState(() => { const m = kept.get(k); return m && name in m ? m[name] : typeof init === 'function' ? init() : init; });
  useEffect(() => {
    if (!k) return;
    if (!kept.has(k)) { kept.set(k, {}); if (kept.size > 80) kept.delete(kept.keys().next().value); }
    kept.get(k)[name] = v;
  }, [k, name, v]);
  return [v, set];
}
