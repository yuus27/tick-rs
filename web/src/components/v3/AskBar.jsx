// Eén vak om tick. iets te vragen. Op je Overview opent hij het gesprek, met je vraag er al in.
import { useState } from 'react';
import { navigate } from '../../lib/router.js';

export default function AskBar() {
  const [q, setQ] = useState(''), go = (x) => navigate(`#/ask?q=${encodeURIComponent(x)}`);
  return (
    <form className="ask-bar" onSubmit={(e) => { e.preventDefault(); if (q.trim()) go(q.trim()); else navigate('#/ask'); }}>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Vraag tick. iets, bijvoorbeeld: kan ik Nex aan?" aria-label="Vraag iets aan tick." />
      <button type="submit" className="btn primary">Vraag</button>
      <div>{['Wat valt je op?', 'Ik heb 30 minuten', 'Waar geef ik 10M aan uit?'].map((x) => <button key={x} type="button" className="btn" onClick={() => go(x)}>{x}</button>)}</div>
    </form>
  );
}
