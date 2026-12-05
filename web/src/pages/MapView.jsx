import { useEffect, useMemo, useRef, useState } from 'react';
import L from '../lib/leafletGlobal.js';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import MiniMap from 'leaflet-minimap';
import 'leaflet-minimap/dist/Control.MiniMap.min.css';
import { useApp } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { mapMeta, questStarts, teleportsOf, mapPoints, locatePage, resolveMapId, onSameMap, mapName, SURFACE, WORLD, tileUrl, mapHref } from '../lib/map.js';
import { questStatus, searchWiki } from '../lib/wiki.js';
import { howToGet, missingText, fmtSecs, checkReq } from '../lib/howto.js';
import { Icon, PageHead, ErrorBox, Skel, Toggle } from '../components/ui.jsx';
import { navigate } from '../lib/router.js';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const ll = (p) => [p.y + 0.5, p.x + 0.5];

// Een tegel-laag die de URL-opbouw van maps.runescape.wiki volgt.
// Leaflet (CRS.Simple) telt y omlaag; de wiki telt y omhoog: bestand-y = -y - 1.
const WikiTiles = L.TileLayer.extend({
  getTileUrl(c) {
    const o = this.options;
    return tileUrl(o.meta, o.layer, { mapId: o.mapId, plane: o.plane, x: c.x, y: -c.y - 1, z: c.z });
  },
});

const STATUS = {
  done: { label: 'Voltooid', color: '#4ADE9A' },
  started: { label: 'Bezig', color: '#6CB4FF' },
  none: { label: 'Nog niet gestart', color: null }, // accentkleur van het spel
};

// Lagen die je aan en uit zet. "pts": punten van de wiki-kaart (alleen OSRS; RS3 heeft ze als icoon-tegels).
const LAYERS = [
  { k: 'quest', label: 'Quest-startpunten', color: '#4ADE9A' },
  { k: 'tele', label: 'Teleports', rs3: 'Lodestones', color: '#B9A2FF' },
  { k: 'bank', label: 'Banken', color: '#E9B85A', pts: true },
  { k: 'altar', label: 'Altaren', color: '#7FCBFF', pts: true },
  { k: 'transport', label: 'Transport', color: '#5FD3A4', pts: true },
  { k: 'skill', label: 'Skilling-plekken', color: '#C9CED6', pts: true },
  { k: 'dungeon', label: 'Dungeons en minigames', color: '#F07A68', pts: true },
  { k: 'pins', label: 'Mijn pins', color: '#F07A68' },
];
const DEFAULT_ON = { quest: true, tele: false, bank: true, altar: false, transport: false, skill: false, dungeon: false, pins: true, done: false, icons: true, mini: true };
const loadPrefs = () => { try { return { ...DEFAULT_ON, ...JSON.parse(localStorage.getItem('tick.maplayers') || '{}') }; } catch { return { ...DEFAULT_ON }; } };
const PIN_COLORS = ['#F07A68', '#5FD3A4', '#7FCBFF', '#E9B85A', '#B9A2FF'];

export default function MapView({ query }) {
  const { game, cfg, questMap, levels, pins: allPins, update, toast } = useApp();
  const meta = useAsync(() => mapMeta(game), [game]);
  const starts = useAsync(() => questStarts(game), [game]);
  const teles = useAsync(() => teleportsOf(game), [game]);
  const pts = useAsync(() => (game === 'osrs' ? mapPoints(game) : Promise.resolve(null)), [game]);
  const pins = allPins?.[game] || [];

  const qx = Number(query.x), qy = Number(query.y);
  const target = Number.isFinite(qx) && Number.isFinite(qy) ? { x: qx, y: qy, plane: Number(query.p) || 0, mapId: query.m != null ? Number(query.m) : -1, zoom: query.z != null ? Number(query.z) : null, label: query.t || '' } : null;

  const [mapId, setMapId] = useState(null);
  const [plane, setPlane] = useState(0);
  const [on, setOn] = useState(loadPrefs);
  const [pos, setPos] = useState(null);
  const [mapQ, setMapQ] = useState('');
  const [pickOpen, setPickOpen] = useState(false);
  const [howTo, setHowTo] = useState(null); // { x, y, plane, mapId, label }
  const [sel, setSel] = useState(0);
  const [menu, setMenu] = useState(null); // rechtsklik-menu { px, py, x, y }
  const [full, setFull] = useState(false);
  const [sq, setSq] = useState('');
  const [wikiHits, setWikiHits] = useState([]);
  const [route, setRoute] = useState(null); // [{ n, label, x, y, plane, mapId, missing }]
  const [panelOpen, setPanelOpen] = useState(() => !window.matchMedia?.('(max-width: 760px)').matches);

  const wrapRef = useRef(null);
  const el = useRef(null);
  const mapRef = useRef(null);
  const tilesRef = useRef([]);
  const miniRef = useRef(null);
  const layers = useRef({});
  const handlers = useRef({});

  const basemaps = meta.data?.basemaps || [];
  const current = basemaps.find((b) => b.mapId === mapId);
  const setPref = (k, v) => setOn((o) => { const n = { ...o, [k]: v }; try { localStorage.setItem('tick.maplayers', JSON.stringify(n)); } catch { /* geen opslag */ } return n; });

  // Eisen-check voor teleports: levels uit de hiscores, quests uit WikiSync (onbekend als die er niet zijn)
  const hasQuests = questMap && Object.keys(questMap).length > 0;
  const reqCtx = useMemo(() => ({ levels: levels || {}, questOf: (q) => (hasQuests ? questStatus(questMap, q) || 'none' : null) }), [levels, questMap, hasQuests]);
  const teleList = teles.data?.teleports || [];

  // Startkaart: het doel uit de link, anders de oppervlakte
  useEffect(() => {
    if (!meta.data) return;
    if (target) {
      setMapId(resolveMapId(game, meta.data, target.mapId, target.x, target.y));
      setPlane(target.plane);
      setHowTo({ ...target });
      setSel(0);
    } else {
      setHowTo(null);
      if (mapId == null || !basemaps.some((b) => b.mapId === mapId)) {
        setMapId(basemaps.some((b) => b.mapId === WORLD) ? WORLD : SURFACE[game]);
        setPlane(0);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.data, game, query.x, query.y, query.p, query.m, query.route]);

  // Leaflet één keer opzetten
  useEffect(() => {
    if (!el.current || mapRef.current || !meta.data) return;
    const m = L.map(el.current, {
      crs: L.CRS.Simple,
      minZoom: meta.data.zoom.min,
      maxZoom: meta.data.zoom.max + 2,
      zoomSnap: 1,
      zoomControl: false,
      attributionControl: true,
    });
    m.attributionControl.setPrefix(false);
    m.setView([3218, 3222], 0, { animate: false });
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    m.on('mousemove', (e) => setPos({ x: Math.floor(e.latlng.lng), y: Math.floor(e.latlng.lat) }));
    m.on('mouseout', () => setPos(null));
    m.on('contextmenu', (e) => {
      const r = el.current.getBoundingClientRect();
      setMenu({ px: e.originalEvent.clientX - r.left, py: e.originalEvent.clientY - r.top, x: Math.floor(e.latlng.lng), y: Math.floor(e.latlng.lat) });
    });
    m.on('click movestart', () => setMenu(null));
    layers.current = {
      quest: L.layerGroup().addTo(m),
      pts: L.markerClusterGroup({
        showCoverageOnHover: false, maxClusterRadius: 42, disableClusteringAtZoom: 1, spiderfyOnMaxZoom: false, chunkedLoading: true,
        iconCreateFunction: (c) => L.divIcon({ className: 'tk-clu', html: `<span>${c.getChildCount()}</span>`, iconSize: [34, 34] }),
      }).addTo(m),
      tele: L.layerGroup().addTo(m),
      pins: L.layerGroup().addTo(m),
      route: L.layerGroup().addTo(m),
      how: L.layerGroup().addTo(m),
      target: L.layerGroup().addTo(m),
    };
    // Knoppen en links in pop-ups
    m.getContainer().addEventListener('click', (e) => {
      const a = e.target.closest?.('a[data-nav]');
      if (a) { e.preventDefault(); navigate(a.getAttribute('data-nav')); return; }
      const b = e.target.closest?.('[data-act]');
      if (b) { e.preventDefault(); handlers.current[b.getAttribute('data-act')]?.(JSON.parse(b.getAttribute('data-arg') || 'null')); m.closePopup(); }
    });
    mapRef.current = m;
    return () => { m.remove(); mapRef.current = null; miniRef.current = null; };
  }, [meta.data]);

  // Tegels (en de minikaart) wisselen bij kaart, verdieping of icoon-laag
  useEffect(() => {
    const m = mapRef.current;
    if (!m || mapId == null || !meta.data) return;
    tilesRef.current.forEach((t) => t.remove());
    const common = {
      meta: meta.data, mapId, plane,
      tileSize: 256, noWrap: true,
      minZoom: meta.data.zoom.min, maxZoom: meta.data.zoom.max + 2,
      minNativeZoom: meta.data.zoom.min, maxNativeZoom: meta.data.zoom.max,
      errorTileUrl: BLANK, keepBuffer: 4, updateWhenZooming: false,
    };
    const tl = [new WikiTiles('', { ...common, layer: 'map', attribution: 'Kaart © <a href="https://runescape.wiki" target="_blank" rel="noopener noreferrer">RuneScape Wiki</a> / Weird Gloop · Jagex' })];
    if (meta.data.iconTiles && on.icons) tl.push(new WikiTiles('', { ...common, layer: 'icons' }));
    tl.forEach((t) => t.addTo(m));
    tilesRef.current = tl;
    if (miniRef.current) { miniRef.current.remove(); miniRef.current = null; }
    if (on.mini && window.matchMedia?.('(min-width: 761px)').matches) {
      try {
        miniRef.current = new MiniMap(new WikiTiles('', { ...common, layer: 'map' }), {
          position: 'bottomright', width: 170, height: 120, zoomLevelFixed: meta.data.zoom.min, toggleDisplay: false,
          aimingRectOptions: { color: getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#E9B85A', weight: 2, fill: false, interactive: false },
          shadowRectOptions: { color: '#000', weight: 1, opacity: 0, fillOpacity: 0 },
        }).addTo(m);
      } catch { miniRef.current = null; }
    }
    const bm = basemaps.find((b) => b.mapId === mapId);
    if (bm?.bounds) {
      const b = L.latLngBounds([bm.bounds[0][1], bm.bounds[0][0]], [bm.bounds[1][1], bm.bounds[1][0]]);
      m.setMaxBounds(b.pad(0.25));
      const tgtHere = target && onSameMap(game, meta.data, target, mapId);
      if (tgtHere) m.setView(ll(target), target.zoom ?? 2, { animate: false });
      else if (bm.mapId === WORLD || bm.mapId === SURFACE[game]) m.setView([3218, 3222], 0, { animate: false });
      else if (bm.center) m.setView([bm.center[1], bm.center[0]], 1, { animate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapId, plane, meta.data, on.icons, on.mini]);

  const sameMap = (p) => meta.data && mapId != null && onSameMap(game, meta.data, { mapId: -1, ...p }, mapId);

  // Naar een plek vliegen (eventueel van kaart of verdieping wisselen)
  const goTo = (p, { how = true } = {}) => {
    if (!meta.data) return;
    const id = resolveMapId(game, meta.data, p.mapId ?? -1, p.x, p.y);
    if (id !== mapId) setMapId(id);
    if ((p.plane || 0) !== plane) setPlane(p.plane || 0);
    setTimeout(() => mapRef.current?.flyTo(ll(p), Math.max(2, mapRef.current.getZoom()), { duration: 0.8 }), id !== mapId ? 250 : 0);
    if (how) { setHowTo({ ...p }); setSel(0); }
  };

  // Pins
  const savePins = (fn) => update('pins', (all) => ({ ...(all || {}), [game]: fn((all || {})[game] || []) }));
  const addPin = (p) => {
    const name = window.prompt('Naam van de pin', p.label || 'Mijn pin');
    if (name == null) return;
    const note = window.prompt('Notitie (mag leeg)', '') ?? '';
    savePins((list) => [...list, { id: Date.now().toString(36), name: name.trim() || 'Mijn pin', note: note.trim(), x: p.x, y: p.y, plane: p.plane ?? plane, mapId: p.mapId ?? -1, color: PIN_COLORS[list.length % PIN_COLORS.length] }]);
    setPref('pins', true);
    toast('Pin geplaatst', 'ok');
  };
  const removePin = (id) => savePins((list) => list.filter((x) => x.id !== id));
  handlers.current = {
    how: (p) => { setHowTo(p); setSel(0); },
    pin: (p) => addPin(p),
    unpin: (id) => removePin(id),
  };

  // Doel-pin uit de link of uit "Hoe kom ik hier?"
  useEffect(() => {
    const lg = layers.current.target;
    if (!lg) return;
    lg.clearLayers();
    const t = howTo || target;
    if (!t || !meta.data || !sameMap(t)) return;
    const icon = L.divIcon({ className: 'tk-pin', html: '<i></i><b></b>', iconSize: [28, 38], iconAnchor: [14, 36] });
    const mk = L.marker(ll(t), { icon, keyboard: false }).addTo(lg);
    mk.bindTooltip(esc(t.label || `${t.x}, ${t.y}`), { direction: 'top', offset: [0, -34], className: 'tk-tip' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapId, plane, meta.data, howTo, query.x, query.y, query.t]);

  // Quest-startpunten met je eigen voortgang
  const questPts = useMemo(() => {
    if (!meta.data || !starts.data) return [];
    return starts.data.quests.map((q) => ({ ...q, st: questStatus(questMap, q.title) || 'none' }));
  }, [starts.data, meta.data, questMap, game]);
  const here = useMemo(() => questPts.filter((q) => sameMap(q)), [questPts, mapId, meta.data, game]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const lg = layers.current.quest;
    if (!lg) return;
    lg.clearLayers();
    if (!on.quest) return;
    for (const q of here) {
      if (!on.done && q.st === 'done') continue;
      const s = STATUS[q.st] || STATUS.none;
      const other = q.plane !== plane;
      const mk = L.circleMarker(ll(q), { radius: 6, weight: 2, color: '#0B0D11', fillColor: s.color || cfg.accent, fillOpacity: other ? 0.35 : 0.95, opacity: other ? 0.5 : 1 }).addTo(lg);
      mk.bindTooltip(esc(q.title), { direction: 'top', offset: [0, -6], className: 'tk-tip' });
      const arg = esc(JSON.stringify({ x: q.x, y: q.y, plane: q.plane, mapId: q.mapId, label: q.title }));
      mk.bindPopup(`<div class="tk-pop"><b>${esc(q.title)}</b><em style="color:${s.color || cfg.accent}">${s.label}${q.plane ? ` · verdieping ${q.plane}` : ''}</em>${q.start ? `<span>${esc(q.start)}</span>` : ''}<a href="#" data-nav="${esc('#/quests/' + encodeURIComponent(q.title))}">Quest-gids openen →</a><button class="tk-popbtn" data-act="how" data-arg="${arg}">Hoe kom ik hier?</button></div>`, { closeButton: false, maxWidth: 280 });
    }
  }, [here, plane, on.quest, on.done, cfg.accent]);

  // Kaartpunten van de wiki (OSRS): gebundeld bij uitzoomen
  const catOf = (k) => (k === 'transport_rl' ? 'transport' : pts.data?.layers?.[k]);
  const visiblePts = useMemo(() => {
    if (!pts.data) return [];
    return pts.data.points.filter(([k, x, y, p, mid]) => on[catOf(k)] && p === plane && sameMap({ x, y, mapId: mid === 0 ? -1 : mid }));
  }, [pts.data, on, plane, mapId, meta.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const ptCounts = useMemo(() => {
    const c = {};
    for (const [k, x, y, p, mid] of pts.data?.points || []) if (p === plane && sameMap({ x, y, mapId: mid === 0 ? -1 : mid })) c[catOf(k)] = (c[catOf(k)] || 0) + 1;
    return c;
  }, [pts.data, plane, mapId, meta.data]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const cg = layers.current.pts;
    if (!cg) return;
    cg.clearLayers();
    const icons = pts.data?.icons || {};
    const mks = visiblePts.map(([k, x, y, p, mid, label]) => {
      const ic = icons[k];
      const name = label || ic?.name || 'Punt';
      const cat = LAYERS.find((l) => l.k === catOf(k));
      const icon = ic?.url
        ? L.icon({ iconUrl: ic.url, iconSize: [21, 21], className: 'tk-ico' })
        : L.divIcon({ className: 'tk-dotico', html: `<i style="background:${cat?.color || '#fff'}"></i>`, iconSize: [14, 14] });
      const mk = L.marker([y + 0.5, x + 0.5], { icon, keyboard: false });
      mk.bindTooltip(esc(name), { direction: 'top', offset: [0, -10], className: 'tk-tip' });
      const arg = esc(JSON.stringify({ x, y, plane: p, mapId: mid === 0 ? -1 : mid, label: name }));
      mk.bindPopup(`<div class="tk-pop"><b>${esc(name)}</b><em style="color:${cat?.color}">${esc(cat?.label || '')}</em><span class="mono">${x}, ${y}${p ? ` · verdieping ${p}` : ''}</span><div class="tk-popbtns"><button class="tk-popbtn" data-act="how" data-arg="${arg}">Hoe kom ik hier?</button><button class="tk-popbtn ghost" data-act="pin" data-arg="${arg}">Pin hier</button></div></div>`, { closeButton: false, maxWidth: 260 });
      return mk;
    });
    cg.addLayers(mks);
  }, [visiblePts, pts.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Teleports / lodestones: gedimd als je ze (nog) niet kunt gebruiken
  useEffect(() => {
    const lg = layers.current.tele;
    if (!lg) return;
    lg.clearLayers();
    if (!on.tele) return;
    for (const t of teleList) {
      if (t.plane !== plane || !sameMap(t)) continue;
      const c = checkReq(t, reqCtx);
      const letter = t.kind === 'lodestone' ? 'L' : t.kind === 'fairy' ? 'F' : t.kind === 'item' ? 'J' : t.kind === 'home' ? 'H' : 'T';
      const mk = L.marker(ll(t), { icon: L.divIcon({ className: `tk-tele ${c.status === 'locked' ? 'off' : ''}`, html: `<i>${letter}</i>`, iconSize: [24, 24] }), keyboard: false }).addTo(lg);
      mk.bindTooltip(esc(t.name), { direction: 'top', offset: [0, -12], className: 'tk-tip' });
      const why = c.status === 'locked' ? `<em class="down">Je mist: ${esc(missingText(c.missing))}</em>` : c.status === 'item' ? `<em>Met ${esc(c.item)}</em>` : c.status === 'unknown' ? '<em class="dim">Eisen niet te controleren</em>' : '<em class="up">Kun jij gebruiken</em>';
      mk.bindPopup(`<div class="tk-pop"><b>${esc(t.name)}</b>${why}${t.note ? `<span>${esc(t.note)}</span>` : ''}</div>`, { closeButton: false, maxWidth: 260 });
    }
  }, [teleList, on.tele, plane, mapId, meta.data, reqCtx]); // eslint-disable-line react-hooks/exhaustive-deps

  // Eigen pins
  useEffect(() => {
    const lg = layers.current.pins;
    if (!lg) return;
    lg.clearLayers();
    if (!on.pins) return;
    for (const p of pins) {
      if ((p.plane || 0) !== plane || !sameMap(p)) continue;
      const mk = L.marker(ll(p), { icon: L.divIcon({ className: 'tk-upin', html: `<i style="background:${p.color}"></i><span>${esc(p.name)}</span>`, iconSize: [16, 16], iconAnchor: [8, 16] }), keyboard: false }).addTo(lg);
      const arg = esc(JSON.stringify({ x: p.x, y: p.y, plane: p.plane, mapId: p.mapId, label: p.name }));
      mk.bindPopup(`<div class="tk-pop"><b>${esc(p.name)}</b>${p.note ? `<span>${esc(p.note)}</span>` : ''}<span class="mono">${p.x}, ${p.y}</span><div class="tk-popbtns"><button class="tk-popbtn" data-act="how" data-arg="${arg}">Hoe kom ik hier?</button><button class="tk-popbtn ghost" data-act="unpin" data-arg="${esc(JSON.stringify(p.id))}">Verwijderen</button></div></div>`, { closeButton: false, maxWidth: 260 });
    }
  }, [pins, on.pins, plane, mapId, meta.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Hoe kom ik hier?": opties berekenen en de gekozen route tekenen
  const how = useMemo(() => (howTo && teleList.length ? howToGet(howTo, teleList, reqCtx) : null), [howTo, teleList, reqCtx]);
  // Standaard de snelste optie die zeker werkt (een voorwerp heb je misschien niet bij je)
  useEffect(() => {
    if (!how) return;
    const i = how.options.findIndex((o) => o.check.status === 'ok');
    setSel(i >= 0 ? i : 0);
  }, [how]);
  useEffect(() => {
    const lg = layers.current.how;
    if (!lg) return;
    lg.clearLayers();
    const opt = how?.options?.[sel];
    if (!opt || !howTo || !sameMap(howTo)) return;
    const t = opt.t;
    if (!sameMap(t) || opt.entrance) return;
    const acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#E9B85A';
    L.polyline([ll(t), ll(howTo)], { color: '#000', weight: 7, opacity: 0.45, interactive: false }).addTo(lg);
    L.polyline([ll(t), ll(howTo)], { color: acc, weight: 4, dashArray: '10 8', lineCap: 'round', interactive: false, className: 'tk-howline' }).addTo(lg);
    L.marker(ll(t), { icon: L.divIcon({ className: 'tk-tele start', html: '<i>T</i>', iconSize: [26, 26] }), keyboard: false, interactive: false }).addTo(lg);
    const m = mapRef.current;
    if (m) m.flyToBounds(L.latLngBounds([ll(t), ll(howTo)]).pad(0.35), { duration: 0.8, maxZoom: 2 });
  }, [how, sel, mapId, plane]); // eslint-disable-line react-hooks/exhaustive-deps

  // Route met meerdere stops (uit "Wat zal ik nu doen?" of elders)
  useEffect(() => {
    let alive = true;
    if (!query.route || !starts.data) { setRoute(null); return undefined; }
    let stops;
    try { stops = JSON.parse(query.route); } catch { stops = []; }
    (async () => {
      const out = [];
      for (const [i, s] of stops.entries()) {
        const q = starts.data.quests.find((x) => x.title.toLowerCase() === String(s.page).toLowerCase());
        let p = q ? { x: q.x, y: q.y, plane: q.plane, mapId: q.mapId } : null;
        if (!p) { try { p = await locatePage(game, s.page); } catch { p = null; } }
        out.push({ n: i + 1, label: s.label || s.page, page: s.page, ...(p || { missing: true }) });
        if (alive) setRoute([...out]);
      }
    })();
    return () => { alive = false; };
  }, [query.route, starts.data, game]);

  useEffect(() => {
    const lg = layers.current.route;
    if (!lg) return;
    lg.clearLayers();
    const st = (route || []).filter((s) => !s.missing && sameMap(s));
    if (!st.length) return;
    L.polyline(st.map(ll), { color: '#170F33', weight: 7, opacity: 0.55, interactive: false }).addTo(lg);
    L.polyline(st.map(ll), { color: '#B9A2FF', weight: 4, dashArray: '2 10', lineCap: 'round', interactive: false }).addTo(lg);
    for (const s of st) {
      const mk = L.marker(ll(s), { icon: L.divIcon({ className: 'tk-stop', html: `<i>${s.n}</i>`, iconSize: [26, 26] }), keyboard: false }).addTo(lg);
      mk.bindTooltip(esc(s.label), { direction: 'top', offset: [0, -12], className: 'tk-tip' });
    }
    if (route.every((s) => s.missing || s.x != null) && route.length === JSON.parse(query.route || '[]').length) {
      mapRef.current?.flyToBounds(L.latLngBounds(st.map(ll)).pad(0.25), { duration: 0.8, maxZoom: 2 });
    }
  }, [route, mapId, plane]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc sluit het rechtsklik-menu
  useEffect(() => {
    if (!menu) return undefined;
    const k = (e) => { if (e.key === 'Escape') setMenu(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [menu]);

  // Volledig scherm (Esc sluit)
  useEffect(() => {
    setTimeout(() => mapRef.current?.invalidateSize(), 220);
    if (!full) return undefined;
    const k = (e) => { if (e.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [full]);

  // Eén zoekbalk: quests, teleports, pins en kaarten hier; daarna de wiki
  useEffect(() => {
    const q = sq.trim();
    if (q.length < 3) { setWikiHits([]); return undefined; }
    const t = setTimeout(() => searchWiki(game, q, 5).then(setWikiHits).catch(() => setWikiHits([])), 280);
    return () => clearTimeout(t);
  }, [sq, game]);
  const hits = useMemo(() => {
    const q = sq.trim().toLowerCase();
    if (q.length < 2) return null;
    const m = (s) => String(s).toLowerCase().includes(q);
    return {
      quests: questPts.filter((x) => m(x.title)).slice(0, 4),
      teles: teleList.filter((x) => m(x.name)).slice(0, 4),
      pins: pins.filter((x) => m(x.name) || m(x.note || '')).slice(0, 3),
      maps: basemaps.filter((b) => b.mapId !== mapId && m(mapName(b))).slice(0, 3),
    };
  }, [sq, questPts, teleList, pins, basemaps, mapId]);
  const pickWiki = async (title) => {
    setSq('');
    try {
      const p = await locatePage(game, title);
      if (p) goTo({ ...p, label: p.page || title });
      else toast(`De wiki heeft geen plek op de kaart voor “${title}”.`, 'warn');
    } catch { toast('De wiki is even niet bereikbaar.', 'warn'); }
  };

  const pickList = useMemo(() => {
    const q = mapQ.trim().toLowerCase();
    const list = basemaps.filter((b) => !q || mapName(b).toLowerCase().includes(q));
    const rank = (b) => (b.mapId === WORLD ? 0 : b.mapId === SURFACE[game] ? 1 : 2);
    return list.sort((a, b) => rank(a) - rank(b) || mapName(a).localeCompare(mapName(b))).slice(0, 80);
  }, [basemaps, mapQ, game]);

  const counts = { none: 0, started: 0, done: 0 };
  here.forEach((q) => { counts[q.st] = (counts[q.st] || 0) + 1; });
  const layerCount = (k) => (k === 'quest' ? here.length : k === 'tele' ? teleList.filter((t) => sameMap(t)).length : k === 'pins' ? pins.length : ptCounts[k] || 0);
  const shownLayers = LAYERS.filter((l) => !l.pts || game === 'osrs');

  const copy = (x, y) => {
    const c = x != null ? { lng: x, lat: y } : mapRef.current?.getCenter();
    if (!c) return;
    navigator.clipboard?.writeText(`${Math.floor(c.lng)},${Math.floor(c.lat)},${plane}`);
    toast('Coördinaat gekopieerd', 'ok');
  };

  return (
    <div className="page">
      <PageHead
        eyebrow={<><span>{cfg.label}</span><span className="dim">tegels van de wiki, altijd de nieuwste versie</span></>}
        title="Wereldkaart"
        sub="Rechtsklik ergens voor de snelste weg erheen. Elke “Toon op kaart” in tick. opent hier."
        right={(
          <div className="row" style={{ gap: 8 }}>
            {(target || query.route) && <a className="btn sm" href="#/map"><Icon name="x" size={13} /> Wissen</a>}
            <button className="btn sm" onClick={() => setFull(true)}><Icon name="expand" size={13} /> Volledig scherm</button>
          </div>
        )}
      />
      {meta.error && <div className="card"><ErrorBox error={meta.error} onRetry={meta.reload} /></div>}
      <div ref={wrapRef} className={`tk-mapwrap rise ${full ? 'tk-full' : ''}`}>
        {!meta.data && !meta.error && <Skel h="100%" r={18} />}
        <div ref={el} className="tk-map" />
        {meta.data && (
          <>
            <div className={`tk-mapctl col ${panelOpen ? '' : 'closed'}`}>
              <div className="tk-search">
                <Icon name="search" size={15} />
                <input aria-label="Zoek op de kaart" placeholder="Zoek een plek, NPC, quest of teleport…" value={sq} onChange={(e) => setSq(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && sq.trim().length >= 3) pickWiki(wikiHits[0]?.title || sq.trim()); if (e.key === 'Escape') setSq(''); }} />
                {sq && <button className="btn sm icon ghost" onClick={() => setSq('')} aria-label="Zoekopdracht wissen"><Icon name="x" size={13} /></button>}
                <button className="btn sm icon ghost tk-paneltoggle" onClick={() => setPanelOpen((v) => !v)} aria-label={panelOpen ? 'Paneel inklappen' : 'Paneel uitklappen'}><Icon name="layers" size={15} /></button>
              </div>
              {hits && (
                <div className="tk-results col">
                  {!!hits.quests.length && <span className="tk-rhead">Quests</span>}
                  {hits.quests.map((q) => <button key={'q' + q.title} onClick={() => { setSq(''); goTo({ x: q.x, y: q.y, plane: q.plane, mapId: q.mapId, label: q.title }); }}><span>{q.title}</span><em style={{ color: (STATUS[q.st] || STATUS.none).color || 'var(--acc)' }}>{(STATUS[q.st] || STATUS.none).label}</em></button>)}
                  {!!hits.teles.length && <span className="tk-rhead">{game === 'rs3' ? 'Lodestones' : 'Teleports'}</span>}
                  {hits.teles.map((t) => { const c = checkReq(t, reqCtx); return <button key={'t' + t.id} onClick={() => { setSq(''); setPref('tele', true); goTo({ ...t, label: t.name }, { how: false }); }}><span>{t.name}</span><em className={c.status === 'locked' ? 'down' : c.status === 'ok' ? 'up' : 'dim'}>{c.status === 'locked' ? 'nog niet' : c.status === 'ok' ? '✓ jij' : c.status === 'item' ? 'voorwerp' : ''}</em></button>; })}
                  {!!hits.pins.length && <span className="tk-rhead">Mijn pins</span>}
                  {hits.pins.map((p) => <button key={'p' + p.id} onClick={() => { setSq(''); goTo({ ...p, label: p.name }); }}><span>{p.name}</span><em className="dim">pin</em></button>)}
                  {!!hits.maps.length && <span className="tk-rhead">Kaarten</span>}
                  {hits.maps.map((b) => <button key={'m' + b.mapId} onClick={() => { setSq(''); setMapId(b.mapId); setPlane(0); }}><span>{mapName(b)}</span><em className="dim">kaart</em></button>)}
                  {!!wikiHits.length && <span className="tk-rhead">Op de wiki</span>}
                  {wikiHits.map((w) => <button key={'w' + w.title} onClick={() => pickWiki(w.title)}><span>{w.title}</span><em className="dim">zoek plek</em></button>)}
                  {!hits.quests.length && !hits.teles.length && !hits.pins.length && !hits.maps.length && !wikiHits.length && <span className="small dim" style={{ padding: 8 }}>{sq.trim().length >= 3 ? 'Zoeken op de wiki…' : 'Typ verder…'}</span>}
                </div>
              )}

              <div className="tk-mapbox col" style={{ gap: 8 }}>
                <button className="tk-mappick row between" onClick={() => setPickOpen((v) => !v)} aria-expanded={pickOpen}>
                  <span className="col" style={{ gap: 0, minWidth: 0 }}><span className="small dim">Kaart</span><b className="ellipsis">{mapName(current) || '…'}</b></span>
                  <Icon name={pickOpen ? 'x' : 'search'} size={15} />
                </button>
                {pickOpen && (
                  <div className="col" style={{ gap: 6 }}>
                    <input className="input" style={{ height: 36 }} autoFocus placeholder={`Zoek in ${basemaps.length} kaarten…`} value={mapQ} onChange={(e) => setMapQ(e.target.value)} />
                    <div className="tk-maplist col">
                      {pickList.map((b) => <button key={b.mapId} className={b.mapId === mapId ? 'on' : ''} onClick={() => { setMapId(b.mapId); setPlane(0); setPickOpen(false); setMapQ(''); if (target) navigate('#/map'); }}>{mapName(b)}</button>)}
                      {!pickList.length && <span className="small dim" style={{ padding: 8 }}>Niets gevonden.</span>}
                    </div>
                  </div>
                )}
                <div className="row between" style={{ gap: 8 }}>
                  <span className="small dim">Verdieping</span>
                  <div className="seg">{[0, 1, 2, 3].map((p) => <button key={p} className={plane === p ? 'on' : ''} onClick={() => setPlane(p)}>{p}</button>)}</div>
                </div>
              </div>

              <div className="tk-mapbox col" style={{ gap: 2 }}>
                <span className="tk-boxhead">Lagen</span>
                {shownLayers.map((l) => (
                  <button key={l.k} className={`tk-layer ${on[l.k] ? 'on' : ''}`} onClick={() => setPref(l.k, !on[l.k])} aria-pressed={!!on[l.k]}>
                    <i style={{ background: l.color }} />
                    <span>{game === 'rs3' && l.rs3 ? l.rs3 : l.label}</span>
                    <span className="mono dim">{layerCount(l.k)}</span>
                    <span className={`toggle sm ${on[l.k] ? 'on' : ''}`} aria-hidden="true"><i /></span>
                  </button>
                ))}
                {game === 'rs3' && (
                  <button className={`tk-layer ${on.icons ? 'on' : ''}`} onClick={() => setPref('icons', !on.icons)} aria-pressed={!!on.icons}>
                    <i style={{ background: '#C9CED6' }} /><span>Kaart-icoontjes</span><span /><span className={`toggle sm ${on.icons ? 'on' : ''}`} aria-hidden="true"><i /></span>
                  </button>
                )}
                {on.quest && <div className="row between small" style={{ padding: '6px 8px 0' }}><span className="dim">Ook voltooide quests</span><Toggle on={on.done} onChange={(v) => setPref('done', v)} label="Ook voltooide quests" /></div>}
                {on.quest && starts.data && (
                  <div className="row wrap small" style={{ gap: 10, padding: '4px 8px 0' }}>
                    {Object.entries(STATUS).filter(([k]) => on.done || k !== 'done').map(([k, s]) => <span key={k} className="row" style={{ gap: 6 }}><i className="tk-dot" style={{ background: s.color || cfg.accent }} />{counts[k] || 0}</span>)}
                  </div>
                )}
                {pts.error && game === 'osrs' && <span className="small down" style={{ padding: '6px 8px 0' }}>Kaartpunten van de wiki niet geladen.</span>}
                <div className="row between small" style={{ padding: '8px 8px 0' }}><span className="dim">Minikaart</span><Toggle on={on.mini} onChange={(v) => setPref('mini', v)} label="Minikaart" /></div>
              </div>

              {route && (
                <div className="tk-mapbox col" style={{ gap: 6 }}>
                  <div className="row between"><span className="tk-boxhead" style={{ padding: 0 }}>Sessieroute</span><span className="small" style={{ color: '#B9A2FF' }}>{route.length} stops</span></div>
                  {route.map((s) => (
                    <button key={s.n} className="tk-stoprow" disabled={s.missing} onClick={() => goTo(s, { how: true })}>
                      <i>{s.n}</i><span>{s.label}</span>{s.missing && <em className="dim">geen plek</em>}
                    </button>
                  ))}
                </div>
              )}

              {on.pins && (
                <div className="tk-mapbox col" style={{ gap: 6 }}>
                  <div className="row between"><span className="tk-boxhead" style={{ padding: 0 }}>Mijn pins</span><span className="small dim">rechtsklik op de kaart</span></div>
                  {!pins.length && <span className="small dim">Nog geen pins. Rechtsklik op de kaart en kies "Pin hier plaatsen".</span>}
                  {pins.map((p) => (
                    <div key={p.id} className="row" style={{ gap: 8 }}>
                      <button className="tk-stoprow" style={{ flex: 1 }} onClick={() => goTo({ ...p, label: p.name }, { how: false })}><i style={{ background: p.color, color: '#120C05' }} /><span>{p.name}{p.note ? <em className="dim"> · {p.note}</em> : null}</span></button>
                      <button className="btn sm icon ghost" onClick={() => removePin(p.id)} aria-label={`Pin ${p.name} verwijderen`}><Icon name="x" size={13} /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {howTo && (
              <aside className="tk-how" aria-label="Hoe kom ik hier?">
                <div className="row between"><span className="tk-how-eyebrow">Hoe kom ik hier?</span><button className="btn sm icon ghost" onClick={() => { setHowTo(null); layers.current.how?.clearLayers(); }} aria-label="Sluiten"><Icon name="x" size={14} /></button></div>
                <span className="tk-how-title">{howTo.label || 'Deze plek'}</span>
                <span className="small dim mono">{howTo.x}, {howTo.y}{howTo.plane ? ` · verdieping ${howTo.plane}` : ''}</span>
                {!teleList.length && <Skel h={60} />}
                {how && !how.options.length && <span className="small muted">Geen teleport in de buurt gevonden.</span>}
                <div className="col" style={{ gap: 6 }}>
                  {how?.options.map((o, i) => (
                    <button key={o.t.id} className={`tk-opt ${i === sel ? 'on' : ''} ${o.check.status}`} onClick={() => setSel(i)}>
                      <span className="tk-opt-st" aria-hidden="true">{o.check.status === 'ok' ? '✓' : o.check.status === 'item' ? '◆' : '?'}</span>
                      <span className="col" style={{ gap: 1, flex: 1, minWidth: 0 }}>
                        <b>{o.t.name}</b>
                        <span className="small tk-opt-sub">{o.check.status === 'item' ? `Met ${o.check.item} · ` : o.check.status === 'unknown' ? 'Eisen niet te controleren · ' : ''}±{o.dist} tegels lopen{o.entrance ? ' + ingang zoeken' : ''}</span>
                      </span>
                      <span className="num tk-opt-time">{fmtSecs(o.secs)}</span>
                    </button>
                  ))}
                  {how?.locked.map((o) => (
                    <div key={o.t.id} className="tk-opt locked">
                      <span className="tk-opt-st" aria-hidden="true">✕</span>
                      <span className="col" style={{ gap: 1, flex: 1, minWidth: 0 }}>
                        <b>{o.t.name}</b>
                        <span className="small down">Je mist: {missingText(o.check.missing)}</span>
                      </span>
                      <span className="num tk-opt-time">{fmtSecs(o.secs)}</span>
                    </div>
                  ))}
                </div>
                <div className="row wrap" style={{ gap: 8 }}>
                  <button className="btn sm primary" onClick={() => addPin(howTo)}><Icon name="plus" size={13} /> Pin hier</button>
                  <button className="btn sm" onClick={() => copy(howTo.x, howTo.y)}>Kopieer coördinaat</button>
                </div>
                <span className="small dim">Tijd = teleport + rennen (schatting op afstand, geen padberekening door muren en deuren).{!hasQuests && game === 'osrs' ? ' Quest-eisen worden gecontroleerd zodra WikiSync je quests kent.' : ''}</span>
              </aside>
            )}

            {menu && (
              <div className="tk-menu" style={{ left: menu.px, top: menu.py }} role="menu">
                <span className="small dim mono" style={{ padding: '4px 8px' }}>{menu.x}, {menu.y}</span>
                <button role="menuitem" onClick={() => { setHowTo({ x: menu.x, y: menu.y, plane, mapId: mapId === WORLD || mapId === SURFACE[game] ? -1 : mapId }); setSel(0); setMenu(null); }}>Hoe kom ik hier?</button>
                <button role="menuitem" onClick={() => { addPin({ x: menu.x, y: menu.y, plane, mapId: mapId === WORLD || mapId === SURFACE[game] ? -1 : mapId }); setMenu(null); }}>Pin hier plaatsen</button>
                <button role="menuitem" onClick={() => { copy(menu.x, menu.y); setMenu(null); }}>Kopieer coördinaat</button>
              </div>
            )}

            {full && <button className="btn sm tk-fullclose" onClick={() => setFull(false)}><Icon name="x" size={13} /> Sluiten (Esc)</button>}
            <div className="tk-mapcoord mono small">
              {pos ? <>x {pos.x} · y {pos.y} · p {plane}</> : <span className="dim">beweeg over de kaart · rechtsklik voor opties</span>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
