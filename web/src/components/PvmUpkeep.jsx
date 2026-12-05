// RS3 PvM: wat je uitrusting per uur kost aan onderhoud (repareren, divine charges, runes), zoals de wiki rekent.
import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { href } from '../lib/router.js';
import { usePriceBook } from '../lib/pricebook.js';
import { rs3Data, usagePerHour } from '../lib/rs3cost.js';
import { Icon, Gp, Skel } from './ui.jsx';

export default function PvmUpkeep() {
  const { gear, update, levels } = useApp();
  const data = useAsync(() => rs3Data('gear'), []);
  const book = usePriceBook('rs3');
  const set = gear?.rs3?.pvmSet || [];
  const save = (list) => update('gear', (g) => ({ ...(g || {}), rs3: { ...((g || {}).rs3 || {}), pvmSet: list } }));
  const [q, setQ] = useState('');
  const inv = levels?.Invention || 1;

  // Alleen uitrusting met onderhoudskosten is hier interessant
  const withCost = useMemo(() => {
    if (!data.data || !book.data) return null;
    const out = [];
    for (const it of data.data.items) {
      const u = data.data.usage[it.n];
      if (!u) continue;
      const c = usagePerHour(u, book.data, { inv });
      if (c?.gp > 0) out.push({ n: it.n, t: it.t, s: it.s, gp: c.gp, how: c.how });
    }
    return out;
  }, [data.data, book.data, inv]);
  const chosen = useMemo(() => (withCost ? set.map((n) => withCost.find((x) => x.n === n) || { n, gp: 0, missing: true }) : []), [withCost, set]);
  const total = chosen.reduce((a, x) => a + (x.gp || 0), 0);
  const sugg = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!withCost || t.length < 2) return [];
    return withCost.filter((x) => !set.includes(x.n) && x.n.toLowerCase().includes(t)).sort((a, b) => b.t - a.t).slice(0, 8);
  }, [withCost, q, set]);

  return (
    <section className="card col" style={{ gap: 10 }}>
      <div className="row between wrap" style={{ gap: 8 }}>
        <div className="col" style={{ gap: 2 }}>
          <h2 className="h">Onderhoud van je PvM-uitrusting</h2>
          <span className="small muted">Kies wat je draagt bij het bossen. tick. rekent uit wat repareren, divine charges en runes per uur kosten.</span>
        </div>
        {total > 0 && <span className="col" style={{ alignItems: 'flex-end' }}><span className="small dim">per uur</span><Gp value={Math.round(total)} size={20} /></span>}
      </div>
      {!withCost ? <Skel h={60} /> : (
        <>
          <div style={{ position: 'relative' }}>
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek uitrusting die degradeert, bv. torva, noxious…" aria-label="Uitrusting zoeken" />
            {sugg.length > 0 && (
              <div className="tk-results col" style={{ position: 'absolute', left: 0, right: 0, top: 'calc(100% + 4px)', zIndex: 5 }}>
                {sugg.map((x) => <button key={x.n} onClick={() => { save([...set, x.n]); setQ(''); }}><span>{x.n}</span><em className="dim">+{Math.round(x.gp).toLocaleString('nl-NL')}/u</em></button>)}
              </div>
            )}
          </div>
          {!chosen.length && <span className="small dim">Nog niets gekozen. Alleen uitrusting die degradeert of charges gebruikt kost iets per uur.</span>}
          {chosen.map((x) => (
            <div key={x.n} className="list-row row between" style={{ gap: 10, padding: '6px 4px' }}>
              <span className="col" style={{ gap: 0, minWidth: 0 }}><a href={href('wiki', x.n)} style={{ fontWeight: 600 }}>{x.n}</a><span className="small dim">{x.missing ? 'geen onderhoudsgegevens' : x.how}</span></span>
              <span className="row" style={{ gap: 8 }}>{x.gp ? <Gp value={Math.round(x.gp)} size={13} /> : null}<button className="btn sm icon ghost" onClick={() => save(set.filter((n) => n !== x.n))} aria-label={`${x.n} weghalen`}><Icon name="x" size={13} /></button></span>
            </div>
          ))}
          {total > 0 && <span className="small">Om quitte te spelen moeten je drops samen minstens <b><Gp value={Math.round(total)} size={13} /></b> per uur opleveren.</span>}
          <span className="small dim">Rekenwijze van de wiki (Module:UsageCost): gemiddeld gevecht van 1.800 charges per uur; divine charges met het onderzoek dat bij jouw Invention-level ({inv}) hoort. Prijzen van de GE.</span>
        </>
      )}
    </section>
  );
}
