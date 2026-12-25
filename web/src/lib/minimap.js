// "Toon op kaart" opent een kleine kaart op de pagina waar je bent (components/MapPop.jsx). Op de kaartpagina zelf springt de grote kaart erheen.
import { mapHref } from './map.js';
import { navigate } from './router.js';

export const onMapPage = () => /^#\/map(\?|$)/.test(window.location.hash);
export function showMap(p) {
  if (onMapPage()) navigate(mapHref(p)); else window.dispatchEvent(new CustomEvent('tick:map', { detail: p }));
}
// Een kaartlink (#/map?x=..&y=..) terug naar een plek; null voor links naar de kaart in het algemeen
export function placeOf(hash) {
  const m = /^#\/map\?(.+)$/.exec(hash || '');
  if (!m) return null;
  const q = new URLSearchParams(m[1]), n = (k, d) => (q.get(k) == null || q.get(k) === '' ? d : Number(q.get(k))), x = n('x', NaN), y = n('y', NaN);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y, plane: n('p', 0), mapId: n('m', -1), zoom: n('z', 2), label: q.get('t') || '' } : null;
}
