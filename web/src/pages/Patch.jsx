// Patch impact (RS3): de laatste game-updates en wat ze met de prijs van jouw items deden.
import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { rs3Data } from '../lib/rs3cost.js';
import { usePriceBook } from '../lib/pricebook.js';
import { timeseries } from '../lib/market.js';
import { priceMove, mentioned, DAY } from '../lib/patch.js';
import { wikiFile } from '../lib/theme.js';
import { href, wikiHref } from '../lib/router.js';
import { nl, short } from '../lib/format.js';
import { PageHead, Empty, ErrorBox, Skel } from '../components/ui.jsx';

const pc = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x * 100).toLocaleString('nl-NL', { maximumFractionDigits: 1 })}%`;
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${short(Math.abs(n))}`;
const date = (t) => new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
const hide = (e) => { e.currentTarget.style.visibility = 'hidden'; };

// Het grote plaatje van de wiki; bestaat dat niet, dan het icoon uit je inventory
function Art({ name, icon }) {
  const [big, setBig] = useState(true);
  return <img key={String(big)} src={wikiFile('rs3', big ? `${name} detail.png` : icon || `${name}.png`)} className={big ? '' : 'pix'} alt="" referrerPolicy="no-referrer" onError={(e) => (big ? setBig(false) : hide(e))} />;
}

// Prijsverloop van een lijstje items, een paar tegelijk
async function moves(items, at) {
  const range = Date.now() - at > 26 * DAY ? '6m' : '30d';
  const todo = [...items], out = {};
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let it = todo.shift(); it; it = todo.shift()) { try { out[it.id] = priceMove(await timeseries('rs3', it.id, range), at); } catch { out[it.id] = null; } }
  }));
  return out;
}

export default function Patch() {
  const { game, rsn, wealth, watchlist } = useApp();
  const on = game === 'rs3';
  const data = useAsync(() => rs3Data('updates'), [on], { enabled: on });
  const book = usePriceBook(on ? 'rs3' : null);
  const [i, setI] = useState(0);
  const u = data.data?.updates?.[i] || null;
  const holdings = (rsn && wealth?.[acctKey('rs3', rsn)]?.holdings) || [];
  const watch = watchlist?.rs3 || [];
  const own = useMemo(() => {
    const m = new Map(holdings.map((h) => [h.id, { id: h.id, name: h.name, qty: h.qty }]));
    for (const w of watch) if (!m.has(w.id)) m.set(w.id, { id: w.id, name: w.name, qty: 0 });
    return [...m.values()].slice(0, 24);
  }, [holdings, watch]);
  const named = useMemo(() => (u && book.data ? mentioned(u.text, Object.values(book.data.byId)) : []), [u, book.data]);
  // Van de genoemde items die waarmee gehandeld wordt; de duurste eerst
  const others = useMemo(() => named.filter((x) => x.price && !own.some((o) => o.id === x.id)).sort((a, b) => b.price - a.price).slice(0, 18), [named, own]);
  const ids = [...own, ...others].map((x) => x.id).join(',');
  const mv = useAsync(() => moves([...own, ...others], u.t), [u?.t, ids], { enabled: !!u && !!ids });

  if (!on) return <div className="page"><PageHead title="Patch impact" /><Empty icon="chart" title="Alleen voor RS3">Voor OSRS zie je grote prijsbewegingen op de Market radar.</Empty></div>;
  if (!u) return <div className="page"><PageHead title="Patch impact" sub="Wat deed de laatste update met jouw items?" />{data.error ? <ErrorBox error={data.error} onRetry={data.reload} /> : <Skel h={420} />}</div>;
  const iconOf = (id) => book.data?.byId?.[id]?.icon;
  const namedIds = new Set(named.map((x) => x.id));
  const row = (x) => ({ ...x, m: mv.data?.[x.id] || null, named: namedIds.has(x.id) });
  const mine = own.map(row).filter((x) => x.m);
  const held = mine.filter((x) => x.qty > 0);
  const diff = held.reduce((a, x) => a + (x.m.after - x.m.before) * x.qty, 0);
  const rest = others.map(row).filter((x) => x.m).sort((a, b) => Math.abs(b.m.pct) - Math.abs(a.m.pct));
  const head = mv.loading || (!mv.data && ids) ? 'Prijzen vergelijken' : held.length ? (Math.abs(diff) < 1000 ? 'Je items bleven evenveel waard' : `Je items zijn samen ${short(Math.abs(diff))} ${diff > 0 ? 'meer' : 'minder'} waard`) : u.n;
  const top = Math.max(0.02, ...mine.map((x) => Math.abs(x.m.pct)));
  return (
    <div className="page pi">
      <section className="art-hero pi-hero">
        {u.im && <img key={u.im} className="art-bg" src={wikiFile('rs3', u.im)} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
        <div className="pi-lead">
          <p>Sinds de update van {date(u.t)}</p>
          <h1>{head}</h1>
          {held.length > 0 && <p>{u.n}</p>}
          <div className="row"><a className="btn primary" href={wikiHref(`Update:${u.n}`)}>Lees de update</a></div>
        </div>
      </section>
      <div className="pi-pick" role="group" aria-label="Kies een update">
        {data.data.updates.slice(0, 6).map((x, k) => <button key={x.n} type="button" className={k === i ? 'on' : ''} aria-pressed={k === i} onClick={() => setI(k)}><span>{date(x.t)}</span><b>{x.n}</b></button>)}
      </div>

      <section className="col" style={{ gap: 10 }}>
        <h2 className="h">Your items</h2>
        {!own.length ? <Empty icon="bank" title="tick. kent je items nog niet" action={<a className="btn primary" href={href('wealth')}>Naar Wealth</a>}>Vul bij Wealth in welke items je bewaart, of zet items op je watchlist. Dan zie je hier wat een update met ze doet.</Empty>
          : mv.loading ? <Skel h={280} /> : !mine.length ? <p className="muted">Voor deze items is er rond deze update niet genoeg gehandeld om te vergelijken.</p> : (
            <div className="pi-stage">
              {[...mine].sort((a, b) => b.m.pct - a.m.pct).map((x) => (
                <a key={x.id} href={`${href('ge')}?item=${x.id}`} className={x.m.pct >= 0 ? 'hi' : 'lo'} style={{ '--y': `${(x.m.pct / top) * -62}px` }} title={`${x.name}: van ${nl(x.m.before)} naar ${nl(x.m.after)}`}>
                  <Art name={x.name} icon={iconOf(x.id)} />
                  <b className={x.m.pct > 0.0005 ? 'up' : x.m.pct < -0.0005 ? 'down' : ''}>{pc(x.m.pct)}</b>
                  <span>{x.name}</span>
                  <small>{x.qty ? `${signed((x.m.after - x.m.before) * x.qty)} voor jou` : 'Op je watchlist'}{x.named ? ', genoemd in de update' : ''}</small>
                </a>
              ))}
            </div>
          )}
      </section>

      <section className="col" style={{ gap: 10 }}>
        <h2 className="h">Genoemd in deze update</h2>
        {mv.loading ? <Skel h={180} /> : !rest.length ? <p className="muted">{named.length ? 'Van de genoemde items is er te weinig handel om te vergelijken.' : 'Deze update noemt geen items die je op de GE kunt kopen.'}</p> : (
          <div className="table-wrap"><table className="dt"><thead><tr><th>Item</th><th className="r">Before</th><th className="r">Now</th><th className="r">Change</th></tr></thead>
            <tbody>{rest.map((x) => <tr key={x.id}><td><a className="row" style={{ gap: 10, color: 'var(--tx)' }} href={`${href('ge')}?item=${x.id}`}><img src={wikiFile('rs3', iconOf(x.id) || `${x.name}.png`)} alt="" width="26" height="26" loading="lazy" referrerPolicy="no-referrer" style={{ objectFit: 'contain' }} onError={hide} />{x.name}</a></td><td className="r">{short(x.m.before)}</td><td className="r">{short(x.m.after)}</td><td className={`r ${x.m.pct > 0 ? 'up' : x.m.pct < 0 ? 'down' : ''}`}>{pc(x.m.pct)}</td></tr>)}</tbody></table></div>
        )}
        <p className="small dim" style={{ margin: 0 }}>Before is de middelste prijs van de drie dagen voor de update, Now die van de laatste 24 uur. Een verschil hoeft niet door de update te komen: prijzen bewegen ook vanzelf.</p>
      </section>
    </div>
  );
}
