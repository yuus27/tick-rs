// Houdt de opslag gelijk met de server, ook als tick. op meer apparaten tegelijk openstaat.
// Elke sleutel heeft een versie. Opslaan gaat met "ik ging uit van versie x"; klopt die niet meer, dan stuurt de server
// de nieuwe stand terug (409), voegen we samen (merge3) en slaan we opnieuw op.
import { merge3, same } from './merge3.js';

export const CLIENT = Math.random().toString(36).slice(2);
const PATIENCE = [1000, 2000, 5000, 10000, 30000];
// Dit hoort bij het scherm waar je naar kijkt. Een ander apparaat mag dat niet onder je handen veranderen.
const LOCAL = { settings: ['game', 'lastVisit', 'sinceAt'] };
const withoutLocal = (key, v) => { if (!LOCAL[key] || !v) return v; const o = { ...v }; for (const f of LOCAL[key]) delete o[f]; return o; };

export async function storePutAt(key, value, base, { keepalive = false } = {}) {
  const r = await fetch(`/api/store/${key}`, { method: 'PUT', keepalive, headers: { 'Content-Type': 'application/json', 'X-Tick-Client': CLIENT, ...(base ? { 'X-Tick-Base': base } : {}) }, body: JSON.stringify(value) });
  if (r.status === 409) return { ok: false, ...(await r.json()) };
  if (!r.ok) throw new Error(`store-put-${r.status}`);
  return { ok: true, ...(await r.json()) };
}
export async function storeMany(keys) {
  const r = await fetch(`/api/store?keys=${keys.join(',')}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`store-get-${r.status}`);
  return r.json();
}
// Eén sleutel lezen, aanpassen en opslaan zonder dat een ander venster ertussendoor kan komen
export async function storeChange(key, fn) {
  let cur = (await storeMany([key]))[key];
  for (let i = 0; i < 6; i++) {
    const next = fn(cur.value);
    if (next === undefined || same(next, cur.value)) return cur.value;
    const r = await storePutAt(key, next, cur.rev);
    if (r.ok) return next;
    cur = r;
  }
  throw new Error('store-busy');
}

// read(key) = de stand in de app; write(key, waarde) = de stand in de app vervangen; trouble(ja/nee) = opslaan hapert / gaat weer
// shape(key, waarde) = ontbrekende velden aanvullen met hun standaard, zodat een standaardwaarde nooit als "zelf ingesteld" telt
export function makeSync({ read, write, shape = (k, v) => v, trouble = () => {}, wait = (fn, ms) => setTimeout(fn, ms), put = storePutAt, many = storeMany }) {
  const st = new Map();
  const of = (key) => { if (!st.has(key)) st.set(key, { base: null, rev: null, loaded: false, dirty: false, busy: false, stale: false, tries: 0, timer: null }); return st.get(key); };
  let bad = false;
  const troubled = () => { const now = [...st.values()].some((s) => s.tries >= 2); if (now !== bad) { bad = now; trouble(bad); } };

  const plan = (key, ms) => { const s = of(key); clearTimeout(s.timer); s.timer = wait(() => flush(key), ms); };

  function rebase(key, raw, rev) {
    const s = of(key), mine = read(key), value = shape(key, raw);
    let next = merge3(s.base, mine, value, key);
    if (LOCAL[key] && next && mine) for (const f of LOCAL[key]) if (mine[f] !== undefined && next[f] !== mine[f]) next = { ...next, [f]: mine[f] };
    s.base = value; s.rev = rev; s.loaded = true;
    if (!same(next, mine)) write(key, next);
    s.dirty = !same(withoutLocal(key, next), withoutLocal(key, value));
    if (s.dirty) plan(key, 50);
  }

  async function flush(key) {
    const s = of(key);
    if (s.busy || !s.loaded) return;
    const value = read(key);
    if (same(value, s.base)) { s.dirty = false; return; }
    s.busy = true;
    try {
      const r = await put(key, value, s.rev);
      s.tries = 0;
      if (r.ok) { s.base = value; s.rev = r.rev; s.dirty = read(key) !== value; if (s.dirty) plan(key, 50); } else rebase(key, r.value, r.rev);
    } catch {
      s.dirty = true;
      plan(key, PATIENCE[Math.min(s.tries, PATIENCE.length - 1)]); s.tries++;
    }
    s.busy = false;
    troubled();
    if (s.stale) { s.stale = false; pull([key]).catch(() => {}); }
  }

  // De nieuwste stand ophalen en samenvoegen met wat hier al veranderd was
  async function pull(keys) {
    const free = keys.filter((k) => { const s = of(k); if (s.busy) s.stale = true; return !s.busy; });
    if (!free.length) return;
    const got = await many(free);
    for (const k of free) { const s = of(k); if (!got[k] || got[k].rev === s.rev) continue; if (s.busy) { s.stale = true; continue; } rebase(k, got[k].value, got[k].rev); }
  }

  const again = (key) => wait(() => { if (!of(key).loaded) pull([key]).catch(() => {}).finally(() => { if (!of(key).loaded) again(key); }); }, 5000);

  return {
    // Wat de server had toen we begonnen. ok: false = niet kunnen lezen; dan pas opslaan als dat alsnog lukt.
    loaded(key, { ok, value, rev }) { const s = of(key); s.loaded = ok; s.base = shape(key, ok ? value : null); s.rev = ok ? rev : null; if (!ok) again(key); },
    save(key, ms = 350) { const s = of(key); s.dirty = true; if (s.loaded) plan(key, ms); },
    // Seintje van de server: iemand heeft deze sleutel opgeslagen
    heard(key, rev, by) { if (!st.has(key) || by === CLIENT || of(key).rev === rev) return Promise.resolve(); return pull([key]).catch(() => {}); },
    // Terug na slaapstand of een verbroken verbinding: kijken wat er gemist is
    async catchUp(revs) { try { const now = await revs(); await pull([...st.keys()].filter((k) => k in now && now[k] !== of(k).rev)); } catch { /* volgende keer */ } },
    // Het venster gaat dicht: wat nog wachtte meteen versturen
    leave() { for (const [key, s] of st) { if (!s.dirty || !s.loaded) continue; const v = read(key); if (same(v, s.base)) continue; put(key, v, s.rev, { keepalive: JSON.stringify(v).length < 60000 }).catch(() => {}); } },
    state: of,
  };
}
export const storeRevs = async () => { const r = await fetch('/api/store?revs=1', { cache: 'no-store' }); if (!r.ok) throw new Error('store-revs'); return r.json(); };
