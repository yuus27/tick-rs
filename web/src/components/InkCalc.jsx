// Ghostly ink-calculator (RS3, Money-pagina): per inktsoort wat het kost, oplevert en per uur verdient,
// hoeveel je binnen de koop-limiet van necroplasm kunt maken, en een timer voor die 4-uurs-limiet.
import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { nl } from '../lib/format.js';
import { href } from '../lib/router.js';
import { usePriceBook } from '../lib/pricebook.js';
import { rs3Data } from '../lib/rs3cost.js';
import { inkCalc, INKS_PER_HOUR, activeLimits, limitState, pruneBuys } from '../lib/rs3ink.js';
import { Gp, Skel, Icon } from './ui.jsx';
import { AskButton } from './AskClaude.jsx';

const REL = { laag: ['Weinig handel', 'acc'], onbetrouwbaar: ['Onbetrouwbare prijs', 'no'] };
const left = (ms) => { const m = Math.max(0, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} u ${m % 60} min` : `${m} min`; };
const clock = (t) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });

export default function InkCalc() {
  const { levels, rsn, rs3log, update } = useApp();
  const book = usePriceBook('rs3');
  const rec = useAsync(() => rs3Data('recipes'), []);
  const key = acctKey('rs3', rsn);
  const log = rs3log?.[key] || {};
  const perHour = log.inkPerHour || INKS_PER_HOUR;
  const setLog = (patch) => update('rs3log', (all) => ({ ...(all || {}), [key]: { ...((all || {})[key] || {}), ...(typeof patch === 'function' ? patch(((all || {})[key] || {})) : patch) } }));

  const rows = useMemo(() => (book.data ? inkCalc(book.data, { levels: levels || {}, recipes: rec.data?.recipes || [], perHour }) : null), [book.data, rec.data, levels, perHour]);
  const best = rows?.filter((r) => r.can && r.profit != null && r.rel !== 'onbetrouwbaar').sort((a, b) => b.profitPerHour - a.profitPerHour)[0] || null;

  const ask = () => ({
    pagina: 'money', titel: 'Ghostly ink maken',
    vragen: ['Welke ghostly ink kan ik nu het best maken, voor winst of voor XP?', 'Hoe plan ik ink maken rond de koop-limiet van necroplasm?'],
    context: { Necromancy: levels?.Necromancy ?? '?', 'Inkt per uur': nl(perHour) },
    data: (rows || []).map((r) => `${r.n} (lvl ${r.level}${r.can ? '' : ', te hoog'}): kosten ${r.missing.length ? '?' : nl(Math.round(r.cost))}, verkoop ${r.sell != null ? nl(Math.round(r.sell)) : '?'}, winst/u ${r.profitPerHour != null ? nl(Math.round(r.profitPerHour)) : '?'}, ${nl(r.xpPerHour)} XP/u, ${r.limitInks != null ? `${nl(r.limitInks)} per 4 uur` : ''}${r.rel && r.rel !== 'ok' ? `, prijs: ${r.rel}` : ''}`),
    tools: ['rs3_ghostly_ink', 'get_ge_prices', 'rs3_xp_cost'],
  });

  return (
    <section className="card col" style={{ gap: 12 }}>
      <div className="row between wrap" style={{ gap: 8 }}>
        <div className="col" style={{ gap: 2 }}>
          <span className="eyebrow acc">Necromancy</span>
          <h2 className="h" style={{ fontSize: 17 }}>Ghostly ink-calculator</h2>
        </div>
        <span className="row" style={{ gap: 8 }}>
          <label className="row small" style={{ gap: 6 }}>Inkt per uur <input className="input" type="number" min="100" max="4000" step="100" value={perHour} onChange={(e) => setLog({ inkPerHour: Math.max(100, Math.min(4000, Number(e.target.value) || INKS_PER_HOUR)) })} style={{ width: 90, height: 32 }} aria-label="Inkt per uur" /></label>
          <AskButton ask={ask} title="Vraag Claude over ghostly ink" />
        </span>
      </div>
      {!rows ? <Skel h={120} /> : (
        <div className="tk-ink">
          {rows.map((r) => (
            <div key={r.n} className={`tk-ink-row ${r === best ? 'best' : ''}`} style={{ opacity: r.can ? 1 : 0.65 }}>
              <div className="col" style={{ gap: 2, minWidth: 0 }}>
                <a href={href('wiki', r.n)}><b>{r.n}</b></a>
                <span className="small dim">{r.level} Necromancy{r.can ? '' : ` (jij ${levels?.Necromancy ?? 1})`} · {r.xp} XP · 20× {r.plasm.toLowerCase()} + vial of water + ashes</span>
                <span className="row wrap" style={{ gap: 6 }}>
                  {r === best && <span className="tag ok">Beste winst voor jou</span>}
                  {REL[r.rel] && <span className={`tag ${REL[r.rel][1]}`} title={r.relWhy.join(', ')}>{REL[r.rel][0]}</span>}
                  {r.missing.length > 0 && <span className="tag">geen prijs: {r.missing.join(', ')}</span>}
                </span>
              </div>
              <div className="tk-ink-nums">
                <span><span className="small dim">Kosten</span>{r.missing.length ? '–' : <Gp value={Math.round(r.cost)} size={13} />}</span>
                <span><span className="small dim">Verkoop</span>{r.sell != null ? <Gp value={Math.round(r.sell)} size={13} /> : '–'}</span>
                <span><span className="small dim">Per uur</span>{r.profitPerHour != null ? <Gp value={Math.round(r.profitPerHour)} size={13} sign /> : '–'}</span>
                <span><span className="small dim">GP/XP</span>{r.gpPerXp != null ? <span className={r.gpPerXp <= 0 ? 'up' : 'down'}>{r.gpPerXp <= 0 ? '+' : '−'}{nl(Math.abs(Math.round(r.gpPerXp * 10) / 10))}</span> : '–'}</span>
                <span><span className="small dim">XP/u</span>{nl(r.xpPerHour)}</span>
                <span><span className="small dim">Per 4 uur</span>{r.limitInks != null ? `${nl(r.limitInks)} (${Math.round(r.limitMinutes)} min)` : '–'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      <span className="small dim">Grondstoffen tegen instant buy, inkt tegen de realistische verkoopprijs (laagste van de twee, min tax). Necroplasm heeft een koop-limiet van 50.000 per 4 uur: genoeg voor 2.500 inkt, ongeveer een uur werk. De wiki rekent met tot 2.600 inkt per uur (2 ticks per inkt, inclusief banken); pas het aan als jij sneller of langzamer bent. Bron: RuneScape Wiki (Making ghostly ink).</span>
      <BuyLimits book={book.data} log={log} setLog={setLog} />
    </section>
  );
}

// Koop-limiet-timer: wat je gekocht hebt, hoeveel er nog bij kan en wanneer het venster weer vrij is.
// De melding als de 4 uur voorbij zijn komt van LimitWatcher (ook als je op een andere pagina zit).
const QUICK = ['Lesser necroplasm', 'Greater necroplasm', 'Powerful necroplasm', 'Vial of water', 'Ashes'];
export function BuyLimits({ book, log, setLog }) {
  const [item, setItem] = useState(QUICK[0]);
  const [qty, setQty] = useState('');
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const buys = log.buys || [];
  const limitOf = (n) => book?.byName?.[n.toLowerCase()]?.limit ?? null;
  const limits = Object.fromEntries([...new Set([...QUICK, ...buys.map((b) => b.item)])].map((n) => [n, limitOf(n)]));
  const active = activeLimits(buys, limits, now);
  const cur = limitState(buys, item, limits[item] ?? limitOf(item), now);
  const add = () => {
    const q = Math.round(Number(String(qty).replace(/[.\s]/g, '')));
    if (!(q > 0)) return;
    const t = Date.now();
    setLog((c) => ({ buys: [...pruneBuys(c.buys, t), { item, qty: q, at: t }] }));
    setQty('');
  };
  const clear = (n) => setLog((c) => ({ buys: (c.buys || []).filter((b) => b.item !== n) }));
  return (
    <div className="col tk-limits" style={{ gap: 8 }}>
      <div className="row between wrap" style={{ gap: 8 }}>
        <b className="row" style={{ gap: 6 }}><Icon name="clock" size={15} /> Koop-limiet-timer</b>
        <span className="small dim">Je krijgt een melding zodra een limiet weer vrij is.</span>
      </div>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
        <select className="input sm" value={item} onChange={(e) => setItem(e.target.value)} aria-label="Item">
          {QUICK.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <input className="input" inputMode="numeric" placeholder="Aantal gekocht" value={qty} onChange={(e) => setQty(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} style={{ width: 140, height: 34 }} aria-label="Aantal gekocht" />
        <button type="button" className="btn sm primary" onClick={add}>Gekocht</button>
        {cur.active && <span className="small">{cur.left != null ? `${nl(cur.used)} gekocht, nog ${nl(cur.left)} van ${nl(limits[item] ?? limitOf(item))}` : `${nl(cur.used)} gekocht`} · vrij om {clock(cur.resetAt)}</span>}
        {!cur.active && limits[item] != null && <span className="small dim">Limiet {nl(limits[item])} per 4 uur</span>}
      </div>
      {active.length > 0 && (
        <div className="col" style={{ gap: 4 }}>
          {active.map((a) => (
            <div key={a.item} className="row between wrap small" style={{ gap: 8 }}>
              <span><b>{a.item}</b> · {nl(a.used)} gekocht{a.left != null ? `, nog ${nl(a.left)}` : ''}</span>
              <span className="row" style={{ gap: 8 }}><span>vrij over {left(a.resetAt - now)} ({clock(a.resetAt)})</span><button type="button" className="btn sm ghost" onClick={() => clear(a.item)} title={`Timer voor ${a.item} wissen`}>Wissen</button></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
