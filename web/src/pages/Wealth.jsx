import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { href } from '../lib/router.js';
import { nl, short, ago } from '../lib/format.js';
import { usePriceBook } from '../lib/pricebook.js';
import { wealthNow, growth, ratePerDay, flipStats, parseGp, dayKey } from '../lib/wealth.js';
import { Icon, PageHead, Empty, Gp, ItemIcon, Skel, CountUp, delay } from '../components/ui.jsx';

const signed = (v) => `${v >= 0 ? '+' : '−'}${short(Math.abs(v))}`;

// Lijn van je vermogen per dag
function WealthChart({ hist, range }) {
  const pts = useMemo(() => {
    const list = range === 'all' ? hist : hist.slice(-range);
    return list.map((h) => ({ t: h.t, v: h.total, d: h.d }));
  }, [hist, range]);
  if (pts.length < 2) return <div className="col" style={{ height: 180, alignItems: 'center', justifyContent: 'center' }}><span className="small dim">De grafiek begint morgen: tick. bewaart elke dag één stand.</span></div>;
  const W = 640;
  const H = 180;
  const min = Math.min(...pts.map((p) => p.v));
  const max = Math.max(...pts.map((p) => p.v));
  const pad = (max - min) * 0.12 || max * 0.05 || 1;
  const lo = Math.max(0, min - pad);
  const hi = max + pad;
  const x = (i) => (i / (pts.length - 1)) * W;
  const y = (v) => H - ((v - lo) / (hi - lo)) * H;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const up = pts[pts.length - 1].v >= pts[0].v;
  return (
    <div className="col" style={{ gap: 6 }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: '100%', height: 180 }} role="img" aria-label="Vermogen per dag">
        <defs>
          <linearGradient id="wg" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={up ? 'var(--up)' : 'var(--down)'} stopOpacity=".35" />
            <stop offset="1" stopColor={up ? 'var(--up)' : 'var(--down)'} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#wg)" />
        <path d={line} fill="none" stroke={up ? 'var(--up)' : 'var(--down)'} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="row between small dim"><span>{new Date(pts[0].t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}: {short(pts[0].v)}</span><span>{short(pts[pts.length - 1].v)} nu</span></div>
    </div>
  );
}

// Winst per dag (laatste 30 dagen)
function FlipBars({ days }) {
  const max = Math.max(1, ...days.map((d) => Math.abs(d.v)));
  return (
    <div className="row" style={{ alignItems: 'flex-end', gap: 3, height: 110 }} role="img" aria-label="Flipwinst per dag, laatste 30 dagen">
      {days.map((d) => (
        <span key={d.d} title={`${d.d}: ${d.n ? `${signed(d.v)} uit ${d.n} flip${d.n === 1 ? '' : 's'}` : 'geen flips'}`} style={{ flex: 1, height: `${Math.max(3, (Math.abs(d.v) / max) * 100)}%`, borderRadius: 4, background: d.n ? (d.v >= 0 ? 'var(--up)' : 'var(--down)') : 'var(--s3)', opacity: d.n ? 0.9 : 0.6 }} />
      ))}
    </div>
  );
}

function FlipDashboard() {
  const { game, journal, settings } = useApp();
  const s = useMemo(() => flipStats(journal, game, settings), [journal, game, settings]);
  if (!s.count) {
    return (
      <section className="card col" style={{ gap: 8 }}>
        <h2 className="h">Flip-dashboard</h2>
        <Empty icon="book" title="Nog geen flips gelogd" action={<a className="btn sm" href={href('ge')}>Naar het flip-journaal</a>}>Log je flips in de GE-terminal (of importeer ze uit Flipping Utilities). Dan zie je hier je winst per dag, je beste items en hoeveel tax je betaalt.</Empty>
      </section>
    );
  }
  return (
    <section className="card col" style={{ gap: 14 }}>
      <div className="row between wrap" style={{ gap: 8 }}>
        <div className="col" style={{ gap: 2 }}><h2 className="h">Flip-dashboard</h2><span className="small muted">Uit je flip-journaal, alle accounts samen</span></div>
        <a className="btn sm ghost" href={href('ge')}>Flip loggen <Icon name="arrow" size={14} /></a>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        {[['Vandaag', s.day], ['Deze week', s.week], ['Deze maand', s.month], ['Totaal', s.total]].map(([l, v]) => (
          <div key={l} className="col" style={{ gap: 2, padding: 12, borderRadius: 12, background: 'var(--bg2)', border: '1px solid var(--line)' }}>
            <span className="small muted">{l}</span>
            <span className={`num ${v > 0 ? 'up' : v < 0 ? 'down' : ''}`} style={{ fontSize: 24 }}>{signed(v)}</span>
          </div>
        ))}
      </div>
      <FlipBars days={s.days} />
      <div className="row wrap small muted" style={{ gap: 18 }}>
        <span>{nl(s.count)} flips</span>
        <span>{s.winRate != null ? `${Math.round(s.winRate * 100)}% met winst` : ''}</span>
        <span>GE-tax betaald: <b style={{ color: 'var(--tx)' }}>{short(s.taxPaid)}</b></span>
      </div>
      <div className="grid g2" style={{ gap: 14 }}>
        <div className="col" style={{ gap: 6 }}>
          <span className="small dim">Beste items</span>
          {s.best.length ? s.best.map((it, i) => (
            <div key={it.name} className="list-row rise" style={{ ...delay(i, 0, 0.03), gap: 10 }}>
              <ItemIcon item={{ name: it.name, icon: `${it.name}.png` }} size={24} />
              <span className="grow trunc" style={{ fontWeight: 600 }}>{it.name}</span>
              <span className="small dim">{it.n}×</span>
              <span className="up" style={{ fontWeight: 700 }}>{signed(it.profit)}</span>
            </div>
          )) : <span className="small dim">Nog geen winstgevende flips.</span>}
        </div>
        <div className="col" style={{ gap: 6 }}>
          <span className="small dim">Verliezers</span>
          {s.worst.length ? s.worst.map((it) => (
            <div key={it.name} className="list-row" style={{ gap: 10 }}>
              <ItemIcon item={{ name: it.name, icon: `${it.name}.png` }} size={24} />
              <span className="grow trunc" style={{ fontWeight: 600 }}>{it.name}</span>
              <span className="small dim">{it.n}×</span>
              <span className="down" style={{ fontWeight: 700 }}>{signed(it.profit)}</span>
            </div>
          )) : <span className="small dim">Geen verliesgevende items. Netjes.</span>}
        </div>
      </div>
    </section>
  );
}

function Holdings({ w, book, save }) {
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const list = w.holdings || [];
  const options = useMemo(() => Object.values(book?.byId || {}).filter((x) => x.price).sort((a, b) => b.price - a.price).slice(0, 3000), [book]);
  const add = (e) => {
    e.preventDefault();
    const it = book?.byName?.[name.trim().toLowerCase()];
    const n = parseGp(qty);
    if (!it || !n) return;
    save((cur) => {
      const h = [...(cur.holdings || [])];
      const i = h.findIndex((x) => x.id === it.id);
      if (i >= 0) h[i] = { ...h[i], qty: h[i].qty + n }; else h.push({ id: it.id, name: it.name, qty: n });
      return { ...cur, holdings: h };
    });
    setName(''); setQty('1');
  };
  const setQ = (id, n) => save((cur) => ({ ...cur, holdings: (cur.holdings || []).map((x) => (x.id === id ? { ...x, qty: n } : x)).filter((x) => x.qty > 0) }));
  return (
    <section className="card col" style={{ gap: 12 }}>
      <div className="col" style={{ gap: 2 }}><h2 className="h">Bezittingen</h2><span className="small muted">Items die je bewaart (bijv. gear of een investering). tick. waardeert ze live op de GE.</span></div>
      <form onSubmit={add} className="row wrap" style={{ gap: 8 }}>
        <input className="input grow" list="wealth-items" placeholder="Item, bv. Twisted bow" value={name} onChange={(e) => setName(e.target.value)} aria-label="Item" style={{ minWidth: 200 }} />
        <datalist id="wealth-items">{options.map((o) => <option key={o.id} value={o.name} />)}</datalist>
        <input className="input mono" style={{ width: 110 }} value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Aantal" placeholder="Aantal" />
        <button className="btn" type="submit" disabled={!book?.byName?.[name.trim().toLowerCase()]}><Icon name="plus" size={15} /> Toevoegen</button>
      </form>
      {list.length > 0 && (
        <div className="col" style={{ gap: 6 }}>
          {list.map((h) => {
            const p = book?.byId?.[h.id]?.price;
            return (
              <div key={h.id} className="list-row" style={{ gap: 10 }}>
                <ItemIcon item={book?.byId?.[h.id] || { name: h.name, icon: `${h.name}.png` }} size={26} />
                <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                  <span className="trunc" style={{ fontWeight: 600 }}>{h.name}</span>
                  <span className="small dim">{p != null ? `${short(p)} per stuk` : 'geen GE-prijs'}</span>
                </div>
                <input className="input mono" style={{ width: 90, height: 32 }} value={h.qty} onChange={(e) => { const n = parseGp(e.target.value); if (n != null) setQ(h.id, n); }} aria-label={`Aantal ${h.name}`} />
                <span style={{ minWidth: 90, textAlign: 'right' }}>{p != null ? <Gp value={p * h.qty} size={14} /> : '–'}</span>
                <button type="button" className="btn sm icon ghost" onClick={() => setQ(h.id, 0)} aria-label={`${h.name} verwijderen`}><Icon name="trash" size={14} /></button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function Wealth() {
  const { game, cfg, rsn, wealth, journal, settings, update, toast } = useApp();
  const key = rsn ? acctKey(game, rsn) : null;
  const w = key ? wealth?.[key] : null;
  const book = usePriceBook(game);
  const [val, setVal] = useState('');
  const [range, setRange] = useState(30);
  const [per, setPer] = useState(7);

  const save = (fn) => update('wealth', (all) => ({ ...(all || {}), [key]: fn({ hist: [], holdings: [], ...((all || {})[key] || {}) }) }));
  const setCash = (e) => {
    e.preventDefault();
    const v = parseGp(val);
    if (v == null) { toast('Vul een bedrag in, bv. 412m, 1,2b of 350k', 'warn'); return; }
    save((cur) => ({ ...cur, cash: v, cashAt: Date.now() }));
    setVal('');
    toast(`Cash bijgewerkt: ${short(v)}`, 'ok');
  };

  const now = useMemo(() => (w && book.data ? wealthNow(w, journal, game, key, settings, book.data) : null), [w, book.data, journal, game, key, settings]);
  const g = useMemo(() => (now ? growth(w, now, journal, game, key, settings, per) : null), [w, now, journal, game, key, settings, per]);
  const g7 = useMemo(() => (now ? growth(w, now, journal, game, key, settings, 7) : null), [w, now, journal, game, key, settings]);
  const rate = now ? ratePerDay(w, now, journal, game, key, settings) : null;
  const hist = useMemo(() => {
    const h = [...(w?.hist || [])];
    // Vandaag altijd live tonen
    if (now) { const d = dayKey(); if (h.length && h[h.length - 1].d === d) h.pop(); h.push({ d, t: Date.now(), total: now.total }); }
    return h;
  }, [w, now]);

  return (
    <div className="page col" style={{ gap: 18 }}>
      <PageHead eyebrow={<><span>{cfg.label}</span><span className="dim">{rsn ? `vermogen van ${rsn}` : 'vermogen'}</span></>} title="Vermogen" sub="Je cash, je bezittingen en je flips: waar je GP vandaan komt en waar het heen gaat" />
      {!rsn ? <Empty icon="info" title="Stel eerst je RSN in">Je vermogen hoort bij een account.</Empty> : !w || w.cash == null ? (
        <section className="card accent col" style={{ gap: 14, maxWidth: 720 }}>
          <span className="icon-tile" style={{ width: 52, height: 52 }}><Icon name="coins" size={24} /></span>
          <h2 className="title" style={{ fontSize: 28, margin: 0 }}>Hoeveel GP heb je nu?</h2>
          <span className="muted">Jagex geeft je bank niet vrij, dus vul je cash één keer in (bijv. wat je bank-waarde of je stack nu is). Daarna telt tick. elke flip uit je journaal er vanzelf bij, en bewaart elke dag een stand. Werk het bij wanneer je wilt.</span>
          <form onSubmit={setCash} className="row wrap" style={{ gap: 10 }}>
            <input className="input mono" style={{ width: 220, fontSize: 18 }} autoFocus value={val} onChange={(e) => setVal(e.target.value)} placeholder="bv. 412m of 1,2b" aria-label="Je cash" />
            <button className="btn primary" type="submit">Start met bijhouden</button>
          </form>
        </section>
      ) : !now ? <Skel h={240} /> : (
        <>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
            <div className="card stat col rise accent"><span className="lbl">Vermogen</span><span className="val num"><Gp value={now.total} size={26} /></span><span className="small dim">cash + bezittingen</span></div>
            <div className="card stat col rise" style={{ animationDelay: '.04s' }}><span className="lbl">Cash</span><span className="val num"><CountUp value={now.cashNow} format={short} /></span><span className="small dim">{now.flipCount ? `${signed(now.flipsSince)} uit ${now.flipCount} flip${now.flipCount === 1 ? '' : 's'} sinds je invoer` : `ingevuld ${ago(w.cashAt)} geleden`}</span></div>
            <div className="card stat col rise" style={{ animationDelay: '.08s' }}><span className="lbl">Bezittingen</span><span className="val num"><CountUp value={now.items} format={short} /></span><span className="small dim">{(w.holdings || []).length ? `${w.holdings.length} item${w.holdings.length === 1 ? '' : 's'}, live geprijsd` : 'nog niets toegevoegd'}</span></div>
            <div className="card stat col rise" style={{ animationDelay: '.12s' }}><span className="lbl">Laatste 7 dagen</span><span className={`val num ${g7 ? (g7.delta >= 0 ? 'up' : 'down') : ''}`}>{g7 ? signed(g7.delta) : '–'}</span><span className="small dim">{g7 ? `≈ ${signed(g7.perDay)} per dag` : 'tick. meet vanaf vandaag'}</span></div>
          </div>

          <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', gap: 16 }}>
            <section className="card col" style={{ gap: 10 }}>
              <div className="row between wrap" style={{ gap: 8 }}>
                <h2 className="h">Vermogen per dag</h2>
                <div className="seg" role="group" aria-label="Periode">
                  {[[30, '30 d'], [90, '90 d'], ['all', 'Alles']].map(([k, l]) => <button key={k} type="button" className={range === k ? 'on' : ''} onClick={() => setRange(k)}>{l}</button>)}
                </div>
              </div>
              <WealthChart hist={hist} range={range} />
            </section>
            <section className="card col" style={{ gap: 10 }}>
              <h2 className="h">Cash bijwerken</h2>
              <span className="small muted">Vul je stack in zoals hij nu is. Flips die je hierna logt, tellen er weer vanzelf bij.</span>
              <form onSubmit={setCash} className="row" style={{ gap: 8 }}>
                <input className="input mono grow" value={val} onChange={(e) => setVal(e.target.value)} placeholder={short(now.cashNow)} aria-label="Je cash nu" />
                <button className="btn primary" type="submit">Opslaan</button>
              </form>
              <span className="small dim">Laatst ingevuld: {short(w.cash)}, {ago(w.cashAt)} geleden.</span>
              {rate != null && <span className="small">Tempo: <b className={rate >= 0 ? 'up' : 'down'}>{signed(rate)}</b> per dag (laatste 30 dagen)</span>}
            </section>
          </div>

          <section className="card col" style={{ gap: 12 }}>
            <div className="row between wrap" style={{ gap: 8 }}>
              <div className="col" style={{ gap: 2 }}><h2 className="h">Waar komt je groei vandaan?</h2><span className="small muted">{g ? `Sinds ${new Date(g.since).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}` : 'Zodra tick. een paar dagen meekijkt'}</span></div>
              <div className="seg" role="group" aria-label="Periode">{[[7, '7 dagen'], [30, '30 dagen']].map(([k, l]) => <button key={k} type="button" className={per === k ? 'on' : ''} onClick={() => setPer(k)}>{l}</button>)}</div>
            </div>
            {!g ? <span className="small dim">Kom morgen terug: dan kan tick. je eerste dag vergelijken.</span> : (
              <div className="col" style={{ gap: 8 }}>
                {[['book', 'Flips', g.flips, 'winst uit je flip-journaal'], ['chart', 'Prijzen van je bezittingen', g.prices, 'je items werden meer of minder waard'], ['sword', 'Spelen', g.rest, 'bossen, skillen, drops en uitgaven (de rest van je cash-verandering)']].map(([ic, l, v, sub]) => (
                  <div key={l} className="list-row" style={{ gap: 12 }}>
                    <span className="icon-tile" style={{ width: 36, height: 36 }}><Icon name={ic} size={16} /></span>
                    <div className="col grow" style={{ gap: 0 }}><span style={{ fontWeight: 600 }}>{l}</span><span className="small dim">{sub}</span></div>
                    <span className={v > 0 ? 'up' : v < 0 ? 'down' : 'dim'} style={{ fontWeight: 700, fontSize: 16 }}>{signed(v)}</span>
                  </div>
                ))}
                <div className="row between" style={{ padding: '4px 12px' }}><span className="muted">Totaal</span><b className={g.delta >= 0 ? 'up' : 'down'}>{signed(g.delta)}</b></div>
              </div>
            )}
          </section>

          <Holdings w={w} book={book.data} save={save} />
        </>
      )}
      <FlipDashboard />
    </div>
  );
}
