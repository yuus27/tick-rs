// Kleine wereldkaart binnen een pagina (clues, quests, bosses, skill guides): plekken, kompaslijnen, scan-cirkels, en klikken om aan te geven waar je staat.
import { curGame } from '../lib/games.js';
import { useEffect, useRef, useState } from 'react';
import L from '../lib/leafletGlobal.js';
import 'leaflet/dist/leaflet.css';
import { useAsync } from '../lib/api.js';
import { mapMeta, tileUrl, resolveMapId } from '../lib/map.js';
import { Skel } from './ui.jsx';

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const ll = (p) => [p.y + 0.5, p.x + 0.5];
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WikiTiles = L.TileLayer.extend({
  getTileUrl(c) { const o = this.options; return tileUrl(o.meta, 'map', { mapId: o.mapId, plane: o.plane, x: c.x, y: -c.y - 1, z: c.z }); },
});
const dot = (color, size, ring) => L.divIcon({ className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2], html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid ${ring || 'rgba(0,0,0,.55)'};box-shadow:0 0 0 1px rgba(255,255,255,.25)"></span>` });

// points: [{ x, y, label, color, size, strong }] · rays: [{ x, y, angle, spread, color }] · rings: [{ x, y, r, color }]
// me: [{ x, y, label }] (waar je stond) · onPick(x, y): klik op de kaart · fitKey: verandert → opnieuw inzoomen op de punten
export default function ClueMap({ points = [], rays = [], rings = [], me = [], onPick, mapId = -1, plane = 0, height = 360, fitKey, focus, onPoint, game = curGame(), links = [], bare = false, pad = 0.15 }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const layer = useRef(null);
  const tiles = useRef(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const pointRef = useRef(onPoint);
  pointRef.current = onPoint;
  const meta = useAsync(() => mapMeta(game), [game]);
  const [ready, setReady] = useState(0);
  const mid = meta.data ? resolveMapId(game, meta.data, mapId, points[0]?.x ?? 3222, points[0]?.y ?? 3218) : null;

  useEffect(() => {
    if (!el.current || mapRef.current || !meta.data) return undefined;
    const m = L.map(el.current, { crs: L.CRS.Simple, minZoom: meta.data.zoom.min, maxZoom: meta.data.zoom.max + 2, zoomSnap: 1, zoomControl: true, attributionControl: true });
    m.attributionControl.setPrefix(false);
    m.setView([3218, 3222], 0, { animate: false });
    m.on('click', (e) => pickRef.current?.(Math.floor(e.latlng.lng), Math.floor(e.latlng.lat)));
    layer.current = L.layerGroup().addTo(m);
    mapRef.current = m;
    setReady((n) => n + 1);
    return () => { m.remove(); mapRef.current = null; tiles.current = null; };
  }, [meta.data]);

  useEffect(() => {
    const m = mapRef.current;
    if (!m || mid == null) return;
    if (tiles.current) tiles.current.remove();
    tiles.current = new WikiTiles('', {
      meta: meta.data, mapId: mid, plane, tileSize: 256, noWrap: true, minZoom: meta.data.zoom.min, maxZoom: meta.data.zoom.max + 2,
      minNativeZoom: meta.data.zoom.min, maxNativeZoom: meta.data.zoom.max, errorTileUrl: BLANK, keepBuffer: 3,
      attribution: `Kaart © <a href="https://${game === 'osrs' ? 'oldschool.' : ''}runescape.wiki" target="_blank" rel="noopener noreferrer">RuneScape Wiki</a> / Weird Gloop · Jagex`,
    }).addTo(m);
  }, [mid, plane, meta.data, ready]);

  // Alles tekenen
  useEffect(() => {
    const m = mapRef.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const r of rings) L.circle(ll(r), { radius: r.r, color: r.color || '#7FCBFF', weight: 1.5, fillOpacity: 0.06, interactive: false }).addTo(g);
    for (const r of rays) {
      const len = 6000;
      const sp = r.spread ?? 4;
      const end = (a) => [r.y + 0.5 + Math.cos((a * Math.PI) / 180) * len, r.x + 0.5 + Math.sin((a * Math.PI) / 180) * len];
      L.polygon([ll(r), end(r.angle - sp), end(r.angle + sp)], { color: r.color || '#E9B85A', weight: 1, opacity: 0.7, fillOpacity: 0.12, interactive: false }).addTo(g);
      L.polyline([ll(r), end(r.angle)], { color: r.color || '#E9B85A', weight: 2, interactive: false }).addTo(g);
    }
    for (const [a, b] of links) {
      L.polyline([ll(a), ll(b)], { color: '#0d0616', weight: 8, opacity: 0.6, interactive: false }).addTo(g);
      L.polyline([ll(a), ll(b)], { color: getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#E9B85A', weight: 4, dashArray: '1 9', lineCap: 'round', interactive: false }).addTo(g);
    }
    for (const p of points) {
      const mk = L.marker(ll(p), { icon: p.lode ? L.divIcon({ className: 'tk-lodeic', html: '<i></i>', iconSize: [18, 18] }) : dot(p.color || '#9AA3B2', p.size || (p.strong ? 16 : 10), p.strong ? '#fff' : undefined), zIndexOffset: p.strong ? 500 : 0, keyboard: false });
      if (p.label) mk.bindTooltip(esc(p.label), { permanent: !!p.show, className: p.show ? 'tk-name' : '', direction: 'top', offset: [0, -6] });
      if (p.id != null) mk.on('click', () => pointRef.current?.(p.id));
      mk.addTo(g);
    }
    for (const p of me) L.marker(ll(p), { icon: dot('#F07A68', 14, '#fff'), zIndexOffset: 800, keyboard: false }).bindTooltip(esc(p.label || 'Hier stond je'), { direction: 'top', offset: [0, -6] }).addTo(g);
  }, [points, rays, rings, me, links, ready]);

  // Inzoomen op de plekken (alleen als fitKey verandert, zodat klikken de kaart niet laat verspringen)
  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    if (focus) { m.setView(ll(focus), focus.zoom ?? 2, { animate: false }); return; }
    const pts = [...points, ...me];
    if (!pts.length) return;
    if (pts.length === 1) m.setView(ll(pts[0]), 2, { animate: false });
    else m.fitBounds(L.latLngBounds(pts.map(ll)).pad(pad), { animate: false, maxZoom: 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, ready, focus?.x, focus?.y]);

  if (meta.error) return <div className="small dim">De kaart kon niet laden: {meta.error.message}</div>;
  return (
    <div className="tk-mini" style={bare ? { position: 'absolute', inset: 0 } : { position: 'relative', height, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--line)' }}>
      {!meta.data && <Skel h={height} />}
      <div ref={el} style={{ position: 'absolute', inset: 0, cursor: onPick ? 'crosshair' : undefined }} />
    </div>
  );
}
