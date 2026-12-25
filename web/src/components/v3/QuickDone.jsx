// Je quests in één keer afvinken: kies een quest die je hebt gedaan, en alles wat je daarvoor nodig had gaat mee.
import { useMemo, useState } from 'react';
import { doneWith } from '../../lib/hall.js';

export default function QuickDone({ quests, questMap, onDone }) {
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase(), st = (n) => questMap[n] === 'done';
  const rows = useMemo(() => quests.filter((x) => !x.se && !st(x.n)).map((x) => ({ x, l: doneWith(x.n, quests).filter((n) => !st(n)) })).sort((a, b) => b.l.length - a.l.length || a.x.n.localeCompare(b.x.n)), [quests, questMap]); // eslint-disable-line react-hooks/exhaustive-deps
  const hit = (t ? rows.filter(({ x }) => x.n.toLowerCase().includes(t)) : rows).slice(0, 6), n = Object.values(questMap).filter((s) => s === 'done').length;
  return (
    <div className="qd">
      <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek een quest die je hebt gedaan" aria-label="Zoek een quest die je hebt gedaan" />
      <ul>{hit.map(({ x, l }) => <li key={x.n}><div><b>{x.n}</b><span>{l.length > 1 ? `Vinkt ook ${l.length - 1} ${l.length === 2 ? 'eerdere quest' : 'eerdere quests'} af` : 'Alleen deze'}</span></div><button type="button" className="btn" onClick={() => { onDone(l); setQ(''); }}>Gedaan</button></li>)}{!hit.length && <li><span>Geen open quest met die naam</span></li>}</ul>
      <p role="status">{n ? `${n} ${n === 1 ? 'quest staat' : 'quests staan'} op gedaan.` : 'Begin met de zwaarste quest die je hebt gedaan, dan ben je het snelst klaar.'}</p>
    </div>
  );
}
