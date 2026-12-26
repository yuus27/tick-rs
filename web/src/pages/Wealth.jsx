import { useBack } from '../lib/scroll.js';
import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { isV3 } from '../lib/places.js';
import { href } from '../lib/router.js';
import { nl, short, ago } from '../lib/format.js';
import { usePriceBook, sellValue, isStale } from '../lib/pricebook.js';
import { getJSON } from '../lib/api.js';
import { wealthNow, growth, ratePerDay, flipStats, parseGp, dayKey, adjSince, applyAdj, removeAdj } from '../lib/wealth.js';

// Aantal aanpassen zonder dat een tussenstand (leeg of 0 tijdens het typen) het item meteen verwijdert:
// opslaan bij Enter of als je het veld verlaat; ongeldig of 0 zet de oude waarde terug (verwijderen gaat via het prullenbakje).
function QtyInput({ value, onCommit, label }) {
  const [draft, setDraft] = useState(null);
  const commit = () => {
    if (draft == null) return;
    const n = parseGp(draft);
    if (n != null && n > 0 && n !== value) onCommit(n);
    setDraft(null);
  };
  return (
    <input className="input mono" style={{ width: 90, height: 32 }} value={draft ?? value} aria-label={label}
      onChange={(e) => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') setDraft(null); }} />
  );
}
import { Icon, PageHead, Empty, Gp, ItemIcon, Skel, CountUp, Toggle, delay } from '../components/ui.jsx';
import Bank, { BankStart } from '../components/v3/Bank.jsx';
import { moveItem } from '../lib/count.js';
import { useAskClaude, roughGp } from '../lib/askClaude.js';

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
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: '100%', height: 180 }} role="img" aria-label="Wealth per day">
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
        <h2 className="h">Flip dashboard</h2>
        <Empty icon="book" title="Nog geen flips gelogd" action={<a className="btn sm" href={href('ge')}>Naar het flip-journaal</a>}>Log je flips in de GE-terminal (of importeer ze uit Flipping Utilities). Dan zie je hier je winst per dag, je beste items en hoeveel tax je betaalt.</Empty>
      </section>
    );
  }
  return (
    <section className="card col" style={{ gap: 14 }}>
      <div className="row between wrap" style={{ gap: 8 }}>
        <div className="col" style={{ gap: 2 }}><h2 className="h">Flip dashboard</h2><span className="small muted">Uit je flip-journaal, alle accounts samen</span></div>
        <a className="btn sm ghost" href={href('ge')}>Flip loggen <Icon name="arrow" size={14} /></a>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        {[['Vandaag', s.day], ['Deze week', s.week], ['Deze maand', s.month], ['Total', s.total]].map(([l, v]) => (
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
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 14 }}>
        <div className="col" style={{ gap: 6, minWidth: 0 }}>
          <span className="small dim">Best items</span>
          {s.best.length ? s.best.map((it, i) => (
            <div key={it.name} className="list-row rise" style={{ ...delay(i, 0, 0.03), gap: 10 }}>
              <ItemIcon item={{ name: it.name, icon: `${it.name}.png` }} size={24} />
              <span className="grow trunc" style={{ fontWeight: 600 }}>{it.name}</span>
              <span className="small dim">{it.n}×</span>
              <span className="up" style={{ fontWeight: 700 }}>{signed(it.profit)}</span>
            </div>
          )) : <span className="small dim">Nog geen winstgevende flips.</span>}
        </div>
        <div className="col" style={{ gap: 6, minWidth: 0 }}>
          <span className="small dim">Losses</span>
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

// Officiële gidsprijs van Jagex (wat de GE in-game laat zien), om te vergelijken
function useGuide(game, ids) {
  const [g, setG] = useState({});
  const key = ids.join(',');
  useEffect(() => {
    let off = false;
    for (const id of ids.slice(0, 30)) {
      getJSON(`/api/${game}/guide/${id}`, 30 * 60e3).then((r) => { if (!off && r?.price != null) setG((x) => ({ ...x, [id]: r.price })); }).catch(() => {});
    }
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, key]);
  return g;
}

function Holdings({ w, book, save }) {
  const { game, settings } = useApp();
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const list = w.holdings || [];
  const options = useMemo(() => Object.values(book?.byId || {}).filter((x) => x.price).sort((a, b) => b.price - a.price).slice(0, 3000), [book]);
  const add = (e) => {
    e.preventDefault();
    const it = book?.byName?.[name.trim().toLowerCase()];
    const n = parseGp(qty);
    if (!it || !n) return;
    save((cur) => moveItem(cur, it, ((cur.holdings || []).find((x) => x.id === it.id)?.qty || 0) + n, book));
    setName(''); setQty('1');
  };
  const setQ = (id, n) => save((cur) => { const it = (cur.holdings || []).find((x) => x.id === id); return it ? moveItem(cur, it, n, book) : cur; });
  const guide = useGuide(game, list.map((h) => h.id));
  return (
    <section className="card col" style={{ gap: 12 }}>
      <div className="col" style={{ gap: 2 }}>
        <h2 className="h">Items</h2>
        <span className="small muted">{book?.daily
          ? 'Items die je bewaart (bijv. gear of een investering). tick. telt ze tegen wat je krijgt als je ze nu verkoopt, na GE tax.'
          : 'Items die je bewaart (bijv. gear of een investering). tick. telt ze tegen wat je krijgt als je ze nu verkoopt: de laatste instant sell, min 2% tax.'}</span>
      </div>
      <form onSubmit={add} className="row wrap" style={{ gap: 8 }}>
        <input className="input grow" list="wealth-items" placeholder="Item, bv. Twisted bow" value={name} onChange={(e) => setName(e.target.value)} aria-label="Item" style={{ minWidth: 200 }} />
        <datalist id="wealth-items">{options.map((o) => <option key={o.id} value={o.name} />)}</datalist>
        <input className="input mono" style={{ width: 110 }} value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Amount" placeholder="Amount" />
        <button className="btn" type="submit" disabled={!book?.byName?.[name.trim().toLowerCase()]}><Icon name="plus" size={15} /> Toevoegen</button>
      </form>
      {list.length > 0 && (
        <div className="col" style={{ gap: 6 }}>
          {list.map((h) => {
            const row = book?.byId?.[h.id];
            const p = sellValue(row, game, settings);
            const old = !book?.daily && isStale(row);
            return (
              <div key={h.id} className="list-row" style={{ gap: 10 }}>
                <ItemIcon item={row || { name: h.name, icon: `${h.name}.png` }} size={26} />
                <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                  <span className="trunc" style={{ fontWeight: 600 }}>{h.name}</span>
                  <span className="small dim wrap-txt">
                    {p == null ? 'geen GE-prijs' : book?.daily ? `${short(p)} per stuk na tax` : <>{short(p)} per stuk na tax · <span className={old ? 'warn-txt' : ''} title={old ? 'Lang niet verhandeld: de echte prijs kan anders zijn' : undefined}>{old && <Icon name="info" size={12} style={{ verticalAlign: '-2px' }} />} verkocht {ago(row.sellT)} geleden</span>{row.buy != null && <> · kopen {short(row.buy)}</>}</>}
                    {!book?.daily && guide[h.id] != null && <> · gids in-game {short(guide[h.id])}</>}
                  </span>
                </div>
                <QtyInput value={h.qty} onCommit={(n) => setQ(h.id, n)} label={`Aantal ${h.name}`} />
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

const SRC = { ge: ['coins', 'GE'], hand: ['plus', 'Zelf'], ai: ['spark', 'AI'] };

// Losse cash-wijzigingen sinds je laatste invoer: GE-sync, wat je zelf invulde, en wat de AI deed
function CashChanges({ w, save, toast }) {
  const list = adjSince(w).slice().reverse();
  if (!list.length) return null;
  const remove = (a) => {
    save((cur) => removeAdj(cur, [a.id]));
    toast('Wijziging verwijderd', { kind: 'ok', action: { label: 'Terugzetten', run: () => save((cur) => applyAdj(cur, [a]) || cur) } });
  };
  return (
    <section className="card col" style={{ gap: 10 }}>
      <div className="col" style={{ gap: 2 }}><h2 className="h">Cash-wijzigingen</h2><span className="small muted">Sinds je je cash {ago(w.cashAt)} geleden invulde. Klopt er iets niet, haal het dan weg.</span></div>
      <div className="col" style={{ gap: 6 }}>
        {list.slice(0, 25).map((a, i) => {
          const [ic0, lbl] = SRC[a.src] || SRC.hand;
          const ic = a.src === 'hand' && a.amt < 0 ? 'minus' : ic0;
          return (
            <div key={a.id} className="list-row rise" style={{ ...delay(i, 0, 0.02), gap: 10 }}>
              {a.itemId ? <ItemIcon item={{ name: a.name, icon: `${a.name}.png` }} size={26} /> : <span className="icon-tile" style={{ width: 30, height: 30 }}><Icon name={ic} size={14} /></span>}
              <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                <span className="trunc" style={{ fontWeight: 600 }}>{a.src === 'ge' ? `${a.side === 'sell' ? 'Verkocht' : 'Gekocht'}: ${nl(a.qty)}× ${a.name}` : a.note || (a.amt > 0 ? 'Ontvangen' : 'Uitgegeven')}</span>
                <span className="small dim">{lbl} · {ago(a.t)} geleden{a.hold ? ` · bezittingen ${a.hold > 0 ? '+' : ''}${nl(a.hold)}` : ''}</span>
              </div>
              <span className={a.amt >= 0 ? 'up' : 'down'} style={{ fontWeight: 700 }}>{signed(a.amt)}</span>
              <button type="button" className="btn sm icon ghost" onClick={() => remove(a)} aria-label="Wijziging verwijderen"><Icon name="x" size={14} /></button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// Automatisch meetellen via Flipping Utilities (alleen OSRS: de plugin draait in RuneLite)
function GeSyncCard({ w, rsn, save }) {
  const [st, setSt] = useState(null);
  const on = !!w.ge?.on;
  useEffect(() => {
    let off = false;
    const load = () => getJSON('/api/gesync/status', 0).then((r) => { if (!off) setSt(r); }).catch(() => {});
    load();
    // Net aangezet: meteen een ronde laten draaien, zodat de status klopt
    if (on) fetch('/api/gesync/run', { method: 'POST', headers: { 'X-Tick': '1' } }).then(load).catch(() => {});
    const t = setInterval(() => { if (!document.hidden) load(); }, 15000);
    return () => { off = true; clearInterval(t); };
  }, [on]);
  const mine = st?.accounts?.[`osrs:${String(rsn).toLowerCase()}`];
  const files = st?.files || [];
  const match = files.find((f) => f.name.toLowerCase().replace(/[\s_-]+/g, ' ') === String(rsn).toLowerCase().replace(/[\s_-]+/g, ' '));
  const pick = w.ge?.file || match?.file || '';
  const toggle = (v) => save((cur) => ({ ...cur, ge: v ? { on: true, since: Date.now(), file: cur.ge?.file || (match ? null : files.length === 1 ? files[0].file : null) } : { ...(cur.ge || {}), on: false } }));
  const setFile = (f) => save((cur) => ({ ...cur, ge: { ...(cur.ge || {}), file: f || null, since: cur.ge?.on ? Date.now() : cur.ge?.since } }));
  const ready = !!(match || w.ge?.file);
  return (
    <section className="card col" style={{ gap: 10 }}>
      <div className="row between" style={{ gap: 10 }}>
        <div className="col" style={{ gap: 2 }}><h2 className="h">GE-sync</h2><span className="small muted">Elke aan- en verkoop telt vanzelf mee</span></div>
        <Toggle on={on} onChange={toggle} label="GE-sync" />
      </div>
      <span className="small muted">tick. kan je bank niet zien, maar de RuneLite-plugin <b style={{ color: 'var(--tx)' }}>Flipping Utilities</b> houdt elke GE-transactie bij. Met GE-sync aan telt tick. die vanzelf bij je cash (verkopen na tax), en past je bezittingen aan als je een item verkoopt dat erin staat.</span>
      {!st ? null : !st.found ? (
        <span className="small warn-txt"><Icon name="info" size={13} style={{ verticalAlign: '-2px' }} /> Flipping Utilities niet gevonden. Installeer hem in RuneLite (Plugin Hub) en log één keer in.</span>
      ) : (
        <>
          {(!match || w.ge?.file) && files.length > 0 && (
            <label className="col small" style={{ gap: 4 }}>
              <span className="muted">Welk Flipping Utilities-account hoort bij {rsn}?</span>
              <select className="input" value={pick} onChange={(e) => setFile(e.target.value)}>
                <option value="">{match ? `${match.name} (zelfde naam)` : 'Kies een account'}</option>
                {files.map((f) => <option key={f.file} value={f.file}>{f.name}</option>)}
              </select>
            </label>
          )}
          {on && (
            <span className="small dim">
              {mine?.error ? <span className="warn-txt">{mine.error}</span> : mine?.file ? <>Volgt <b style={{ color: 'var(--tx)' }}>{mine.file.replace(/\.json$/i, '')}</b> · aan sinds {ago(w.ge.since)} geleden{mine.last ? ` · laatste transactie ${ago(mine.last)} geleden` : ''}</> : ready ? 'Wordt zo opgepakt…' : 'Kies hierboven het account.'}
            </span>
          )}
          {on && <span className="small dim">Flips uit je journaal tellen nu niet meer los mee: die handel ziet GE-sync al.</span>}
        </>
      )}
    </section>
  );
}

export default function Wealth() {
  const { game, cfg, rsn, wealth, journal, settings, update, toast, goals, player } = useApp();
  const v3 = isV3(settings);
  const key = rsn ? acctKey(game, rsn) : null;
  const w = key ? wealth?.[key] : null;
  const book = usePriceBook(game);
  const [val, setVal] = useState('');
  const [delta, setDelta] = useState('');
  const [note, setNote] = useState('');
  const [range, setRange] = useBack('Wealth.range', 30);
  const [per, setPer] = useBack('Wealth.per', 7);

  const save = (fn) => update('wealth', (all) => ({ ...(all || {}), [key]: fn({ hist: [], holdings: [], ...((all || {})[key] || {}) }) }));
  const setCash = (e) => {
    e.preventDefault();
    const v = parseGp(val);
    if (v == null) { toast('Vul een bedrag in, bv. 412m, 1,2b of 350k', 'warn'); return; }
    save((cur) => ({ ...cur, cash: v, cashAt: Date.now() }));
    setVal('');
    toast(`Cash bijgewerkt: ${short(v)}`, 'ok');
  };

  const addDelta = (sign) => (e) => {
    e?.preventDefault?.();
    const raw = delta.trim();
    const neg = sign < 0 || /^[-−]/.test(raw);
    const v = parseGp(raw.replace(/^[+\-−]/, ''));
    if (!v) { toast('Vul een bedrag in, bv. 45k of 12m', 'warn'); return; }
    const amt = neg ? -v : v;
    const a = { id: 'h' + Date.now().toString(36), t: Date.now(), at: Date.now(), src: 'hand', amt, note: note.trim().slice(0, 80) || null };
    save((cur) => applyAdj(cur, [a]) || cur);
    setDelta(''); setNote('');
    toast(`${signed(amt)} cash${a.note ? ` (${a.note})` : ''}`, { kind: 'ok', action: { label: 'Ongedaan maken', run: () => save((cur) => removeAdj(cur, [a.id])) } });
  };

  const now = useMemo(() => (w && book.data ? wealthNow(w, journal, game, key, settings, book.data) : null), [w, book.data, journal, game, key, settings]);
  const g = useMemo(() => (now ? growth(w, now, journal, game, key, settings, per) : null), [w, now, journal, game, key, settings, per]);
  useAskClaude(() => ({
    pagina: 'wealth', titel: 'Wealth',
    vragen: ['Hoe laat ik mijn vermogen het snelst groeien met mijn account?', 'Welke van mijn bezittingen kan ik beter verkopen of houden?'],
    context: { Cash: now?.cashNow, Bezittingen: now?.items, Vermogen: now?.total },
    data: now ? [
      `Vermogen ${roughGp(now.total)} (cash ${roughGp(now.cashNow)}, bezittingen ${roughGp(now.items + now.other)}${w?.count ? `, bank geteld op ${new Date(w.count.t).toLocaleDateString('nl-NL')}` : ''})`,
      (w?.holdings || []).length ? `Bezittingen: ${(w.holdings || []).slice(0, 15).map((h) => `${h.qty}x ${h.name}`).join(', ')}` : null,
      g ? `Verdiend laatste ${per} dagen: ${roughGp(g.earned)}${g.counted ? ` (daarnaast ${roughGp(g.counted)} zelf ingevuld)` : ''}` : null,
    ].filter(Boolean) : [],
    tools: ['get_tick_data', 'get_ge_prices', 'money_making_for_me'],
  }));
  const g7 = useMemo(() => (now ? growth(w, now, journal, game, key, settings, 7) : null), [w, now, journal, game, key, settings]);
  const rate = now ? ratePerDay(w, now, journal, game, key, settings) : null;
  const hist = useMemo(() => {
    const h = [...(w?.hist || [])];
    // Vandaag altijd live tonen
    if (now) { const d = dayKey(); if (h.length && h[h.length - 1].d === d) h.pop(); h.push({ d, t: Date.now(), total: now.total }); }
    return h;
  }, [w, now]);

  const manage = now && (
        <>
          <div className="grid wealth-main" style={{ gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', gap: 16 }}>
            <section className="card col" style={{ gap: 10 }}>
              <div className="row between wrap" style={{ gap: 8 }}>
                <h2 className="h">Wealth per day</h2>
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
              <div className="divider" />
              <span className="small muted">Of tel er iets bij of af, bv. een verkoop of een aankoop:</span>
              <form onSubmit={addDelta(1)} className="col" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8 }}>
                  <input className="input mono" style={{ width: 120 }} value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="bv. 45k" aria-label="Bedrag" />
                  <input className="input grow" style={{ minWidth: 0 }} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Waarvoor (optioneel)" aria-label="Omschrijving" maxLength={80} />
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn sm grow" type="submit"><Icon name="plus" size={14} /> Ontvangen</button>
                  <button className="btn sm grow" type="button" onClick={addDelta(-1)}><Icon name="minus" size={14} /> Uitgegeven</button>
                </div>
              </form>
              {rate != null && <span className="small">Pace: <b className={rate >= 0 ? 'up' : 'down'}>{signed(rate)}</b> per dag (laatste 30 dagen)</span>}
            </section>
          </div>

          <section className="card col" style={{ gap: 12 }}>
            <div className="row between wrap" style={{ gap: 8 }}>
              <div className="col" style={{ gap: 2 }}><h2 className="h">Waar komt je groei vandaan?</h2><span className="small muted">{g ? `Sinds ${new Date(g.since).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}` : 'Zodra tick. een paar dagen meekijkt'}</span></div>
              <div className="seg" role="group" aria-label="Periode">{[[7, '7 dagen'], [30, '30 dagen']].map(([k, l]) => <button key={k} type="button" className={per === k ? 'on' : ''} onClick={() => setPer(k)}>{l}</button>)}</div>
            </div>
            {!g ? <span className="small dim">Kom morgen terug: dan kan tick. je eerste dag vergelijken.</span> : (
              <div className="col" style={{ gap: 8 }}>
                {[['book', 'Flips', g.flips, 'winst uit je flip-journaal'], ...(w.ge?.on || g.ge ? [['coins', 'GE-handel', g.ge, 'aan- en verkopen via GE-sync (netto)']] : []), ['chart', 'Prijzen van je items', g.prices, 'je items werden meer of minder waard'], ...(g.counted ? [['bank', 'Zelf ingevuld', g.counted, 'je bank of items voor het eerst toegevoegd, dus geen winst']] : []), ['sword', 'Spelen', g.rest, 'bossen, skillen, drops, uitgaven en wat je zelf bijtelde']].map(([ic, l, v, sub]) => (
                  <div key={l} className="list-row" style={{ gap: 12 }}>
                    <span className="icon-tile" style={{ width: 36, height: 36 }}><Icon name={ic} size={16} /></span>
                    <div className="col grow" style={{ gap: 0 }}><span style={{ fontWeight: 600 }}>{l}</span><span className="small dim">{sub}</span></div>
                    <span className={v > 0 ? 'up' : v < 0 ? 'down' : 'dim'} style={{ fontWeight: 700, fontSize: 16 }}>{signed(v)}</span>
                  </div>
                ))}
                <div className="row between" style={{ padding: '4px 12px' }}><span className="muted">Total</span><b className={g.delta >= 0 ? 'up' : 'down'}>{signed(g.delta)}</b></div>
              </div>
            )}
          </section>

          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16, alignItems: 'start' }}>
            {game === 'osrs' && <GeSyncCard w={w} rsn={rsn} save={save} />}
            <CashChanges w={w} save={save} toast={toast} />
          </div>

          <Holdings w={w} book={book.data} save={save} />
        </>
  );
  if (v3 && game === 'rs3' && rsn && (!w || w.cash == null) && book.data) return <BankStart book={book.data} save={save} toast={toast} />;
  if (v3 && game === 'rs3' && now && w.cash != null) return <Bank w={w} now={now} g7={g7} goals={goals || []} book={book.data} settings={settings} save={save} iron={settings.acct?.rs3?.iron ?? player.data?.ironman ?? false}>{manage}<FlipDashboard /></Bank>;

  return (
    <div className="page col" style={{ gap: 18 }}>
      <PageHead eyebrow={<><span>{cfg.label}</span><span className="dim">{rsn ? `wealth van ${rsn}` : 'wealth'}</span></>} title={v3 && now ? `${short(now.total)} gp` : 'Wealth'} sub={v3 && now ? `${short(now.cashNow)} in cash en ${short(now.items)} in items.${g7 ? ` ${signed(g7.earned)} in de laatste 7 dagen.` : ''}` : 'Je cash, je bezittingen en je flips: waar je GP vandaan komt en waar het heen gaat'} />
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
          <div className="grid v3-hide" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
            <div className="card stat col rise accent"><span className="lbl">Wealth</span><span className="val num"><Gp value={now.total} size={26} /></span><span className="small dim">cash + items</span></div>
            <div className="card stat col rise" style={{ animationDelay: '.04s' }}><span className="lbl">Cash</span><span className="val num"><CountUp value={now.cashNow} format={short} /></span><span className="small dim">{now.flipCount || now.adjCount ? `${signed(now.flipsSince + now.adjTotal)} uit ${[now.flipCount && `${now.flipCount} flip${now.flipCount === 1 ? '' : 's'}`, now.adjCount && `${now.adjCount} wijziging${now.adjCount === 1 ? '' : 'en'}`].filter(Boolean).join(' en ')} sinds je invoer` : `ingevuld ${ago(w.cashAt)} geleden`}</span></div>
            <div className="card stat col rise" style={{ animationDelay: '.08s' }}><span className="lbl">Items</span><span className="val num"><CountUp value={now.items} format={short} /></span><span className="small dim">{(w.holdings || []).length ? `${w.holdings.length} item${w.holdings.length === 1 ? '' : 's'}, ${'tegen verkoopwaarde nu'}` : 'nog niets toegevoegd'}</span></div>
            <div className="card stat col rise" style={{ animationDelay: '.12s' }}><span className="lbl">Last 7 days</span><span className={`val num ${g7 ? (g7.earned >= 0 ? 'up' : 'down') : ''}`}>{g7 ? signed(g7.earned) : '–'}</span><span className="small dim">{g7 ? `≈ ${signed(g7.perDay)} per dag` : 'tick. meet vanaf vandaag'}</span></div>
          </div>

          {manage}
        </>
      )}
      <FlipDashboard />
    </div>
  );
}
