// De kleine kaart die opengaat bij "Toon op kaart", op de pagina waar je bent. Hij ligt los op de pagina, dus je leest en scrolt gewoon door.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useTravel } from '../lib/useTravel.js';
import { wayTo } from '../lib/mapplaces.js';
import { mapHref } from '../lib/map.js';
import { placeOf, onMapPage } from '../lib/minimap.js';
import { Icon } from './ui.jsx';

const ClueMap = lazy(() => import('./ClueMap.jsx')); // pas laden als je een kaart opent

export default function MapPop({ path }) {
  const [p, setP] = useState(null);
  const back = useRef(null);
  useEffect(() => {
    const open = (x) => { back.current = document.activeElement; setP(x); };
    const on = (e) => open(e.detail);
    // Alle kaartlinks in de app en op wiki-pagina's. Met Ctrl of een andere knop open je nog steeds de grote kaart.
    const click = (e) => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || onMapPage()) return;
      const a = e.target.closest?.('a[href^="#/map?"]'), x = a && !a.hasAttribute('data-big') && placeOf(a.getAttribute('href'));
      if (x) { e.preventDefault(); e.stopPropagation(); open(x); }
    };
    window.addEventListener('tick:map', on);
    document.addEventListener('click', click, true);
    return () => { window.removeEventListener('tick:map', on); document.removeEventListener('click', click, true); };
  }, []);
  useEffect(() => { setP(null); }, [path]);
  if (!p) return null;
  return <Pop key={`${p.x},${p.y},${p.mapId},${p.label}`} p={p} close={() => { setP(null); back.current?.focus?.({ preventScroll: true }); }} />;
}

function Pop({ p, close }) {
  const { game } = useApp();
  const { teleports, ctx } = useTravel();
  const box = useRef(null), name = p.label || 'Hier';
  const way = useMemo(() => wayTo(p, teleports, ctx), [p, teleports, ctx]);
  const near = way && way.dist <= 260 && !way.island ? way : null;
  const points = useMemo(() => [...(near ? [{ x: near.t.x, y: near.t.y, lode: true, label: near.t.name, show: true }] : []), { x: p.x, y: p.y, color: 'var(--acc)', strong: true, label: name.length < 36 ? name : '', show: true }], [near, p, name]);
  const links = useMemo(() => (near ? [[{ x: near.t.x, y: near.t.y }, p]] : []), [near, p]);
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    const key = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const to = way && (way.t.kind === 'lodestone' ? `Neem de lodestone naar ${way.t.name.replace(/ lodestone$/i, '')}` : `Neem ${way.t.name}`);
  const walk = way && (way.island ? way.island.text : way.dist > 3 ? `Loop ongeveer ${way.dist} tegels naar het ${way.dir}` : '');
  return (
    <aside ref={box} className="mp" role="dialog" aria-label={`Kaart: ${name}`} tabIndex={-1}>
      <div className="mp-map"><Suspense fallback={null}><ClueMap bare pad={0.4} game={game} points={points} links={links} mapId={p.mapId} plane={p.plane} focus={near ? undefined : { x: p.x, y: p.y, zoom: Math.min(3, p.zoom || 2) }} fitKey={near ? near.t.id : 'plek'} /></Suspense></div>
      <div className="mp-foot">
        <h2>{name}</h2>
        {to && <p>{walk ? `${to}. ${walk}.` : `${to}.`}</p>}
        {p.plane > 0 && <p>{`Dit is op verdieping ${p.plane}.`}</p>}
        <a className="btn" href={mapHref(p)} data-big="">Open de grote kaart</a>
      </div>
      <button type="button" className="mp-x" onClick={close} aria-label="Kaart sluiten"><Icon name="x" size={18} /></button>
    </aside>
  );
}
