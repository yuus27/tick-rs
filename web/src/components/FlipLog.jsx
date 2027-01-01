// Je flips, stap voor stap: gepland, kopen, verkopen, klaar. Je klikt zelf door; winst telt pas mee als hij klaar is.
import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { STEPS, flipDone, flipFee, flipProfit, flipTax, isBond, moveFlip, openFlips, stepOf } from '../lib/flips.js';
import { nl, short, ago } from '../lib/format.js';
import { Empty, Gp, Icon, ItemIcon } from './ui.jsx';
import FUImport from './FUImport.jsx';

const plus = (v) => (v > 0 ? '+' : '');
const NEXT = { plan: 'Koopbod geplaatst', buy: 'Gekocht, nu verkopen', sell: 'Verkocht' };
const INFO = { plan: 'Nog niets gekocht', buy: 'Je koopbod staat op de GE', sell: 'Je verkoopbod staat op de GE' };
// Een flip klaarzetten vanaf een item
export const planned = (it, game) => ({ id: Date.now().toString(36), game, itemId: it.id, name: it.name, qty: it.bond ? 1 : it.limit || 1, buy: it.low ?? it.high ?? 0, sell: it.high ?? it.low ?? 0, step: 'plan', ...(it.bond && it.fee ? { guide: it.fee * 10 } : {}), at: Date.now() });

function Num({ j, k, label, set }) {
  const save = (e) => { const v = Math.round(Number(e.target.value)); if (v > 0 && v !== j[k]) set({ [k]: v }); else e.target.value = j[k]; };
  return <label>{label}<input key={j[k]} className="input" type="number" min="1" defaultValue={j[k]} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>;
}
function Steps({ step }) {
  const at = STEPS.findIndex((x) => x[0] === step);
  return <ol className="fl-steps">{STEPS.map(([k, l], i) => <li key={k} className={i < at ? 'ok' : i === at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}>{l}</li>)}</ol>;
}
function Open({ j, it, game, settings, set, move, del }) {
  const p = flipProfit(game, j, settings), step = stepOf(j), bond = isBond(j), fee = flipFee(j);
  return (
    <li className="fl-card">
      <div className="hd"><ItemIcon item={it || { name: j.name }} size={38} /><div><b>{j.name}</b><small>{INFO[step]}, {ago(j.at)} geleden</small></div><div className="p"><b className={p >= 0 ? 'up' : 'down'}>{plus(p)}{short(p)}</b><small>verwacht</small></div></div>
      <Steps step={step} />
      <div className="fl-nums"><Num j={j} k="qty" label="Aantal" set={set} /><Num j={j} k="buy" label="Koop voor" set={set} /><Num j={j} k="sell" label="Verkoop voor" set={set} /></div>
      {bond && <label className="fl-own"><input type="checkbox" checked={!!j.owned} onChange={(e) => set({ owned: e.target.checked })} /> <span>Gekocht met echt geld, dus al tradeable{fee > 0 ? `. Nu reken ik ${short(fee)} om hem tradeable te maken` : ''}</span></label>}
      <div className="row wrap" style={{ gap: 8 }}><button type="button" className="btn primary" onClick={() => move(1)}>{NEXT[step]}</button>{step !== 'plan' && <button type="button" className="btn" onClick={() => move(-1)}>Stap terug</button>}<button type="button" className="btn ghost" onClick={del} aria-label={`Verwijder flip ${j.name}`}><Icon name="trash" size={16} /></button></div>
    </li>
  );
}

const BLANK = { name: '', qty: '', buy: '', sell: '', step: 'plan', owned: false };
export default function FlipLog({ byId, bare = false }) {
  const { game, journal, update, settings, toast } = useApp();
  const [form, setForm] = useState(BLANK), [err, setErr] = useState(''), [imp, setImp] = useState(false), [max, setMax] = useState(20);
  const byName = useMemo(() => Object.fromEntries(Object.values(byId || {}).map((i) => [i.name.toLowerCase(), i])), [byId]);
  const mine = useMemo(() => (journal || []).filter((j) => j.game === game), [journal, game]), done = mine.filter(flipDone), total = done.reduce((a, j) => a + flipProfit(game, j, settings), 0), { open, expect, tied } = openFlips(journal, game, settings);
  const put = (k) => (e) => { setErr(''); setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }); };
  const edit = (id, f) => update('journal', (l) => (l || []).map((x) => (x.id === id ? f(x) : x)));
  const del = (id) => update('journal', (l) => (l || []).filter((x) => x.id !== id));
  const move = (j, d) => { edit(j.id, (x) => moveFlip(x, d)); if (d > 0 && stepOf(j) === 'sell') { const p = flipProfit(game, j, settings); toast(p >= 0 ? `${j.name} verkocht: ${plus(p)}${short(p)} winst` : `${j.name} verkocht met ${short(-p)} verlies`, 'ok'); } };
  const add = (e) => {
    e.preventDefault();
    const qty = Math.round(Number(form.qty)), buy = Math.round(Number(form.buy)), sell = Math.round(Number(form.sell)), name = form.name.trim(), it = byName[name.toLowerCase()];
    if (!name || !(qty > 0) || !(buy > 0) || !(sell > 0)) { setErr('Vul een item, aantal, koopprijs en verkoopprijs in.'); return; }
    const bond = isBond(it || { name });
    update('journal', (l) => [{ id: Date.now().toString(36), game, ...(it ? { itemId: it.id } : {}), name: it?.name || name, qty, buy, sell, step: form.step, ...(bond && it?.fee ? { guide: it.fee * 10 } : {}), ...(bond && form.owned ? { owned: true } : {}), at: Date.now() }, ...(l || [])]);
    setForm(BLANK);
  };
  return (
    <section className={bare ? 'fl' : 'card rise fl'}>
      <div className="row wrap between" style={{ gap: 10 }}>
        {!bare && <div className="col" style={{ gap: 2 }}><h2 className="h">Je flips</h2><span className="small muted">{nl(done.length)} klaar, samen <span className={total >= 0 ? 'up' : 'down'}>{plus(total)}{short(total)}</span></span></div>}
        {game === 'osrs' && <button type="button" className="btn sm" onClick={() => setImp(true)}><Icon name="refresh" size={14} /> Importeer uit Flipping Utilities</button>}
      </div>
      <FUImport open={imp} onClose={() => setImp(false)} />
      <form onSubmit={add} className="fl-form" noValidate>
        <input className="input nm" list="ge-items" placeholder="Item" value={form.name} onChange={put('name')} aria-label="Item" />
        <datalist id="ge-items">{Object.values(byId || {}).slice(0, 4000).map((i) => <option key={i.id} value={i.name} />)}</datalist>
        <input className="input" type="number" min="1" placeholder="Aantal" value={form.qty} onChange={put('qty')} aria-label="Aantal" />
        <input className="input" type="number" min="1" placeholder="Koopprijs" value={form.buy} onChange={put('buy')} aria-label="Koopprijs" />
        <input className="input" type="number" min="1" placeholder="Verkoopprijs" value={form.sell} onChange={put('sell')} aria-label="Verkoopprijs" />
        <select className="input" value={form.step} onChange={put('step')} aria-label="Begin bij stap">{STEPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn primary" type="submit"><Icon name="plus" size={16} /> Voeg toe</button>
        {isBond({ name: form.name }) && <label className="fl-own"><input type="checkbox" checked={form.owned} onChange={put('owned')} /> <span>Gekocht met echt geld, dus al tradeable</span></label>}
        <p className="down" role="alert">{err}</p>
      </form>
      {open.length > 0 && <><p className="fl-sum"><span>{nl(open.length)} bezig</span><span>Verwacht: <b className={expect >= 0 ? 'up' : 'down'}>{plus(expect)}{short(expect)}</b></span><span>Gp vast in flips: <b>{short(tied)}</b></span></p>
        <ul className="fl-open">{open.map((j) => <Open key={j.id} j={j} it={byName[j.name?.toLowerCase()]} game={game} settings={settings} set={(x) => edit(j.id, (o) => ({ ...o, ...x }))} move={(d) => move(j, d)} del={() => del(j.id)} />)}</ul></>}
      {!mine.length && <Empty icon="book" title="Nog geen flips">Zet klaar wat je wilt kopen. Daarna klik je zelf door naar kopen, verkopen en klaar.</Empty>}
      {done.length > 0 && <div className="col" style={{ gap: 10 }}><h3 className="h fl-h">Klaar</h3><div className="scroll-x"><table className="dt">
        <thead><tr><th>Item</th><th className="r">Aantal</th><th className="r">Koop</th><th className="r">Verkoop</th><th className="r">Kosten</th><th className="r">Winst</th><th>Wanneer</th><th /></tr></thead>
        <tbody>{done.slice(0, max).map((j) => { const p = flipProfit(game, j, settings), cost = (flipTax(game, j, settings) + flipFee(j)) * (j.qty || 1); return (
          <tr key={j.id}>
            <td style={{ fontWeight: 600 }}>{j.name}{j.source && <span className="tag" style={{ marginLeft: 8, fontSize: 10 }}>FU</span>}</td>
            <td className="r">{nl(j.qty)}</td><td className="r">{nl(j.buy)}</td><td className="r">{nl(j.sell)}</td>
            <td className="r dim" title={isBond(j) ? 'Tradeable maken, geen GE-tax' : 'GE-tax'}>{short(cost)}</td>
            <td className={`r ${p >= 0 ? 'up' : 'down'}`} style={{ fontWeight: 600 }}>{plus(p)}{short(p)}</td>
            <td className="small muted">{ago(j.at)} geleden</td>
            <td><span className="row" style={{ gap: 4, flexWrap: 'nowrap' }}><button type="button" className="btn sm icon ghost" onClick={() => move(j, -1)} aria-label={`Zet ${j.name} terug naar verkopen`} title="Zet terug naar verkopen"><Icon name="refresh" size={14} /></button><button type="button" className="btn sm icon ghost" onClick={() => del(j.id)} aria-label={`Verwijder flip ${j.name}`}><Icon name="trash" size={14} /></button></span></td>
          </tr>); })}</tbody>
      </table></div>{done.length > 20 && <button type="button" className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setMax(max > 20 ? 20 : 200)}>{max > 20 ? 'Toon minder' : `Toon alle ${nl(Math.min(done.length, 200))}`}</button>}</div>}
    </section>
  );
}
