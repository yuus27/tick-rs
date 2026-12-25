// Briefje in de quest helper: kleine achievements die je hier meteen kunt meepakken, of die net zijn vrijgekomen.
import { useState } from 'react';
import { cleanText } from '../../lib/cape.js';
import { href } from '../../lib/router.js';

export default function AchSlip({ title, sub, list, toggle, onHide }) {
  const [won, setWon] = useState({});
  // Wat je net afvinkte blijft staan, zodat je het terug kunt zetten
  const [first] = useState(list), all = [...first.filter((a) => won[a.n]), ...list.filter((a) => !won[a.n])].slice(0, Math.max(first.length, list.length, 1));
  if (!all.length) return null;
  const check = (a) => { toggle(a.n); setWon((w) => ({ ...w, [a.n]: !w[a.n] })); };
  return (
    <aside className="qh-slip" aria-label={title}>
      <div className="kop"><div><b>{title}</b>{sub && <span>{sub}</span>}</div>{onHide && <button type="button" onClick={() => { document.activeElement?.blur?.(); onHide(); }}>Niet nu</button>}</div>
      <ul>{all.map((a) => <li key={a.n} className={won[a.n] ? 'ok' : ''}><div><a href={href('wiki', a.p || a.n)}>{a.n.replace(/&#39;/g, "'")}</a><span>{cleanText(a.d)}</span></div><button type="button" aria-pressed={!!won[a.n]} onClick={(e) => { if (e.detail) e.currentTarget.blur(); check(a); }}>{won[a.n] ? 'Toch niet' : 'Gedaan'}</button></li>)}</ul>
    </aside>
  );
}
