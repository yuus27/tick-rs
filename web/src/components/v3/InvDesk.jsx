// Invention (RS3, nieuw ontwerp): zeg welk component je nodig hebt en hoeveel, en je ziet wat je moet kopen.
import { useBack } from '../../lib/scroll.js';
import { useMemo } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { usePriceBook } from '../../lib/pricebook.js';
import { rs3Data, gePrice, perItem, researchFactor, buyList } from '../../lib/rs3cost.js';
import { useScene } from '../../lib/scene.js';
import { skillScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl } from '../../lib/format.js';
import { ErrorBox, Skel } from '../ui.jsx';

const FIRST = ['Precise components', 'Simple parts', 'Direct components', 'Strong components', 'Living components', 'Swift components', 'Noxious components', 'Armadyl components'];
const small = (n) => (e) => { const i = e.currentTarget; if (i.dataset.f) i.style.visibility = 'hidden'; else { i.dataset.f = '1'; i.src = wikiFile('rs3', `${n}.png`); } };
const pc = (v) => v.toLocaleString('nl-NL', { maximumFractionDigits: v < 1 ? 2 : 1 });

export default function InvDesk() {
  const { levels, settings, update } = useApp();
  const data = useAsync(() => rs3Data('disassembly'), []), book = usePriceBook('rs3');
  const inv = levels?.Invention || 1, [q, setQ] = useBack('InvDesk.q', ''), [all, setAll] = useBack('InvDesk.all', false), [sel, setSel] = useBack('InvDesk.sel', null);
  const saved = settings.invNeed || {}, set = (o) => update('settings', (s) => ({ ...s, invNeed: { ...(s.invNeed || {}), ...o } }));
  useScene({ ...skillScene('Invention'), fig: null, name: null });
  const mats = useMemo(() => [...new Set((data.data?.items || []).flatMap((d) => Object.keys(d.w || {})))].sort((a, b) => a.localeCompare(b)), [data.data]);
  const mat = mats.includes(saved.mat) ? saved.mat : mats.includes(FIRST[0]) ? FIRST[0] : mats[0], want = Math.max(1, Math.min(99999, Number(saved.n) || 25));
  const rows = useMemo(() => {
    if (!data.data || !book.data || !mat) return null;
    return data.data.items.flatMap((d) => { const each = perItem(d, mat, inv), price = gePrice(book.data, d.n), b = book.data.byName[d.n.toLowerCase()]; return each > 0 && price != null ? [{ ...d, each, price, per: price / each, lim: b?.limit ?? null, odd: b?.rel === 'onbetrouwbaar' }] : []; }).sort((a, b) => a.odd - b.odd || a.per - b.per);
  }, [data.data, book.data, mat, inv]);
  const buy = useMemo(() => (rows ? buyList(rows, want) : null), [rows, want]);
  if (data.error) return <div className="page"><div className="card"><ErrorBox error={data.error} onRetry={data.reload} /></div></div>;
  if (!rows || !buy) return <div className="page iv" aria-busy="true"><Skel h={420} /><Skel h={240} /></div>;
  const top = rows.find((r) => r.n === sel) || rows[0], own = top && top !== rows[0], n = top ? Math.ceil(want / top.each) : 0, max = rows[Math.min(rows.length, 8) - 1]?.per || 1;
  const chips = [...FIRST.filter((m) => mats.includes(m)), ...(FIRST.includes(mat) ? [] : [mat])], hit = q.trim() ? mats.filter((m) => m.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 12) : all ? mats : chips;
  const choose = (m) => { set({ mat: m }); setSel(null); setQ(''); setAll(false); };
  const low = mat.toLowerCase();
  return (
    <div className="page iv">
      <section className="iv-top"><div>
        {top ? <><h1 key={top.n} className={top.n.length > 18 ? 'lang' : ''}>{top.n}</h1><p>{own ? `Zo kom je ook aan ${low}.` : `Haal deze uit elkaar. Zo kom je het goedkoopst aan ${low}.`}</p></> : <><h1>Niet te koop</h1><p>Geen item op de GE levert {low} op. Deze haal je uit drops of uit je eigen spullen.</p></>}
        {top && <><div className="iv-need"><label htmlFor="iv-n">Ik heb er</label><input id="iv-n" className="input" type="number" inputMode="numeric" min={1} max={99999} value={saved.n ?? 25} onChange={(e) => set({ n: e.target.value === '' ? '' : Math.min(99999, Math.max(0, Math.floor(Number(e.target.value) || 0))) })} /><span>nodig</span></div>
          <div className="iv-buy" aria-live="polite">{own || buy.list.length < 2 ? <p>Koop <b>{nl(n)} stuks</b> op de GE. Dat kost ongeveer <b>{nl(Math.round(n * top.price))} gp</b>.{top.lim && n > top.lim ? ` Per vier uur kun je er ${nl(top.lim)} kopen.` : ''}</p>
            : <><p>{`Van ${top.n} kun je er maar ${nl(top.lim)} per vier uur kopen. Koop daarom:`}</p><ul>{buy.list.map((b) => <li key={b.n}><b>{nl(b.q)}×</b> {b.n}<span>{nl(Math.round(b.q * b.price))} gp</span></li>)}</ul><p>{buy.short ? `Samen goed voor ${nl(Math.floor(buy.got))} componenten. De rest koop je na vier uur.` : `Samen ongeveer ${nl(Math.round(buy.cost))} gp.`}</p></>}</div></>}
      </div>{top && <a href={href('wiki', top.p || top.n)} className="iv-fig" aria-label={`${top.n} op de wiki`}><img key={top.n} src={wikiFile('rs3', `${top.n} detail.png`)} alt="" referrerPolicy="no-referrer" onError={small(top.n)} /></a>}</section>

      <div className="col" style={{ gap: 12 }}><div className="wst-pick iv-mats" role="group" aria-label="Component">{hit.map((m) => <button key={m} type="button" aria-pressed={m === mat} onClick={() => choose(m)}><img src={wikiFile('rs3', `${m}.png`)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />{m}</button>)}{!q && <button type="button" onClick={() => setAll(!all)}>{all ? 'Toon minder' : `Alle ${mats.length}`}</button>}</div>
        <input className="input" style={{ maxWidth: 340 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek een component" aria-label="Zoek een component" /></div>

      {rows.length > 1 && <section className="cp-sec"><h2>Wat het per component kost</h2><p>Klik op een item om ermee te rekenen.</p>
        <ul className="iv-bars">{rows.slice(0, 8).map((r) => <li key={r.n}><button type="button" aria-pressed={r === top} onClick={() => setSel(r === rows[0] ? null : r.n)}><span>{r.n}<small>{pc(r.each)} per stuk{r.odd ? ', prijs onzeker' : ''}</small></span><i style={{ width: `${Math.max(2, Math.min(100, (r.per / max) * 100))}%` }} /><b>{nl(Math.round(r.per))} gp</b></button></li>)}</ul></section>}
      <p className="wst-small">Verwacht aantal met jouw junk-kans op Invention {inv}{researchFactor(inv) < 1 ? '' : inv < 2 ? '. Je opent Invention met Crafting, Divination en Smithing op 80' : ''}. Gegevens van de RuneScape Wiki, prijzen van de GE.</p>
    </div>
  );
}
