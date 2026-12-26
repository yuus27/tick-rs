// "Zo kom je er": een stuk van de echte kaart binnen een pagina, met de beste teleport en hoe ver het lopen is.
import { useMemo } from 'react';
import { useApp } from '../lib/store.jsx';
import { useTravel } from '../lib/useTravel.js';
import { wayTo } from '../lib/mapplaces.js';
import { mapHref } from '../lib/map.js';
import { lodePlan } from '../../../server/shared/lodestones.js';
import { direction } from '../lib/mapplaces.js';
import { href } from '../lib/router.js';
import ClueMap from './ClueMap.jsx';

// route: vaste route van een boss (server/shared/bossroutes.js), met snellere manieren en de plek binnen
// p: { x, y, plane, mapId }, name: naam op de kaart, way: eigen uitleg als er geen teleport in de buurt is
export default function PlaceMap({ p, name, way: text, title = 'Zo kom je er', route = null }) {
  const { game } = useApp();
  const { teleports, ctx } = useTravel();
  const own = route && route.from != null, from = route?.from || null;
  const way = useMemo(() => (own ? null : wayTo(p, teleports, ctx)), [own, p?.x, p?.y, p?.mapId, teleports, ctx]); // eslint-disable-line react-hooks/exhaustive-deps
  const near = way && way.dist <= 260 ? way : null;
  const start = from ? { x: from.x, y: from.y, label: from.name } : near ? { x: near.t.x, y: near.t.y, label: near.t.name } : null, far = start && Math.hypot(start.x - p.x, start.y - p.y) > 420;
  const a = far ? null : start, label = p.label || name;
  const points = useMemo(() => [...(a ? [{ x: a.x, y: a.y, lode: true, label: a.label, show: true }] : []), { x: p.x, y: p.y, color: 'var(--acc)', strong: true, label, show: true }], [a?.x, a?.y, a?.label, p.x, p.y, label]); // eslint-disable-line react-hooks/exhaustive-deps
  const links = useMemo(() => (a ? [[{ x: a.x, y: a.y }, p]] : []), [a?.x, a?.y, p.x, p.y]); // eslint-disable-line react-hooks/exhaustive-deps
  const steps = route && own ? [from && `Neem de lodestone naar ${from.name.replace(/ lodestone$/i, '')}`, ...route.steps].filter(Boolean) : [
    way && (way.t.kind === 'lodestone' ? `Neem de lodestone naar ${way.t.name.replace(/ lodestone$/i, '')}` : `Neem ${way.t.name}`),
    way?.island && !text && !route && way.island.text,
    way && !way.island && way.dist > 3 && `Loop ongeveer ${way.dist} tegels naar het ${way.dir}`,
    ...(route ? route.steps : [text]),
    p.plane > 0 && [-1, 0, 28].includes(p.mapId ?? -1) && `Ga naar verdieping ${p.plane}`,
  ].filter(Boolean);
  return (
    <section className="pm" aria-label={`${title}: ${name}`}>
      <ClueMap bare game={game} points={points} links={links} mapId={p.mapId ?? -1} plane={p.mapId > 0 ? p.plane || 0 : 0} fitKey={`${p.x},${p.y},${a?.label || ''}`} />
      <div className="pm-side">
        <h2 className="h">{title}</h2>
        {own && <NoLode from={from} />}
        <ol>{steps.map((s, i) => <li key={s}><i>{i + 1}</i><span>{s}</span></li>)}</ol>
        <Faster route={route} />
        <div className="row wrap" style={{ gap: 10 }}><a className="btn primary" href={mapHref({ ...p, mapId: p.mapId ?? -1, zoom: 2, label })} data-big="">Open de grote kaart</a>{route?.inside && <a className="btn" href={mapHref({ ...route.inside, zoom: 2, label: name })}>Kaart van binnen</a>}</div>
      </div>
    </section>
  );
}

// Begint de route bij een lodestone die je nog niet hebt, dan zegt tick. hoe je eerst daar komt
function NoLode({ from }) {
  const { teleports, ctx } = useTravel();
  const l = from && ctx.lodestones ? teleports.find((t) => t.name === from.name) : null;
  if (!l || ctx.lodestones.has(l.id)) return null;
  const r = lodePlan(teleports.filter((t) => t.kind === 'lodestone'), [...ctx.lodestones], ctx.questOf).find((x) => x.l.id === l.id);
  return <p className="pm-info" role="note"><b>De {r.name} lodestone heb je nog niet.</b> {r.ok === false ? `Daar heb je ${r.quest} voor nodig.` : r.how ? `${r.how}.` : r.near ? `Loop ${r.near.dist} tegels naar het ${direction(r.near.l, r.l)} vanaf ${r.near.name}.` : ''} <a href={href('lodestones')}>Je lodestones</a></p>;
}

// Snellere manieren en wat je vooraf moet weten
function Faster({ route }) {
  if (!route) return null;
  return (
    <>
      {route.fast.length > 0 && <div className="pm-fast"><h3>Sneller</h3><dl>{route.fast.map(([n, t]) => <div key={n}><dt>{n}</dt><dd>{t}</dd></div>)}</dl></div>}
      {route.info && <p className="pm-info">{route.info}</p>}
    </>
  );
}

// Zelfde uitleg zonder kaart, voor bosses waarvan de wiki geen plek op de kaart heeft
export function PlaceSteps({ route, where, title = 'Zo kom je er' }) {
  const steps = [route.from && `Neem de lodestone naar ${route.from.name.replace(/ lodestone$/i, '')}`, ...route.steps].filter(Boolean);
  return (
    <section className="pm bare" aria-label={title}>
      <div className="pm-side">
        <h2 className="h">{title}</h2>
        {route.from && <NoLode from={route.from} />}
        {steps.length ? <ol>{steps.map((s, i) => <li key={s}><i>{i + 1}</i><span>{s}</span></li>)}</ol> : <p style={{ margin: 0 }}>{`Hier vind je hem: ${where}.`}</p>}
        <Faster route={route} />
      </div>
    </section>
  );
}
