// Je watchlist in eigen groepen: kiezen, maken, hernoemen en weghalen. Een item zit in één groep.
import { useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { cleanGroup, grouped } from '../lib/flips.js';

export function useGroups() {
  const { game, watchlist, watchgroups, update } = useApp(), list = watchlist?.[game] || [], groups = watchgroups?.[game] || [];
  const setG = (f) => update('watchgroups', (all) => ({ ...(all || {}), [game]: f(all?.[game] || []) })), setW = (f) => update('watchlist', (all) => ({ ...(all || {}), [game]: (all?.[game] || []).map(f) }));
  return {
    list, groups, parts: grouped(list, groups), of: (id) => { const g = list.find((x) => x.id === id)?.g; return groups.includes(g) ? g : ''; },
    add: (n) => setG((l) => (l.includes(n) ? l : [...l, n])),
    put: (id, g) => setW((x) => (x.id === id ? { ...x, g: g || null } : x)),
    rename: (a, b) => { setG((l) => l.map((x) => (x === a ? b : x))); setW((x) => (x.g === a ? { ...x, g: b } : x)); },
    drop: (g) => { setG((l) => l.filter((x) => x !== g)); setW((x) => (x.g === g ? { ...x, g: null } : x)); },
  };
}
// In welke groep zit dit item?
export function GroupPick({ id, name, G, label = false }) {
  if (!G.groups.length) return null;
  const s = <select className="input wg-pick" value={G.of(id)} onChange={(e) => G.put(id, e.target.value)} aria-label={`Groep van ${name}`}><option value="">Zonder groep</option>{G.groups.map((g) => <option key={g} value={g} translate="no">{g}</option>)}</select>;
  return label ? <label>in groep{s}</label> : s;
}
export function GroupBar({ G, cur, setCur }) {
  const [mode, setMode] = useState(null), [v, setV] = useState(''), [err, setErr] = useState('');
  const start = (m) => { setMode(m); setV(m === 'name' ? cur : ''); setErr(''); };
  const save = (e) => {
    e.preventDefault(); const n = cleanGroup(v);
    if (!n) { setErr('Vul een naam in.'); return; }
    if (n !== cur && G.groups.some((g) => g.toLowerCase() === n.toLowerCase() && !(mode === 'name' && g === cur))) { setErr('Die groep bestaat al.'); return; }
    if (mode === 'name') { if (n !== cur) G.rename(cur, n); } else G.add(n);
    setCur(n); setMode(null);
  };
  const loose = G.parts.find((x) => x.g === null);
  return (
    <div className="wg">
      <div className="wst-pick" role="group" aria-label="Groep op je watchlist">
        <button type="button" aria-pressed={cur === null} onClick={() => setCur(null)}>Alles {G.list.length}</button>
        {G.groups.map((g) => <button key={g} type="button" aria-pressed={cur === g} onClick={() => setCur(g)}><span translate="no">{g}</span> {G.parts.find((x) => x.g === g)?.items.length || 0}</button>)}
        {G.groups.length > 0 && loose && <button type="button" aria-pressed={cur === ''} onClick={() => setCur('')}>Zonder groep {loose.items.length}</button>}
        {!mode && <button type="button" onClick={() => start('new')}>+ Nieuwe groep</button>}
      </div>
      {cur && !mode && <div className="row wrap" style={{ gap: 8 }}><button type="button" className="btn sm" onClick={() => start('name')}>Hernoem groep</button><button type="button" className="btn sm" onClick={() => { G.drop(cur); setCur(null); }} title="De items blijven op je watchlist">Verwijder groep</button></div>}
      {mode && <form onSubmit={save} className="row wrap" style={{ gap: 8 }} noValidate><input className="input" autoFocus maxLength={24} value={v} onChange={(e) => { setV(e.target.value); setErr(''); }} placeholder="Bijvoorbeeld Nachtflips" aria-label="Naam van de groep" style={{ width: 240 }} /><button type="submit" className="btn primary">{mode === 'name' ? 'Hernoem' : 'Maak groep'}</button><button type="button" className="btn" onClick={() => setMode(null)}>Annuleer</button><span className="down" role="alert">{err}</span></form>}
    </div>
  );
}
