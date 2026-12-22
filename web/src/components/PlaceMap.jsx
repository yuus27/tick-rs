// "Zo kom je er": een stuk van de echte kaart binnen een pagina, met de beste teleport en hoe ver het lopen is.
import { useMemo } from 'react';
import { useApp } from '../lib/store.jsx';
import { useTravel } from '../lib/useTravel.js';
import { wayTo } from '../lib/mapplaces.js';
import { mapHref } from '../lib/map.js';
import ClueMap from './ClueMap.jsx';

// p: { x, y, plane, mapId }, name: naam op de kaart, way: eigen uitleg als er geen teleport in de buurt is
export default function PlaceMap({ p, name, way: text, title = 'Zo kom je er' }) {
  const { game } = useApp();
  const { teleports, ctx } = useTravel();
  const way = useMemo(() => wayTo(p, teleports, ctx), [p?.x, p?.y, p?.mapId, teleports, ctx]); // eslint-disable-line react-hooks/exhaustive-deps
  const near = way && way.dist <= 260 ? way : null;
  const points = useMemo(() => [...(near ? [{ x: near.t.x, y: near.t.y, lode: true, label: near.t.name, show: true }] : []), { x: p.x, y: p.y, color: 'var(--acc)', strong: true, label: name, show: true }], [near, p.x, p.y, name]);
  const links = useMemo(() => (near ? [[near.t, p]] : []), [near, p.x, p.y]); // eslint-disable-line react-hooks/exhaustive-deps
  const steps = [
    way && (way.t.kind === 'lodestone' ? `Neem de lodestone naar ${way.t.name.replace(/ lodestone$/i, '')}` : `Neem ${way.t.name}`),
    way?.island && !text && way.island.text,
    way && !way.island && way.dist > 3 && `Loop ongeveer ${way.dist} tegels naar het ${way.dir}`,
    text,
    p.plane > 0 && [-1, 0, 28].includes(p.mapId ?? -1) && `Ga naar verdieping ${p.plane}`,
  ].filter(Boolean);
  return (
    <section className="pm" aria-label={`${title}: ${name}`}>
      <ClueMap bare game={game} points={points} links={links} mapId={p.mapId ?? -1} plane={p.mapId > 0 ? p.plane || 0 : 0} fitKey={`${p.x},${p.y},${near?.t.id || ''}`} />
      <div className="pm-side">
        <h2 className="h">{title}</h2>
        <ol>{steps.map((s, i) => <li key={s}><i>{i + 1}</i><span>{s}</span></li>)}</ol>
        <div><a className="btn primary" href={mapHref({ ...p, mapId: p.mapId ?? -1, zoom: 2, label: name })}>Open op de kaart</a></div>
      </div>
    </section>
  );
}
