// Wealth (RS3, nieuw ontwerp): je bank. Eén bedrag, een telling uit de wealth evaluator, en je duurste items naast de GE.
import { curGame } from '../../lib/games.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useScene } from '../../lib/scene.js';
import { placeScene } from '../../lib/world.js';
import { gpMarks } from '../../lib/purse.js';
import { parseGp } from '../../lib/wealth.js';
import { sellValue } from '../../lib/pricebook.js';
import { ROWS, POUCH, EVERY, everyOf, applyCount, moveItem, needsCount, moves, totalOf } from '../../lib/count.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl, short, ago } from '../../lib/format.js';
import { CountUp } from '../ui.jsx';
import { hideImg } from './TopNav.jsx';
import { ItemImg } from './Mannequin.jsx';

const CHEST = 'Bank chest.png';
const sign = (v) => `${v > 0 ? '+' : '−'}${short(Math.abs(v))}`;
const day = (t) => new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
const clock = (t) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
const every = (h) => (h === 1 ? 'Elk uur' : h === 24 ? '1x per dag' : `Elke ${h} uur`);

// ---------- tellen ----------
export function Count({ book, save, close, toast, first }) {
  const [st, setSt] = useState('start'), [v, setV] = useState(() => ROWS.map(() => '')), [res, setRes] = useState(null);
  const pick = useRef(null), alive = useRef(true);
  const read = async (blob) => {
    if (!blob) return;
    setSt('lezen'); setRes(null);
    try {
      const { readScreenshot } = await import('../../lib/ocr.js');
      const r = await readScreenshot(blob);
      if (!alive.current) return;
      if (!r || r.found < 3) { setRes({ none: true }); setSt('start'); return; }
      setV(r.v.map((x) => (x == null ? '' : nl(x)))); setRes(r); setSt('klaar');
    } catch { if (alive.current) { setRes({ none: true }); setSt('start'); } }
  };
  useEffect(() => {
    alive.current = true;
    const f = (e) => { const it = [...(e.clipboardData?.items || [])].find((x) => x.type.startsWith('image/')); if (it) { e.preventDefault(); read(it.getAsFile()); } };
    window.addEventListener('paste', f);
    return () => { alive.current = false; window.removeEventListener('paste', f); import('../../lib/ocr.js').then((m) => m.stopOcr()).catch(() => {}); };
  }, []);
  const old = curGame() === 'osrs';
  const nums = v.map((x) => parseGp(x) ?? 0), sum = totalOf(nums), off = res && !res.none && !(res.ok && sum === res.total);
  const submit = (e) => { e.preventDefault(); if (!sum) return; save((cur) => applyCount(cur, nums, book)); toast(`Geteld: ${short(sum)} aan cash en spullen`, 'ok'); close(); };
  if (old) return <CountOld {...{ book, save, close, toast, first }} />;
  return (
    <section className="bk-tel" aria-label="Je bank tellen">
      {st !== 'klaar' ? <>
        <h2 className="h">{st === 'lezen' ? 'Even lezen' : 'Open je wealth evaluator'}</h2>
        <p>{st === 'lezen' ? 'tick. zoekt de bedragen op je screenshot.' : 'Het icoontje zit onder je backpack. Laat "Include untradeable wealth" uit staan.'}</p>
        {res?.none && <p className="bk-warn" role="alert">Hier kon tick. geen bedragen op vinden. Zorg dat het hele venster erop staat, of typ ze over.</p>}
        <div className="bk-duo">
          <button type="button" className={`bk-drop ${st === 'lezen' ? 'bezig' : ''}`} disabled={st === 'lezen'} onClick={() => pick.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); read([...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith('image/'))); }}><b>Plak je screenshot</b><span>Met Ctrl+V, of klik om een plaatje te kiezen.</span></button>
          <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} />
          <div className="col" style={{ gap: 16 }}><p className="bk-tip">Win+Shift+S en dan een vak om het venster trekken. Het plaatje wordt op je eigen pc gelezen en gaat nergens heen.</p><div className="row wrap" style={{ gap: 10 }}><button type="button" className="btn" onClick={() => { setRes(null); setSt('klaar'); }}>Liever zelf typen</button>{!first && <button type="button" className="btn" onClick={close}>Sluiten</button>}</div></div>
        </div>
      </> : <form onSubmit={submit}>
        <h2 className="h">{res ? (off ? 'Kijk dit even na' : 'Klopt dit?') : 'Neem de bedragen over'}</h2>
        <p>{res ? (off ? `Samen is dit ${nl(sum)}${res.total != null ? `, maar onderaan je screenshot staat ${nl(res.total)}` : ''}. Vergelijk het met je scherm.` : 'De bedragen zijn samen precies het totaal dat op je screenshot staat.') : 'Alleen de rijen met een bedrag. De rest mag leeg blijven.'}</p>
        <ul className="bk-rows">{ROWS.map((r) => (!res || off || nums[r.i] > 0) && <li key={r.i}><label htmlFor={`bk${r.i}`}>{r.n}{r.i === POUCH && <small>Dit telt als je cash</small>}</label><input id={`bk${r.i}`} className="input mono" inputMode="numeric" value={v[r.i]} placeholder="0" onChange={(e) => setV((x) => x.map((y, i) => (i === r.i ? e.target.value : y)))} /></li>)}</ul>
        <p className="bk-som"><span>Samen</span><b>{nl(sum)}</b></p>
        <div className="row wrap" style={{ gap: 10 }}><button type="submit" className="btn primary" disabled={!sum}>Klopt, opslaan</button><button type="button" className="btn" onClick={() => { setRes(null); setSt('start'); }}>Opnieuw</button>{!first && <button type="button" className="btn" onClick={close}>Annuleren</button>}</div>
      </form>}
    </section>
  );
}

// OSRS heeft geen wealth evaluator: twee bedragen zijn genoeg
function CountOld({ book, save, close, toast, first }) {
  const [cash, setCash] = useState(''), [all, setAll] = useState('');
  const c = parseGp(cash) ?? 0, t = parseGp(all) ?? 0, rest = Math.max(0, t - c), sum = Math.max(c, t);
  const submit = (e) => { e.preventDefault(); if (!sum) return; const nums = ROWS.map(() => 0); nums[POUCH] = c; nums[2] = rest; save((cur) => applyCount(cur, nums, book)); toast(`Geteld: ${short(sum)} aan cash en spullen`, 'ok'); close(); };
  return (
    <section className="bk-tel" aria-label="Je bank tellen"><form onSubmit={submit}>
      <h2 className="h">Twee bedragen, meer niet</h2>
      <p>Speel je met RuneLite? Dan staat bovenaan je bank hoeveel alles samen waard is. Anders schat je het.</p>
      <ul className="bk-rows"><li><label htmlFor="bko1">Je coins<small>In je bank en je inventory samen</small></label><input id="bko1" className="input mono" value={cash} placeholder="12.5M" onChange={(e) => setCash(e.target.value)} /></li>
        <li><label htmlFor="bko2">Je hele bank<small>Met je coins erbij</small></label><input id="bko2" className="input mono" value={all} placeholder="80M" onChange={(e) => setAll(e.target.value)} /></li></ul>
      <p className="bk-som"><span>Samen</span><b>{nl(sum)}</b></p>
      <div className="row wrap" style={{ gap: 10 }}><button type="submit" className="btn primary" disabled={!sum}>Opslaan</button>{!first && <button type="button" className="btn" onClick={close}>Annuleren</button>}</div>
    </form></section>
  );
}

// ---------- groei ----------
function Growth({ w, total }) {
  const [on, setOn] = useState(null);
  const pts = useMemo(() => {
    const c = new Set((w.counts || []).map((x) => new Date(x.t).toDateString()));
    const h = (w.hist || []).slice(-45).map((x) => ({ t: x.t, v: x.total, c: c.has(new Date(x.t).toDateString()) }));
    const today = new Date().toDateString();
    if (h.length && new Date(h.at(-1).t).toDateString() === today) h.pop();
    return [...h, { t: Date.now(), v: total, c: c.has(today) }];
  }, [w, total]);
  if (pts.length < 3) return null;
  const W = 1200, H = 260, lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v)), pad = (hi - lo) * 0.18 || hi * 0.1 || 1, x = (i) => 14 + (i / (pts.length - 1)) * (W - 28), y = (v) => H - 14 - ((v - Math.max(0, lo - pad)) / (hi + pad - Math.max(0, lo - pad))) * (H - 28);
  const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' '), s = on != null ? pts[on] : null;
  return (
    <section className="cp-sec"><h2>Zo groeit het</h2><p aria-live="polite">{s ? `${day(s.t)}: ${short(s.v)} gp, ${s.c ? 'geteld' : 'door tick. bijgehouden'}` : 'Dikke punten zijn tellingen. Daartussen rekent tick. zelf.'}</p>
      <svg className="bk-line" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Van ${short(pts[0].v)} naar ${short(total)}`} onPointerLeave={() => setOn(null)}>
        <polygon points={`${x(0)},${H - 4} ${line} ${x(pts.length - 1)},${H - 4}`} fill="var(--acc)" opacity=".15" /><polyline points={line} fill="none" stroke="var(--acc)" strokeWidth="3" strokeLinejoin="round" />
        {pts.map((p, i) => <g key={p.t} onPointerEnter={() => setOn(i)}><circle cx={x(i)} cy={y(p.v)} r={p.c ? 9 : on === i ? 7 : 0} fill="var(--acc)" /><rect x={x(i) - W / pts.length / 2} y="0" width={W / pts.length} height={H} fill="transparent" /></g>)}
      </svg>
      <div className="bk-ax"><span>{day(pts[0].t)}, {short(pts[0].v)}</span><span>Nu, {short(total)}</span></div>
    </section>
  );
}

// Verdiend of alleen ingevuld? Het verschil van de laatste week, eerlijk gesplitst
function Earned({ g }) {
  if (!g || (!g.counted && Math.abs(g.earned) < 1000)) return null;
  const e = Math.max(0, g.earned), all = e + g.counted, days = Math.max(1, Math.round(g.span)), when = days === 1 ? 'sinds gisteren' : `in de laatste ${days} dagen`;
  return (
    <section className="cp-sec bk-earn"><h2 className={g.earned < 0 ? 'down' : ''}>{g.earned >= 0 ? '+' : '-'}{short(Math.abs(g.earned))} gp {g.earned >= 0 ? 'verdiend' : 'minder'} {when}</h2>
      {g.counted > 0 ? <><div className="bk-split" aria-hidden="true"><i style={{ width: `${Math.max(1.5, (e / all) * 100)}%` }} /><u /></div><p>Je wealth ging {short(g.delta)} omhoog, maar {short(g.counted)} daarvan is wat je zelf hebt ingevuld. Dat telt tick. niet als winst.</p></> : <p>Drops, flips, money making en prijzen van je items samen.</p>}
    </section>
  );
}

export function BankStart({ book, save, toast }) {
  useScene(placeScene(curGame(), 'geld'));
  return <div className="page bk"><header className="nx-hd"><h1>Hoeveel zit er in je bank?</h1><p>{curGame() === 'rs3' ? 'RS3 telt het voor je op. Neem dat één keer over, dan houdt tick. het bij en weet je bij elke berekening of je het kunt betalen.' : 'Vul het één keer in, dan houdt tick. het bij en weet je bij elke berekening of je het kunt betalen.'}</p></header><Count {...{ book, save, toast }} close={() => {}} first /></div>;
}

export default function Bank({ w, now, g7, goals, book, settings, save, iron, children }) {
  const { toast, update } = useApp();
  useScene(placeScene(curGame(), 'geld'));
  const [tel, setTel] = useState(false), [name, setName] = useState(''), [qty, setQty] = useState('1');
  const marks = gpMarks(now.total, goals), end = marks.at(-1)?.v, hours = everyOf(settings);
  const items = useMemo(() => (w.holdings || []).map((h) => ({ ...h, p: sellValue(book?.byId?.[h.id], curGame(), settings), was: book?.byId?.[h.id]?.sellT })).sort((a, b) => (b.p || 0) * b.qty - (a.p || 0) * a.qty), [w.holdings, book, settings]);
  const m = useMemo(() => moves(w, book), [w, book]);
  const options = useMemo(() => Object.values(book?.byId || {}).filter((x) => x.price).sort((a, b) => b.price - a.price).slice(0, 3000), [book]);
  const found = book?.byName?.[name.trim().toLowerCase()];
  const add = (e) => { e.preventDefault(); const n = parseGp(qty); if (!found || !n) return; save((cur) => moveItem(cur, found, ((cur.holdings || []).find((h) => h.id === found.id)?.qty || 0) + n, book)); setName(''); setQty('1'); };
  const drop = (h) => { save((cur) => moveItem(cur, h, 0, book)); toast(w.count ? `${h.name} telt weer mee in de rest van je bank` : `${h.name} is weg`, { kind: 'ok', action: { label: 'Terugzetten', run: () => save((cur) => moveItem(cur, h, h.qty, book)) } }); };
  const start = () => { document.activeElement?.blur?.(); setTel(true); };
  const old = needsCount(w), next = m.at ? m.at + hours * 36e5 : null;
  return (
    <div className="page bk">
      <div className="bk-top"><div><h1><CountUp value={now.total} format={short} /></h1><p className="bk-zin">{iron ? 'zit er in je bank' : 'als je alles nu verkoopt'}</p>
        <ul className="bk-drie"><li><b>{short(now.cashNow)}</b><span>cash om uit te geven</span></li><li><b>{short(now.items + now.other)}</b><span>{iron ? 'aan spullen, volgens de GE' : 'aan spullen, na GE tax'}</span></li>{g7 && Math.abs(g7.earned) >= 1000 && <li><b>{sign(g7.earned)}</b><span>{g7.span >= 6 ? 'in de afgelopen week' : g7.span < 1.5 ? 'sinds gisteren' : `in ${Math.round(g7.span)} dagen`}</span></li>}</ul></div>
        <img src={wikiFile(curGame(), CHEST)} alt="" referrerPolicy="no-referrer" onError={hideImg} /></div>
      {!tel && <div className={`bk-brief ${old ? '' : 'stil'}`}><div><b>{w.count ? `Geteld op ${day(w.count.t)}` : 'Je bank is nog niet geteld'}</b>{w.count ? (old ? 'Sindsdien telt tick. door met je flips en wat je bijboekt. Tijd voor een nieuwe? Dat is zo gebeurd.' : 'Vanaf hier telt tick. zelf door met je flips en wat je bijboekt.') : `Nu telt alleen wat je zelf invulde. ${curGame() === 'rs3' ? 'Met de wealth evaluator van RS3 klopt het tot op de gp.' : 'Vul twee bedragen in en het klopt weer.'}`}</div><button type="button" className="btn" onClick={start}>{w.count ? 'Opnieuw tellen' : 'Tel mijn bank'}</button></div>}
      {tel && <Count {...{ book, save, toast }} close={() => { setTel(false); window.scrollTo({ top: 0 }); }} />}

      <section className="cp-sec"><h2>Je duurste spullen</h2>
        <div className="bk-ge">
          <p>{items.length ? <>{m.prev ? (m.sum ? <><strong className={m.sum > 0 ? 'up' : 'down'}>{sign(m.sum)}</strong> sinds de vorige controle.</> : 'Sinds de vorige controle bleef alles gelijk.') : 'De eerste prijzen zijn opgeslagen.'}{m.day && m.sumDay ? <> In een dag: <strong className={m.sumDay > 0 ? 'up' : 'down'}>{sign(m.sumDay)}</strong>.</> : null}{next ? ` Volgende controle rond ${clock(next)}.` : ''}</> : 'Zet je duurste items erbij. tick. legt ze dan steeds naast de GE-prijs.'}</p>
          {items.length > 0 && <div className="wst-pick" role="group" aria-label="Hoe vaak vergelijken met de GE">{EVERY.map((h) => <button key={h} type="button" aria-pressed={hours === h} onClick={() => update('settings', (s) => ({ ...s, priceHours: h }))}>{every(h)}</button>)}</div>}
        </div>
        <ul className="bk-items">{items.map((h) => { const x = m.by[h.id], d = x?.day || x?.step, pct = x?.day ? x.dayPct : x?.pct; return (
          <li key={h.id}><button type="button" onClick={() => drop(h)} aria-label={`Haal ${h.name} weg`} title="Haal weg">✕</button><a href={href('wiki', h.name)} tabIndex={-1} aria-hidden="true"><ItemImg name={h.name} /></a><b>{h.p == null ? '?' : short(h.p * h.qty)}</b><span>{h.qty > 1 ? `${nl(h.qty)} x ` : ''}{h.name}</span>
            <small className={d > 0 ? 'up' : d < 0 ? 'down' : ''}>{h.p == null ? 'Nu geen prijs' : d ? `${sign(d * h.qty)} (${pct > 0 ? '+' : '−'}${Math.abs(pct * 100).toLocaleString('nl-NL', { maximumFractionDigits: 1 })}%)${x.day ? ' in een dag' : ''}` : h.was && Date.now() - h.was > 864e5 ? `Laatst verkocht ${ago(h.was)} geleden` : 'Prijs gelijk'}</small></li>); })}
          {w.count && <li className="rest"><img src={wikiFile(curGame(), CHEST)} alt="" referrerPolicy="no-referrer" onError={hideImg} /><b>{short(now.other)}</b><span>de rest van je bank, in één bedrag</span></li>}</ul>
        <form className="bk-form" onSubmit={add}><input className="input" list="bk-list" placeholder="Item, bv. Amulet of fury" value={name} onChange={(e) => setName(e.target.value)} aria-label="Item" /><datalist id="bk-list">{name.trim().length > 1 && options.filter((o) => o.name.toLowerCase().includes(name.trim().toLowerCase())).slice(0, 40).map((o) => <option key={o.id} value={o.name} />)}</datalist><input className="input n" value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Aantal" /><button className="btn" type="submit" disabled={!found}>Zet erbij</button></form>
      </section>

      {end && <section className="cp-sec"><h2>Je weg naar {short(marks[0].v)}</h2><div className="va-way" style={{ marginTop: 18 }} role="img" aria-label={`Nog ${short(marks[0].v - now.total)} tot ${short(marks[0].v)}`}><div><i style={{ width: `${Math.max(0.5, (Math.max(0, now.total) / end) * 100)}%` }} /></div>{marks.map((x) => <span key={x.v} style={{ left: `${(x.v / end) * 100}%` }}><b>{short(x.v)}</b>{x === marks[0] ? ` nog ${short(x.v - now.total)}` : ''}</span>)}</div></section>}
      <Earned g={g7} />
      <Growth w={w} total={now.total} />
      <div className="row wrap" style={{ gap: 10, marginTop: 26 }}><a className="btn primary" href="#/tools">Wat kan ik hiermee trainen?</a><a className="btn" href="#/money">Money making</a>{!iron && <a className="btn" href="#/ge">Bekijk flips</a>}</div>
      <p className="wst-small">Niet meegeteld: spullen in je player-owned house, bij tool leprechauns, in je ore box en in boss chests. Zet die er zelf bij als ze veel waard zijn.</p>
      <details className="nx-more" id="va-more"><summary>Bijboeken, details en flips</summary><div className="col" style={{ gap: 18, paddingTop: 14 }}>{children}</div></details>
    </div>
  );
}
