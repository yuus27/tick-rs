// RS3 Invention: welk item je het goedkoopst ontmantelt voor een onderdeel, met jouw junk-kans.
import { useBack } from '../lib/scroll.js';
import { useMemo } from 'react';
import { useApp } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { href } from '../lib/router.js';
import { nl } from '../lib/format.js';
import { usePriceBook } from '../lib/pricebook.js';
import { rs3Data, gePrice, perItem, researchFactor } from '../lib/rs3cost.js';
import InvDesk from '../components/v3/InvDesk.jsx';
import { isV3 } from '../lib/places.js';
import { PageHead, Gp, SkelRows, ErrorBox, Empty } from '../components/ui.jsx';

export default function Invention() {
  const { settings, game } = useApp();
  return isV3(settings) && game === 'rs3' ? <InvDesk /> : <InventionOld />;
}
function InventionOld() {
  const { game, cfg, levels } = useApp();
  const data = useAsync(() => (game === 'rs3' ? rs3Data('disassembly') : Promise.resolve(null)), [game]);
  const book = usePriceBook('rs3');
  const inv = levels?.Invention || 1;
  const [mat, setMat] = useBack('Invention.mat', 'Precise components');
  const [q, setQ] = useBack('Invention.q', '');
  const [n, setN] = useBack('Invention.n', 25);

  const mats = useMemo(() => {
    const c = {};
    for (const d of data.data?.items || []) for (const k of Object.keys(d.w || {})) c[k] = (c[k] || 0) + 1;
    return Object.keys(c).sort((a, b) => a.localeCompare(b));
  }, [data.data]);
  const pick = mats.includes(mat) ? mat : mats[0];

  const rows = useMemo(() => {
    if (!data.data || !book.data || !pick) return null;
    const out = [];
    for (const d of data.data.items) {
      const each = perItem(d, pick, inv);
      if (!(each > 0)) continue;
      const price = gePrice(book.data, d.n);
      if (price == null) continue;
      const lim = book.data.byName[d.n.toLowerCase()]?.limit ?? null;
      out.push({ ...d, each, price, per: price / each, junk: Math.min(100, (d.j || 0) * researchFactor(inv)), lim });
    }
    return out.sort((a, b) => a.per - b.per);
  }, [data.data, book.data, pick, inv]);
  const shown = useMemo(() => (rows || []).filter((r) => !q.trim() || r.n.toLowerCase().includes(q.trim().toLowerCase())).slice(0, n), [rows, q, n]);

  if (game !== 'rs3') return <div className="page"><PageHead eyebrow={<span>{cfg.label}</span>} title="Invention" /><Empty icon="info" title="Alleen voor RS3">Invention bestaat alleen in RuneScape 3. Schakel bovenaan naar RS3.</Empty></div>;

  return (
    <div className="page col" style={{ gap: 18 }}>
      <PageHead eyebrow={<><span>{cfg.label}</span><span className="dim">ontmantelen</span></>} title="Invention" sub="Welk item je het goedkoopst ontmantelt voor het onderdeel dat je nodig hebt, met jouw junk-kans" />
      <section className="card row wrap between" style={{ gap: 12 }}>
        <label className="col" style={{ gap: 4, flex: '1 1 240px' }}><span className="small dim">Onderdeel</span>
          <select className="input" value={pick || ''} onChange={(e) => { setMat(e.target.value); setN(25); }} aria-label="Onderdeel">
            {mats.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
        <label className="col" style={{ gap: 4, flex: '1 1 200px' }}><span className="small dim">Zoek een item</span>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="bv. rune, logs…" />
        </label>
        <span className="col" style={{ gap: 2 }}><span className="small dim">Jouw Invention</span><b>{inv} <span className="small dim">· junk ×{researchFactor(inv)}</span></b></span>
      </section>
      {data.error ? <ErrorBox error={data.error} onRetry={data.reload} /> : !rows ? <SkelRows n={8} h={48} /> : (
        <section className="card col" style={{ gap: 10 }}>
          {rows[0] && <span className="small">Goedkoopst: <b>{rows[0].n}</b>, ongeveer <Gp value={Math.round(rows[0].per)} size={13} /> per {pick?.replace(/s$/, '')}.</span>}
          <div style={{ overflowX: 'auto' }}>
            <table className="dt tk-calc-table">
              <thead><tr><th>Item</th><th className="r">Per stuk</th><th className="r">GE-prijs</th><th className="r">Per onderdeel</th><th className="r">Junk</th><th className="r">Per 4 uur</th></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.n}>
                    <td className="wrap"><a href={href('wiki', r.p || r.n)} style={{ fontWeight: 600 }}>{r.n}</a><div className="small dim">item-level {r.l}{r.iq > 1 ? ` · ${r.iq} per keer` : ''} · {nl(r.x)} XP</div></td>
                    <td className="r mono">{r.each.toLocaleString('nl-NL', { maximumFractionDigits: 3 })}</td>
                    <td className="r"><Gp value={r.price} size={13} /></td>
                    <td className="r"><Gp value={Math.round(r.per)} size={13} /></td>
                    <td className="r mono">{r.junk.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}%</td>
                    <td className="r mono">{r.lim ? nl(Math.floor(r.lim * r.each)) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > shown.length && !q && <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setN(n + 50)}>Meer tonen ({rows.length - shown.length})</button>}
          {!rows.length && <span className="small dim">Geen item op de GE levert dit onderdeel op.</span>}
          <span className="small dim">Ontmantel-data van de RuneScape Wiki, prijzen van de GE. "Per stuk" = verwacht aantal per item: onderdelen per keer × (1 − junk) × kans op dit onderdeel. Junk-kans met het onderzoek dat bij jouw level hoort. "Per 4 uur" = wat je haalt binnen de GE-kooplimiet. Speciale onderdelen (zoals Armadyl components) staan hier niet in: die hebben geen vaste kans.</span>
        </section>
      )}
    </div>
  );
}
