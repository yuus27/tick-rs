// Wealth (RS3, nieuw ontwerp): één bedrag, waar het heen gaat, en waar het in zit.
import { useScene } from '../../lib/scene.js';
import { placeScene } from '../../lib/world.js';
import { gpMarks, weekLine } from '../../lib/purse.js';
import { sellValue } from '../../lib/pricebook.js';
import { wikiFile, coinsFile } from '../../lib/theme.js';
import { short, ago } from '../../lib/format.js';
import { CountUp } from '../ui.jsx';
import { hideImg } from './TopNav.jsx';
import { ItemImg } from './Mannequin.jsx';

export default function Vault({ w, now, g7, goals, book, settings, children }) {
  useScene(placeScene('rs3', 'geld'));
  const marks = gpMarks(now.total, goals), end = marks[marks.length - 1]?.v;
  const items = (w.holdings || []).map((h) => ({ ...h, p: sellValue(book?.byId?.[h.id], 'rs3', settings) })).sort((a, b) => (b.p || 0) * b.qty - (a.p || 0) * a.qty);
  const idle = now.total > 0 ? now.cashNow / now.total : 0;
  const open = () => { const d = document.getElementById('va-more'); if (!d) return; d.open = true; d.scrollIntoView({ block: 'start' }); d.querySelector('input')?.focus({ preventScroll: true }); };
  return (
    <div className="page va">
      <header className="va-hd"><h1><CountUp value={now.total} format={short} /></h1><p>{weekLine(g7, short)}</p></header>
      {end && <div className="va-way" role="img" aria-label={marks.map((m) => `Nog ${short(m.v - now.total)} tot ${short(m.v)}`).join('. ')}><div><i style={{ width: `${Math.max(0.5, (Math.max(0, now.total) / end) * 100)}%` }} /></div>{marks.map((m) => <span key={m.v} style={{ left: `${(m.v / end) * 100}%` }}><b>{short(m.v)}</b>{m === marks[0] ? ` nog ${short(m.v - now.total)}` : ''}</span>)}</div>}
      <div className="row wrap between" style={{ gap: 12 }}><h2 className="h">Waar het in zit</h2><button type="button" className="btn" onClick={open}>Cash of items bijwerken</button></div>
      <ul className="va-shelf"><li><img src={wikiFile('rs3', coinsFile(now.cashNow))} alt="" referrerPolicy="no-referrer" onError={hideImg} /><b>{short(now.cashNow)}</b>cash, {ago(w.cashAt)} geleden ingevuld</li>
        {items.slice(0, 7).map((h) => <li key={h.id}><ItemImg name={h.name} /><b>{h.p == null ? '?' : short(h.p * h.qty)}</b>{h.qty > 1 ? `${h.qty.toLocaleString('nl-NL')}× ` : ''}{h.name}{h.p == null && <span>nu geen betrouwbare prijs</span>}</li>)}</ul>
      {items.length > 7 && <p className="wst-small">En nog {items.length - 7} andere items.</p>}
      {now.cashNow > 1e6 && <p className="va-idle"><strong>{Math.round(idle * 100)}% van je geld staat als cash.</strong> {idle >= 0.5 ? 'Een deel ervan kun je laten werken met flips.' : ''}</p>}
      <div className="row wrap" style={{ gap: 10 }}><a className="btn primary" href="#/ge">Bekijk flips</a><a className="btn" href="#/money">Money making</a></div>
      <details className="nx-more" id="va-more"><summary>Bijwerken, grafiek en flips</summary><div className="col" style={{ gap: 18, paddingTop: 14 }}>{children}</div></details>
    </div>
  );
}
