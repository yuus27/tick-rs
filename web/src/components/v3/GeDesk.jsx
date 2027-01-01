// GE-terminal in het nieuwe ontwerp: één item groot in beeld met zijn grafiek, daaronder de lijst en je flips.
import { useEffect, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useAsync, getJSON } from '../../lib/api.js';
import { timeseries, RANGES } from '../../lib/market.js';
import { REL_LABEL } from '../../lib/geprice.js';
import { wikiFile } from '../../lib/theme.js';
import { wikiHref } from '../../lib/router.js';
import { nl, short, pct, ago } from '../../lib/format.js';
import { reducedMotion } from '../../lib/motion.js';
import { AreaChart, Empty, ErrorBox, Skel } from '../ui.jsx';
import { AskButton } from '../AskClaude.jsx';
import { planned } from '../FlipLog.jsx';
import { GroupBar, GroupPick } from '../WatchGroups.jsx';

const plus = (v) => (v > 0 ? '+' : '');
const SORTS = [['profit', 'Winst per 4 uur'], ['margin', 'Marge'], ['roi', 'ROI'], ['vol', 'Volume']];
export function GeImg({ it, game, big = false }) {
  const list = [`${it.name} detail.png`, it.icon, `${it.name}.png`].filter(Boolean), [i, setI] = useState(0);
  useEffect(() => setI(0), [it.id]);
  return i < list.length ? <img className={big ? 'big' : ''} src={wikiFile(game, list[i])} alt="" loading={big ? undefined : 'lazy'} referrerPolicy="no-referrer" onError={() => setI(i + 1)} /> : <span className="noimg" aria-hidden="true">?</span>;
}

function Item({ it, natureLow, ask, G, grp }) {
  const { game, watchlist, update, toast, settings } = useApp(), ranges = RANGES[game], [range, setRange] = useState(ranges[1][0]);
  const ts = useAsync(() => timeseries(game, it.id, range), [game, it.id, range]), guide = useAsync(() => getJSON(`/api/${game}/guide/${it.id}`, 30 * 60e3), [game, it.id]);
  const w = (watchlist?.[game] || []).find((x) => x.id === it.id), pts = ts.data || [];
  const setList = (f) => update('watchlist', (all) => ({ ...(all || {}), [game]: f(all?.[game] || []) }));
  const watch = () => { setList((l) => (w ? l.filter((x) => x.id !== it.id) : [...l, { id: it.id, name: it.name, below: null, above: null, ...(grp ? { g: grp } : {}) }])); toast(w ? `${it.name} van je watchlist gehaald` : `${it.name} staat op je watchlist`, 'ok'); };
  const alert = (k, v) => setList((l) => l.map((x) => (x.id === it.id ? { ...x, [k]: v ? Number(v) : null } : x)));
  const log = () => { update('journal', (j) => [planned(it, game), ...(j || [])]); toast('Flip staat gepland, onderaan bij je flips', 'ok'); };
  const alch = game === 'osrs' && it.highalch && it.low != null ? it.highalch - it.low - (natureLow || 0) : null;
  const even = it.low == null ? null : it.bond ? it.low + it.fee : Math.ceil(it.low / (1 - (game === 'osrs' ? 0.02 : (settings.rs3TaxPct || 0) / 100))), good = it.margin > 0;
  const facts = [['Koop voor', nl(it.low), `${ago(it.lowTime)} geleden`], ['Verkoop voor', nl(it.high), `${ago(it.highTime)} geleden`], ...(it.bond ? [['Tradeable maken', nl(it.fee), '10% van de guide price'], ['Marge na kosten', plus(it.margin) + nl(it.margin), `${pct(it.roi, 2)} ROI, geen GE-tax`]] : [['Marge na tax', it.margin != null ? plus(it.margin) + nl(it.margin) : '–', `${pct(it.roi, 2)} ROI, ${nl(it.tax)} tax`]]), ['Buy limit', it.limit ? nl(it.limit) : 'Onbekend', 'per vier uur'], ['Volume', nl(it.vol), 'verhandeld in een uur'], ['Quitte bij', nl(even), 'daarboven maak je winst'], ['Echt te krijgen', it.realSell != null ? nl(it.realSell) : '–', 'als je meteen verkoopt'], ...(guide.data?.price != null ? [['Guide price', nl(guide.data.price), 'wat je in-game ziet']] : []), ...(alch != null ? [['High alch', nl(it.highalch), `${plus(alch)}${nl(alch)} per cast`]] : [])];
  return (
    <section className="gd-top">
      <div className="gd-hd"><GeImg it={it} game={game} big />
        <div><h2>{it.name}</h2><h1>{it.profit > 0 ? <>{short(it.profit, 1)} <small>per vier uur</small></> : good ? <>{plus(it.margin)}{nl(it.margin)} <small>per stuk</small></> : 'Nu geen winst'}</h1>
          <p>{good && it.low != null ? `Koop voor ${nl(it.low)} en verkoop voor ${nl(it.high)}. Na tax hou je per stuk ${nl(it.margin)} over.` : it.low == null ? 'Er is nog geen prijs bekend.' : it.bond ? `Na het kopen kost het ${nl(it.fee)} om hem weer tradeable te maken. Verkoop hem pas vanaf ${nl(even)}.` : 'Na tax hou je hier niets aan over.'} <b className={it.rel === 'ok' ? 'up' : it.rel === 'laag' ? 'acc' : 'down'}>{it.rel === 'ok' ? 'De prijs is betrouwbaar.' : `${REL_LABEL[it.rel] || 'Prijs onzeker'}: ${it.relWhy?.join(', ') || 'weinig handel'}.`}</b></p>
          <div className="row wrap" style={{ gap: 10 }}><button type="button" className={`btn ${w ? '' : 'primary'}`} aria-pressed={!!w} onClick={watch}>{w ? '✓ Op je watchlist' : 'Zet op watchlist'}</button><button type="button" className="btn" onClick={log}>Plan als flip</button><a className="btn" href={wikiHref(it.name)}>Open op de wiki</a><AskButton ask={ask} label="Vraag AI" /></div></div></div>
      <div className="gd-gr"><div className="wst-pick" role="group" aria-label="Periode">{ranges.map(([k, l]) => <button key={k} type="button" aria-pressed={range === k} onClick={() => setRange(k)}>{l}</button>)}</div>
        {ts.loading ? <Skel h={260} /> : ts.error ? <ErrorBox error={ts.error} onRetry={ts.reload} /> : <AreaChart h={260} series={[{ name: 'Verkoop', values: pts.map((p) => p.hi) }, { name: 'Koop', values: pts.map((p) => p.lo) }]} labels={pts.map((p) => new Date(p.t * 1000).toLocaleString('nl-NL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }))} fmt={(v) => nl(v)} />}</div>
      <dl className="gd-facts">{facts.map(([l, v, s]) => <div key={l}><dt>{l}</dt><dd>{v}</dd><small>{s}</small></div>)}</dl>
      {w && <div className="gd-alert" key={it.id}><b>Meld het me als</b><label>de koopprijs onder<input className="input" type="number" placeholder="bv. 1200000" defaultValue={w.below ?? ''} onBlur={(e) => alert('below', e.target.value)} /></label><label>of de verkoopprijs boven<input className="input" type="number" placeholder="bv. 1400000" defaultValue={w.above ?? ''} onBlur={(e) => alert('above', e.target.value)} /></label><span>Werkt zolang tick. open staat.</span><GroupPick id={it.id} name={it.name} G={G} label /></div>}
    </section>
  );
}

export default function GeDesk({ game, m, rows, item, pick, presets, preset, setPreset, q, setQ, budget, setBudget, sort, setSort, natureLow, ask, loading, watchIds, counts, note, journal, G, grp, setGrp }) {
  const [max, setMax] = useState(12), alch = preset === 'alch' && !q, watch = preset === 'watch' && !q;
  useEffect(() => setMax(12), [preset, q, budget, sort]);
  const open = (id) => { pick(id); window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); };
  const line = (i) => (
    <li key={i.id} className={watch && G.groups.length ? 'grp' : undefined}><button type="button" aria-pressed={item?.id === i.id} onClick={() => open(i.id)}>
        <span className="im"><GeImg it={i} game={game} /></span>
        <span className="t"><strong>{i.name}{watchIds.has(i.id) && <span className="acc" title="Op je watchlist"> ★</span>}</strong><small>{i.members ? 'Members' : 'F2P'}, {ago(Math.max(i.highTime || 0, i.lowTime || 0))} geleden{i.rel && i.rel !== 'ok' ? <em className={i.rel === 'laag' ? 'acc' : 'down'} title={i.relWhy?.join(', ')}>. {REL_LABEL[i.rel]}</em> : ''}</small></span>
        <span className={m.flash[i.id] === 'up' ? 'flash-up' : m.flash[i.id] === 'down' ? 'flash-down' : ''}><b>{short(i.low)}</b><small>koop</small></span><span className={m.flash[i.id] === 'up' ? 'flash-up' : m.flash[i.id] === 'down' ? 'flash-down' : ''}><b>{short(i.high)}</b><small>verkoop, {i.bond ? `${short(i.fee)} kosten` : `${short(i.tax)} tax`}</small></span>
        <span><b className={i.margin > 0 ? '' : 'down'}>{i.margin != null ? plus(i.margin) + short(i.margin) : '–'}</b><small>marge, {pct(i.roi, 1)}</small></span><span><b>{short(i.vol)}</b><small>per uur{i.limit ? `, limit ${nl(i.limit)}` : ''}</small></span>
        <span className="p"><b className="up">{alch ? `+${nl(i.alch)}` : i.profit > 0 ? `+${short(i.profit)}` : '–'}</b><small>{alch ? 'per alch' : 'per vier uur'}</small></span></button>{watch && <GroupPick id={i.id} name={i.name} G={G} />}</li>
  );
  return (
    <div className="page gd">
      {m.error && <ErrorBox error={m.error} />}
      {loading ? <Skel h={520} /> : item ? <Item it={item} natureLow={natureLow} ask={() => ask(item)} G={G} grp={watch ? grp : null} /> : <header className="nx-hd"><h1>GE-terminal</h1><p>Zoek een item of kies een lijst.</p></header>}
      <div className="gd-find"><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek elk item" aria-label="Zoek item" /><input className="input" type="number" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Hooguit zoveel per stuk" aria-label="Maximale prijs per item" /></div>
      <div className="row wrap between" style={{ gap: 12 }}><div className="wst-pick" role="group" aria-label="Welke items">{presets.map(([k, l]) => <button key={k} type="button" aria-pressed={k === preset && !q} onClick={() => { setPreset(k); setQ(''); }}>{l}{k === 'watch' && watchIds.size > 0 ? ` ${watchIds.size}` : ''}</button>)}</div>
        <label className="gd-sort">Sorteer op <select className="input" value={sort} onChange={(e) => setSort(e.target.value)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{k === 'profit' && alch ? 'Winst per alch' : l}</option>)}</select></label></div>
      {!loading && !rows.length && <Empty icon="chart" title="Geen items">{preset === 'watch' ? grp ? 'Deze groep is nog leeg. Kies bij Alles een item en zet het in deze groep.' : 'Kies een item en zet het op je watchlist.' : 'Pas je filter aan.'}</Empty>}
      {watch && <GroupBar G={G} cur={grp} setCur={setGrp} />}
      {watch && grp === null && G.groups.length > 0
        ? G.parts.map(({ g, items }) => ({ g, l: rows.filter((i) => items.some((x) => x.id === i.id)) })).filter((x) => x.l.length).map(({ g, l }) => <section key={g || '-'} className="wg-sec"><h3 className="h">{g ? <span translate="no">{g}</span> : 'Zonder groep'}</h3><ul className="gd-list">{l.map(line)}</ul></section>)
        : <ul className="gd-list">{rows.slice(0, watch ? 150 : max).map(line)}</ul>}
      <div className="row wrap between" style={{ gap: 12 }}><p className="wst-small">{note || 'De winst rekent met de buy limit en met wat er echt verhandeld wordt.'} Prijzen van de RuneScape Wiki{m.updatedAt ? `, ${ago(m.updatedAt)} geleden ververst` : ''}.</p>{rows.length > 12 && !watch && <button type="button" className="btn" onClick={() => setMax(max > 12 ? 12 : 150)}>{max > 12 ? 'Toon minder' : `Toon alle ${rows.length}`}</button>}</div>
      <section className="gd-log"><h2 className="h">Je flips</h2>{counts.flips > 0 && <dl className="gd-facts">{[['Deze week', `${plus(counts.prof7)}${short(counts.prof7)}`, 'winst na kosten'], ['In totaal', `${plus(counts.prof)}${short(counts.prof)}`, `met ${nl(counts.flips)} ${counts.flips === 1 ? 'flip' : 'flips'}`], ['Aan tax betaald', short(counts.taxPaid), 'al verrekend']].map(([l, v, s]) => <div key={l}><dt>{l}</dt><dd>{v}</dd><small>{s}</small></div>)}</dl>}{journal}</section>
    </div>
  );
}
