// Een lange pagina in stukken: alles blijft erin, maar je ziet één stuk tegelijk. tabs = [[id, naam, bijschrift?]]
export default function PageTabs({ tabs, cur, set, label }) {
  const list = tabs.filter(Boolean);
  return (
    <nav className="pg-tabs" aria-label={label}>{list.map(([k, n, s]) => <button key={k} type="button" data-tab={k} aria-pressed={k === cur} onClick={(e) => { const top = e.currentTarget.parentElement; set(k); requestAnimationFrame(() => { if (top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start' }); }); }}><b>{n}</b>{s && <span>{s}</span>}</button>)}</nav>
  );
}
