// Money making (RS3, nieuw ontwerp): wat levert het op per uur, en hoe lang duurt het tot je GP-goal?
import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { usePriceBook } from '../../lib/pricebook.js';
import { wealthNow } from '../../lib/wealth.js';
import { gpMarks, timeText, methodsFor, LEVELS } from '../../lib/purse.js';
import { blockScene } from '../../lib/today.js';
import { useScene } from '../../lib/scene.js';
import { placeScene } from '../../lib/world.js';
import { wikiHref } from '../../lib/router.js';
import { short } from '../../lib/format.js';
import { ErrorBox, Skel, CountUp } from '../ui.jsx';
import { AskButton } from '../AskClaude.jsx';

const big = (v) => (v >= 1e6 ? `${(v / 1e6).toLocaleString('nl-NL', { maximumFractionDigits: 1 })}M` : `${Math.round(v / 1e3)}K`);
export default function Purse({ judged, loading, error, retry, children }) {
  const { goals, wealth, rsn, journal, settings, levels } = useApp();
  const [f, setF] = useState('all'), [sel, setSel] = useState(null), [all, setAll] = useState(false);
  const book = usePriceBook('rs3'), key = rsn ? acctKey('rs3', rsn) : null, w = key ? wealth?.[key] : null;
  const total = useMemo(() => (w && w.cash != null && book.data ? wealthNow(w, journal, 'rs3', key, settings, book.data)?.total : null), [w, book.data, journal, key, settings]);
  const list = useMemo(() => methodsFor(judged, f), [judged, f]);
  useEffect(() => { setSel(null); setAll(false); }, [f]);
  const m = list.find((x) => x.name === sel) || list[0], mark = total != null ? gpMarks(total, goals || [])[0] : null;
  useScene(m ? blockScene({ kind: 'money', title: m.name, category: m.category }) : placeScene('rs3', 'geld'));
  const left = mark && m ? timeText((mark.v - total) / m.profit) : null;
  const picks = <div className="wst-pick" role="group" aria-label="Hoeveel aandacht heb je?">{LEVELS.map(([k, l]) => <button key={k} type="button" aria-pressed={k === f} onClick={() => setF(k)}>{l}</button>)}</div>;
  return (
    <div className="page pu">
      {error ? <ErrorBox error={error} onRetry={retry} /> : !m ? (loading ? <Skel h={420} /> : <><header className="nx-hd"><h1>{Object.keys(levels).length ? 'Hier past nu niets bij' : 'Vul eerst je RSN in'}</h1><p>{Object.keys(levels).length ? 'Kies een andere mate van aandacht, of bekijk alle methodes hieronder.' : 'Dan laat tick. alleen methodes zien die jij kunt doen.'}</p></header>{picks}</>) : <>
        <header className="pu-hd"><h2>{m.name}</h2><h1><CountUp value={m.profit} format={big} /> per uur</h1>
          <p>{left ? `Nog ${left} tot je ${big(mark.v)} hebt.` : m.category}{m.status === 'stretch' ? ` Je zit iets onder de aanbevolen levels, reken dus op minder.` : ''}{m.members === false ? ' Kan ook zonder membership.' : ''}</p>
          <div className="row wrap" style={{ gap: 10 }}>{m.title && <a className="btn primary" href={wikiHref(m.title)}>Zo doe je het</a>}<AskButton ask={() => ({ pagina: 'money', titel: m.name, vraag: `Is ${m.name} nu een goede manier voor mij om GP te verdienen, en wat heb ik ervoor nodig?`, context: { Methode: m.name, 'GP per uur (wiki)': big(m.profit), Intensiteit: m.intensity }, tools: ['money_making_for_me', 'get_ge_prices'] })} label="Vraag AI" /></div></header>
        {picks}
        <div className="pu-list" role="group" aria-label="Methodes">{list.slice(0, all ? 40 : 7).map((x) => <button key={x.name} type="button" aria-pressed={x === m} onClick={() => setSel(x.name)}><i style={{ width: `${(x.profit / list[0].profit) * 100}%` }} /><span>{x.name}</span><b>{big(x.profit)}</b></button>)}</div>
        <div className="row wrap between" style={{ gap: 12 }}><p className="wst-small">Alleen methodes die jij nu kunt doen{loading ? ', tick. controleert er nog een paar' : ''}. Winst per uur volgens de RuneScape Wiki. Wat je echt krijgt hangt af van je tempo en van wat je verkocht krijgt.</p>{list.length > 7 && <button type="button" className="btn" onClick={() => setAll(!all)}>{all ? 'Toon minder' : `Toon er meer (${Math.min(40, list.length) - 7})`}</button>}</div></>}
      {children}
    </div>
  );
}
