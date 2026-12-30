import { bossRoute } from '../../../server/shared/bossroutes.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import L from '../lib/leafletGlobal.js';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import MiniMap from 'leaflet-minimap';
import 'leaflet-minimap/dist/Control.MiniMap.min.css';
import { useApp } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { rs3Data } from '../lib/rs3cost.js';
import { searchClues } from '../lib/clues.js';
import { mapMeta, questStarts, teleportsOf, mapPoints, locatePage, planRoute, resolveMapId, onSameMap, mapName, SURFACE, WORLD, tileUrl, mapHref } from '../lib/map.js';
import { questStatus, searchWiki } from '../lib/wiki.js';
import { howToGet, missingText, fmtSecs, checkReq } from '../lib/howto.js';
import { Icon, PageHead, ErrorBox, Skel, Toggle } from '../components/ui.jsx';
import { navigate, href } from '../lib/router.js';
import { isV3 } from '../lib/places.js';
import { wikiFile } from '../lib/theme.js';
import { useQuestPlan } from '../lib/useQuestPlan.js';
import { useLodes } from '../lib/useLodes.js';
import { autoLode } from '../../../server/shared/lodestones.js';
import { useBossBoard } from '../lib/usePrep.js';
import { useBosses } from '../lib/useBosses.js';
import { bossName } from '../lib/bosses.js';
import { useFocus } from '../lib/useFocus.js';
import { optimalRoute } from '../lib/wiki.js';
import { lensesOf, lensLayers, REGIONS, SKILL_SPOTS, spotLabel, wayTo, spotsNear, bestResource, placeName, islandAt } from '../lib/mapplaces.js';
import MapLens, { wayText } from '../components/MapLens.jsx';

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
  done: { label: 'Completed', color: '#4ADE9A' },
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
  { k: 'shop', label: 'Winkels', color: '#F5A35C', pts: true },
  { k: 'dungeon', label: 'Dungeons en minigames', color: '#F07A68', pts: true },
  { k: 'pins', label: 'Mijn pins', color: '#F07A68' },
];
const DEFAULT_ON = { quest: true, tele: false, bank: true, altar: false, transport: false, skill: false, shop: false, dungeon: false, pins: true, done: false, icons: true, mini: true, items: false, spellbook: 'standard' };
const SPELLBOOKS = [['standard', 'Standaard'], ['ancient', 'Ancient'], ['lunar', 'Lunar'], ['arceuus', 'Arceuus']];
const STEP_ICON = { spell: 'spark', home: 'home', item: 'spark', minigame: 'spark', walk: 'steps', door: 'route', shortcut: 'bolt', boat: 'route', canoe: 'route', minecart: 'route', network: 'route', carpet: 'route', lever: 'route', portal: 'route', obelisk: 'route' };
const loadFrom = (game) => { try { return JSON.parse(localStorage.getItem('tick.mapfrom.' + game) || 'null'); } catch { return null; } };
const loadPos = (game) => { try { return JSON.parse(localStorage.getItem('tick.mappos.' + game) || 'null'); } catch { return null; } };
const loadPrefs = () => { try { return { ...DEFAULT_ON, ...JSON.parse(localStorage.getItem('tick.maplayers') || '{}') }; } catch { return { ...DEFAULT_ON }; } };
const PIN_COLORS = ['#F07A68', '#5FD3A4', '#7FCBFF', '#E9B85A', '#B9A2FF'];

export default function MapView({ query }) {
  const { game, cfg, questMap, levels, player, pins: allPins, rsn, update, toast, settings } = useApp();
  const v3 = isV3(settings);
  const meta = useAsync(() => mapMeta(game), [game]);
  const starts = useAsync(() => questStarts(game), [game]);
  const teles = useAsync(() => teleportsOf(game), [game]);
  const pts = useAsync(() => mapPoints(game), [game]);
  const pins = allPins?.[game] || [];

  const qx = Number(query.x), qy = Number(query.y);
  const target = Number.isFinite(qx) && Number.isFinite(qy) ? { x: qx, y: qy, plane: Number(query.p) || 0, mapId: query.m != null ? Number(query.m) : -1, zoom: query.z != null ? Number(query.z) : null, label: query.t || '' } : null;

  const [mapId, setMapId] = useState(null);
  const [plane, setPlane] = useState(0);
  const [prefs, setOn] = useState(loadPrefs);
  // Nieuwe kaart: een lens bepaalt wat je ziet; "Everything" gebruikt je eigen lagen
  const [lensRaw, setLensRaw] = useState(() => { try { return localStorage.getItem('tick.maplens') || 'you'; } catch { return 'you'; } });
  const lens = v3 ? (lensesOf(game).some(([k]) => k === (query.lens || lensRaw)) ? query.lens || lensRaw : 'you') : 'all';
  const setLens = (k) => { setLensRaw(k); try { localStorage.setItem('tick.maplens', k); } catch { /* geen opslag */ } setHowTo(null); if (query.lens || query.x) navigate('#/map'); };
  const lastLens = useRef(lens);
  useEffect(() => { if (lastLens.current !== lens) { lastLens.current = lens; if (!query.x) setHowTo(null); } }, [lens]); // eslint-disable-line react-hooks/exhaustive-deps
  const on = useMemo(() => ({ ...prefs, ...(lensLayers(lens, game) || {}) }), [prefs, lens, game]);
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
  const [from, setFromState] = useState(() => loadFrom(game));
  const [rt, setRt] = useState(null); // { loading, options, error, nearest }
  const [nearest, setNearest] = useState(null);
  const [panelOpen, setPanelOpen] = useState(() => !window.matchMedia?.('(max-width: 760px)').matches);

  const wrapRef = useRef(null);
  const el = useRef(null);
  const mapRef = useRef(null);
  const tilesRef = useRef([]);
  const miniRef = useRef(null);
  const layers = useRef({});
  const handlers = useRef({});
  const restoreRef = useRef(null);
  const posKey = useRef({});

  const basemaps = meta.data?.basemaps || [];
  const current = basemaps.find((b) => b.mapId === mapId);
  useEffect(() => { setFromState(loadFrom(game)); }, [game]);
  const setFrom = (p) => { setFromState(p); try { p ? localStorage.setItem('tick.mapfrom.' + game, JSON.stringify(p)) : localStorage.removeItem('tick.mapfrom.' + game); } catch { /* geen opslag */ } };
  const setPref = (k, v) => setOn((o) => { const n = { ...o, [k]: v }; try { localStorage.setItem('tick.maplayers', JSON.stringify(n)); } catch { /* geen opslag */ } return n; });

  // Eisen-check voor teleports: levels uit de hiscores, quests uit WikiSync (onbekend als die er niet zijn)
  const hasQuests = questMap && Object.keys(questMap).length > 0;
  // RS3: welke lodestones je hebt vrijgespeeld (per account; niet ingevuld = allemaal)
  const { mine: myLodes, setMine: setLodes, ach: lodeAch } = useLodes();
  const lodeSet = useMemo(() => (myLodes ? new Set(myLodes) : null), [myLodes]);
  const reqCtx = useMemo(() => ({ levels: levels || {}, questOf: (q) => (hasQuests ? questStatus(questMap, q) || 'none' : null), lodestones: lodeSet }), [levels, questMap, hasQuests, lodeSet]);
  const teleList = teles.data?.teleports || [];
  const lodes = useMemo(() => teleList.filter((t) => t.kind === 'lodestone').sort((a, b) => a.name.localeCompare(b.name)), [teleList]);
  const [lodeEdit, setLodeEdit] = useState(false);
  // RS3: teleport-voorwerpen (sieraden, scrolls…) als extra opties, alleen met "Voorwerpen mee"
  const itemTeles = useMemo(() => {
    if (game !== 'rs3' || !on.items || !pts.data) return [];
    return pts.data.points.filter((p) => p[0] === 'rs3_tele').map(([, x, y, p, mid, label, page], i) => ({ id: 'it' + i, kind: 'item', name: label, x, y, plane: p, mapId: mid, cast: 5, req: { item: page } }));
  }, [game, on.items, pts.data]);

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
        // Terug naar waar je de vorige keer was
        const saved = loadPos(game);
        if (saved && game === 'rs3') saved.mapId = resolveMapId(game, meta.data, saved.mapId, saved.lng, saved.lat);
        if (saved && basemaps.some((b) => b.mapId === saved.mapId)) {
          restoreRef.current = saved;
          setMapId(saved.mapId);
          setPlane(saved.plane || 0);
        } else {
          setMapId(game !== 'rs3' && basemaps.some((b) => b.mapId === WORLD) ? WORLD : SURFACE[game]);
          setPlane(0);
        }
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
    m.setView(v3 && game === 'rs3' ? [3340, 2960] : [3218, 3222], 0, { animate: false });
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    m.on('mousemove', (e) => setPos({ x: Math.floor(e.latlng.lng), y: Math.floor(e.latlng.lat) }));
    m.on('mouseout', () => setPos(null));
    m.on('contextmenu', (e) => {
      const r = el.current.getBoundingClientRect();
      setMenu({ px: e.originalEvent.clientX - r.left, py: e.originalEvent.clientY - r.top, x: Math.floor(e.latlng.lng), y: Math.floor(e.latlng.lat) });
    });
    m.on('click movestart', () => setMenu(null));
    m.on('moveend zoomend', () => {
      const k = posKey.current;
      if (k.game == null || k.mapId == null) return;
      const c = m.getCenter();
      try { localStorage.setItem('tick.mappos.' + k.game, JSON.stringify({ mapId: k.mapId, plane: k.plane, lat: Math.round(c.lat), lng: Math.round(c.lng), z: m.getZoom() })); } catch { /* geen opslag */ }
    });
    layers.current = {
      region: L.layerGroup().addTo(m),
      spots: L.layerGroup().addTo(m),
      quest: L.layerGroup().addTo(m),
      pts: L.markerClusterGroup({
        showCoverageOnHover: false, maxClusterRadius: 42, disableClusteringAtZoom: 1, spiderfyOnMaxZoom: false, chunkedLoading: true,
        iconCreateFunction: (c) => L.divIcon({ className: 'tk-clu', html: `<span>${c.getChildCount()}</span>`, iconSize: [34, 34] }),
      }).addTo(m),
      tele: L.layerGroup().addTo(m),
      pins: L.layerGroup().addTo(m),
      hits: L.layerGroup().addTo(m),
      route: L.layerGroup().addTo(m),
      from: L.layerGroup().addTo(m),
      how: L.layerGroup().addTo(m),
      target: L.layerGroup().addTo(m),
      lens: L.layerGroup().addTo(m),
    };
    const setZ = () => { m.getContainer().dataset.zoom = m.getZoom() < 0 ? 'ver' : m.getZoom() < 1 ? 'midden' : 'dicht'; };
    m.on('zoomend', setZ); setZ();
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
      const back = !target && restoreRef.current?.mapId === mapId ? restoreRef.current : null;
      restoreRef.current = null;
      if (tgtHere) m.setView(ll(target), target.zoom ?? 2, { animate: false });
      else if (back) m.setView([back.lat, back.lng], back.z ?? 0, { animate: false });
      else if (bm.mapId === WORLD || bm.mapId === SURFACE[game]) m.setView(v3 && game === 'rs3' ? [3340, 2960] : [3218, 3222], 0, { animate: false });
      else if (bm.center) m.setView([bm.center[1], bm.center[0]], 1, { animate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapId, plane, meta.data, on.icons, on.mini]);

  posKey.current = { game, mapId, plane };
  // OSRS-icoontjes gebruiken mapID 0 voor de oppervlakte; bij RS3 is 0 een echte kaart (Ardougne Underground)
  const fixMid = (mid) => (game === 'osrs' && mid === 0 ? -1 : mid);
  const sameMap = (p) => meta.data && mapId != null && onSameMap(game, meta.data, { mapId: -1, ...p }, mapId);

  // Naar een plek vliegen (eventueel van kaart of verdieping wisselen)
  const goTo = (p, { how = true } = {}) => {
    if (!meta.data) return;
    const id = resolveMapId(game, meta.data, p.mapId ?? -1, p.x, p.y);
    if (id !== mapId) setMapId(id);
    if ((p.plane || 0) !== plane) setPlane(p.plane || 0);
    setTimeout(() => mapRef.current?.flyTo(ll(p), Math.max(2, mapRef.current.getZoom()), { duration: 0.8 }), id !== mapId ? 250 : 0);
    if (how) { setHowTo({ ...p }); setSel(0); setNearest(null); }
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
    from: (p) => { setFrom({ x: p.x, y: p.y, plane: p.plane || 0, mapId: p.mapId ?? -1, label: p.label || 'Mijn plek' }); toast('Startpunt gezet', 'ok'); },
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
    return pts.data.points.filter(([k, x, y, p, mid]) => on[catOf(k)] && p === plane && sameMap({ x, y, mapId: fixMid(mid) }));
  }, [pts.data, on, plane, mapId, meta.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const ptCounts = useMemo(() => {
    const c = {};
    for (const [k, x, y, p, mid] of pts.data?.points || []) if (p === plane && sameMap({ x, y, mapId: fixMid(mid) })) c[catOf(k)] = (c[catOf(k)] || 0) + 1;
    return c;
  }, [pts.data, plane, mapId, meta.data]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const cg = layers.current.pts;
    if (!cg) return;
    cg.clearLayers();
    const icons = pts.data?.icons || {};
    const mks = visiblePts.map(([k, x, y, p, mid, label, page]) => {
      const ic = icons[k];
      const name = label || ic?.name || 'Punt';
      const cat = LAYERS.find((l) => l.k === catOf(k));
      const icon = ic?.url
        ? L.icon({ iconUrl: ic.url, iconSize: [21, 21], className: 'tk-ico' })
        : L.divIcon({ className: 'tk-dotico', html: `<i style="background:${cat?.color || '#fff'}"></i>`, iconSize: [14, 14] });
      const mk = L.marker([y + 0.5, x + 0.5], { icon, keyboard: false });
      mk.bindTooltip(esc(name), { direction: 'top', offset: [0, -10], className: 'tk-tip' });
      const arg = esc(JSON.stringify({ x, y, plane: p, mapId: fixMid(mid), label: name }));
      const wp = page || ic?.wiki;
      const wiki = wp ? `<a href="#" data-nav="${esc('#/wiki/' + encodeURIComponent(wp))}">Op de wiki →</a>` : '';
      const kind = ic?.name && ic.name !== name ? ic.name : cat?.label || '';
      mk.bindPopup(`<div class="tk-pop"><b>${esc(name)}</b><em style="color:${cat?.color}">${esc(kind)}</em><span class="mono">${x}, ${y}${p ? ` · verdieping ${p}` : ''}</span>${wiki}<div class="tk-popbtns"><button class="tk-popbtn" data-act="how" data-arg="${arg}">Hoe kom ik hier?</button><button class="tk-popbtn ghost" data-act="from" data-arg="${arg}">Ik sta hier</button><button class="tk-popbtn ghost" data-act="pin" data-arg="${arg}">Pin hier</button></div></div>`, { closeButton: false, maxWidth: 260 });
      return mk;
    });
    cg.addLayers(mks);
  }, [visiblePts, pts.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // De icoontjes die al op de kaarttegels staan (winkels, vispekken, banken…) klikbaar maken met een onzichtbare laag
  const hitRenderer = useMemo(() => L.canvas({ padding: 0.3 }), []);
  useEffect(() => {
    const lg = layers.current.hits;
    if (!lg) return;
    lg.clearLayers();
    if (!pts.data || (game === 'rs3' && !on.icons)) return;
    const icons = pts.data.icons || {};
    for (const [k, x, y, p, mid, label, page] of pts.data.points) {
      if (p !== plane || k === 'transport_rl' || on[catOf(k)]) continue;
      if (!sameMap({ x, y, mapId: fixMid(mid) })) continue;
      const ic = icons[k];
      const name = label || ic?.name || 'Punt';
      const mk = L.circleMarker([y + 0.5, x + 0.5], { renderer: hitRenderer, radius: 9, stroke: false, fillOpacity: 0, interactive: true }).addTo(lg);
      mk.on('mouseover', () => mk.setStyle({ fillOpacity: 0.25, fillColor: '#fff' }));
      mk.on('mouseout', () => mk.setStyle({ fillOpacity: 0 }));
      mk.bindTooltip(esc(name), { direction: 'top', offset: [0, -8], className: 'tk-tip' });
      const arg = esc(JSON.stringify({ x, y, plane: p, mapId: fixMid(mid), label: name }));
      const wp = page || ic?.wiki;
      const wiki = wp ? `<a href="#" data-nav="${esc('#/wiki/' + encodeURIComponent(wp))}">Op de wiki →</a>` : '';
      mk.bindPopup(`<div class="tk-pop"><b>${esc(name)}</b><span class="mono">${x}, ${y}${p ? ` · verdieping ${p}` : ''}</span>${wiki}<div class="tk-popbtns"><button class="tk-popbtn" data-act="how" data-arg="${arg}">Hoe kom ik hier?</button><button class="tk-popbtn ghost" data-act="from" data-arg="${arg}">Ik sta hier</button><button class="tk-popbtn ghost" data-act="pin" data-arg="${arg}">Pin hier</button></div></div>`, { closeButton: false, maxWidth: 270 });
    }
  }, [pts.data, plane, mapId, meta.data, on]); // eslint-disable-line react-hooks/exhaustive-deps

  // Je startpunt ("Ik sta hier")
  useEffect(() => {
    const lg = layers.current.from;
    if (!lg) return;
    lg.clearLayers();
    if (!from || (from.plane || 0) !== plane || !sameMap(from)) return;
    const mk = L.marker(ll(from), { icon: L.divIcon({ className: 'tk-me', html: '<i></i>', iconSize: [22, 22] }), keyboard: false }).addTo(lg);
    mk.bindTooltip(`Jij: ${esc(from.label || 'mijn plek')}`, { direction: 'top', offset: [0, -10], className: 'tk-tip' });
  }, [from, plane, mapId, meta.data]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const how = useMemo(() => {
    if (!howTo || !teleList.length) return null;
    const list = [...(from ? [{ id: 'from', kind: 'walk', name: `Lopen vanaf ${from.label || 'je plek'}`, x: from.x, y: from.y, plane: from.plane, cast: 0, req: {} }] : []), ...teleList, ...itemTeles];
    return howToGet(howTo, list, reqCtx);
  }, [howTo, teleList, itemTeles, reqCtx, from]);
  // RS3 (zonder routeplanner): de dichtstbijzijnde bank, altaar, winkel… rond het doel, hemelsbreed
  const near = useMemo(() => {
    if (!howTo || game !== 'rs3' || !pts.data) return [];
    const want = [['rs3_bank', 'Bank'], ['rs3_altar', 'Altaar'], ['rs3_rcaltar', 'Runecrafting-altaar'], ['rs3_shop', 'Winkel'], ['rs3_tele', 'Teleport-bestemming']];
    const tp = howTo.plane || 0;
    return want.map(([key, label]) => {
      let best = null;
      for (const [k, x, y, p, mid, name] of pts.data.points) {
        if (k !== key || !sameMap({ x, y, mapId: mid })) continue;
        const d = Math.max(Math.abs(x - howTo.x), Math.abs(y - howTo.y)) + Math.abs(p - tp) * 10;
        if (d > 0 && (!best || d < best.dist)) best = { cat: key, label, name, x, y, plane: p, mapId: mid, dist: d };
      }
      if (best) best.color = LAYERS.find((l) => l.k === pts.data.layers?.[key])?.color || '#fff';
      return best;
    }).filter((b) => b && b.dist <= 400);
  }, [howTo, pts.data, game, mapId, meta.data]); // eslint-disable-line react-hooks/exhaustive-deps
  // OSRS: een echte route uitrekenen (botsingskaart + deuren, trappen, shortcuts, boten, teleports)
  const useRoute = game === 'osrs';
  useEffect(() => {
    if (!useRoute || !howTo) { setRt(null); return undefined; }
    let alive = true;
    setRt({ loading: true, options: [], nearest });
    setSel(0);
    const body = {
      to: [howTo.x, howTo.y, howTo.plane || 0],
      from: nearest ? [howTo.x, howTo.y, howTo.plane || 0] : from ? [from.x, from.y, from.plane || 0] : null,
      nearest: nearest || undefined,
      levels: levels || {},
      quests: hasQuests ? Object.entries(questMap).filter(([, v]) => v === 'done').map(([k]) => k) : null,
      spellbook: on.spellbook, items: on.items,
    };
    planRoute(body)
      .then((r) => { if (alive) setRt({ loading: false, options: r.options || [], nearest, questsKnown: r.questsKnown }); })
      .catch((e) => { if (alive) setRt({ loading: false, options: [], error: e.message, nearest }); });
    return () => { alive = false; };
  }, [useRoute, howTo, from, nearest, on.items, on.spellbook, levels, questMap, hasQuests]); // eslint-disable-line react-hooks/exhaustive-deps
  const routeMode = useRoute && rt && !rt.error;
  // Standaard de snelste optie die zeker werkt (een voorwerp heb je misschien niet bij je)
  useEffect(() => {
    if (!how || useRoute) return;
    const i = how.options.findIndex((o) => o.check.status === 'ok');
    setSel(i >= 0 ? i : 0);
  }, [how, useRoute]);
  useEffect(() => {
    const lg = layers.current.how;
    if (!lg) return;
    lg.clearLayers();
    if (routeMode) {
      const o = rt.options?.[sel];
      if (!o) return;
      const acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#E9B85A';
      const pts = [];
      let prev = null;
      for (const st of o.steps) {
        if (st.kind === 'walk') {
          const seg = st.tiles.filter((t) => t[2] === plane && sameMap({ x: t[0], y: t[1] })).map((t) => [t[1] + 0.5, t[0] + 0.5]);
          if (seg.length > 1) {
            L.polyline(seg, { color: '#000', weight: 7, opacity: 0.45, interactive: false }).addTo(lg);
            L.polyline(seg, { color: acc, weight: 4, dashArray: '10 8', lineCap: 'round', interactive: false, className: 'tk-howline' }).addTo(lg);
            pts.push(...seg);
          }
          prev = st.tiles[st.tiles.length - 1];
        } else {
          const [x, y, z] = st.to;
          const vis = z === plane && sameMap({ x, y });
          if (prev && vis && prev[2] === z && Math.max(Math.abs(prev[0] - x), Math.abs(prev[1] - y)) < 150 && st.kind !== 'door') {
            L.polyline([[prev[1] + 0.5, prev[0] + 0.5], [y + 0.5, x + 0.5]], { color: acc, weight: 2, dashArray: '2 8', opacity: 0.8, interactive: false }).addTo(lg);
          }
          if (vis && st.kind !== 'door') {
            const mk = L.marker([y + 0.5, x + 0.5], { icon: L.divIcon({ className: 'tk-tele start', html: `<i>${st.teleport ? 'T' : '↗'}</i>`, iconSize: [24, 24] }), keyboard: false }).addTo(lg);
            mk.bindTooltip(esc(st.name || ''), { direction: 'top', offset: [0, -12], className: 'tk-tip' });
            pts.push([y + 0.5, x + 0.5]);
          }
          prev = st.to;
        }
      }
      const m = mapRef.current;
      if (m && pts.length) m.flyToBounds(L.latLngBounds(pts).pad(0.3), { duration: 0.8, maxZoom: 3 });
      return;
    }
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
  }, [how, sel, mapId, plane, rt, routeMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- lenzen (nieuwe kaart) ----------
  const rs3 = game === 'rs3';
  const wantQ = v3 && (lens === 'you' || lens === 'quests');
  const { plan, data: qd } = useQuestPlan(null, wantQ && rs3 && !!rsn);
  const wantB = v3 && rs3 && (lens === 'you' || lens === 'bosses');
  const mapBosses = useBosses(wantB && !!rsn), bossPlan = mapBosses.plan, { board: bossGroups, next: nextB } = useBossBoard(mapBosses, wantB);
  const { skill: focus } = useFocus();
  const wantS = v3 && rs3 && (lens === 'you' || lens === 'skilling');
  const spots = useAsync(() => rs3Data('spots'), [wantS], { enabled: wantS });
  const osrsRoute = useAsync(() => optimalRoute('osrs', (starts.data?.quests || []).map((q) => q.title)), [wantQ && !rs3 && !!starts.data], { enabled: wantQ && !rs3 && !!starts.data });
  const [skillPick, setSkillPick] = useState(null);
  const [resPick, setResPick] = useState(null);
  const skill = skillPick || (SKILL_SPOTS[focus] ? focus : 'Mining');
  const resource = (resPick?.skill === skill && resPick.page) || bestResource(skill, levels?.[skill], spots.data?.skills)?.[0] || null;
  const spotsOf = (sk, page) => {
    const d = spots.data?.skills?.[sk]?.[page];
    if (!d) return null;
    return spotsNear(d.spots, teleList, reqCtx, 7).map((x) => { const name = sk === 'Archaeology' || sk === 'Hunter' ? page : placeName(x, pts.data?.points, x.way); return { ...x, name, p: { x: x.x, y: x.y, plane: 0, mapId: -1, label: name, card: { sub: `${spotLabel((SKILL_SPOTS[sk] || []).find((r) => r[0] === page) || [page])}${x.n > 1 ? `, ${x.n} stuks` : ''}`, to: href('skills', sk), btn: `Open de ${sk}-gids` } } }; });
  };
  const skillList = useMemo(() => (lens === 'skilling' && resource ? spotsOf(skill, resource) : null), [lens, skill, resource, spots.data, teleList, reqCtx, pts.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const questList = useMemo(() => {
    if (!wantQ) return [];
    const byName = new Map((starts.data?.quests || []).map((q) => [q.title.toLowerCase(), q]));
    const order = rs3 ? (plan?.route || []) : (osrsRoute.data || []).filter((t) => questStatus(questMap, t) !== 'done').slice(0, 8).map((n) => ({ n }));
    return order.slice(0, 8).map((q, i) => {
      const st = byName.get(q.n.toLowerCase());
      const j = q.jumps?.[0];
      const img = q.im ? wikiFile('rs3', q.im) : null;
      return { n: i + 1, title: q.n, img, way: st ? wayTo(st, teleList, reqCtx) : null, p: st ? { x: st.x, y: st.y, plane: st.plane, mapId: st.mapId ?? -1, label: q.n, card: { img, sub: j && j.to > j.from ? `${j.skill} gaat van ${j.from} naar ${j.to}` : 'Volgende open quest', to: href('quests', q.n), btn: 'Open de quest' } } : null };
    });
  }, [wantQ, rs3, plan, osrsRoute.data, starts.data, teleList, reqCtx, questMap]);
  const bossList = useMemo(() => (wantB && bossPlan ? bossPlan.list.map((r) => {
    const img = `/api/art/rs3-boss-${r.b.key}`;
    const weak = !!bossGroups?.later.some((y) => y.x === r);
    return { key: r.b.key, title: bossName(r.b), img, locked: r.status === 'locked' || weak, done: r.status === 'done', next: nextB?.x === r, sub: r.miss.length ? `Je mist ${r.miss[0]}` : weak ? 'Nog te zwaar voor jou' : `Bij ${r.b.where || 'onbekende plek'}`, p: r.b.loc ? { ...r.b.loc, label: bossName(r.b), card: { img, boss: true, sub: `Je vindt hem bij ${r.b.where}`, way: bossRoute(r.b).steps.join('. '), to: href('bosses', r.b.key), btn: 'Open de boss' } } : null };
  }) : []), [wantB, bossPlan, bossGroups, nextB]);
  const youList = useMemo(() => {
    if (lens !== 'you') return [];
    const out = [];
    const q = questList[0];
    if (q) out.push({ key: 'q', title: q.title, sub: `Je volgende quest. ${q.p ? wayText(q.way) : 'Geen startpunt op de kaart'}`, img: q.img, p: q.p });
    const b = bossList.find((x) => x.next);
    if (b) out.push({ key: 'b', title: b.title, sub: `Je volgende boss. ${b.sub}`, img: b.img, p: b.p });
    const res = rs3 && bestResource(skill, levels?.[skill], spots.data?.skills);
    const sp = res && spotsOf(skill, res[0])?.[0];
    if (sp) out.push({ key: 's', title: spotLabel(res), skill, sub: `${skill} ${levels?.[skill] ?? ''}. ${wayText(sp.way)}`, p: sp.p });
    if (!rs3) for (const x of questList.slice(1, 4)) out.push({ key: x.title, title: x.title, sub: x.p ? wayText(x.way) : 'Geen startpunt op de kaart', p: x.p });
    return out;
  }, [lens, questList, bossList, skill, spots.data, teleList, reqCtx, levels, rs3, pts.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const artPins = useMemo(() => {
    if (lens === 'you') return [...questList.slice(0, 5).filter((q) => q.p).map((q, i) => ({ ...q, n: null, big: !i, show: !i })), ...youList.filter((x) => x.key === 'b' && x.p).map((x) => ({ ...x, boss: true, big: true, show: true }))];
    if (lens === 'quests') return questList.filter((q) => q.p).map((q, i) => ({ ...q, big: !i, show: !i }));
    if (lens === 'bosses') {
      // Meerdere bosses op dezelfde plek (God Wars Dungeon) delen één speld
      const by = new Map();
      for (const b of bossList) if (b.p) { const k = `${b.p.x},${b.p.y}`; const c = by.get(k); if (c) { c.more++; if (b.next) Object.assign(c, { ...b, more: c.more }); } else by.set(k, { ...b, boss: true, more: 0 }); }
      return [...by.values()].map((b) => ({ ...b, n: b.more ? b.more + 1 : null, big: b.next, show: true }));
    }
    return [];
  }, [lens, questList, bossList, youList]);
  useEffect(() => {
    const lg = layers.current.lens;
    if (!lg) return;
    lg.clearLayers();
    // Quest route: een stippellijn van de dichtstbijzijnde teleport naar de start
    if (lens === 'quests') for (const a of artPins) if (a.way && !a.way.island && a.way.dist > 6 && a.way.dist <= 260 && sameMap(a.p)) for (const o of [{ color: '#0d0616', weight: 8, opacity: 0.6 }, { color: getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#E9B85A', weight: 4, dashArray: '1 9' }]) L.polyline([ll(a.way.t), ll(a.p)], { ...o, lineCap: 'round', interactive: false }).addTo(lg);
    for (const a of artPins) {
      if (!sameMap(a.p) || (a.p.mapId > 0 && a.p.mapId !== SURFACE[game] && (a.p.plane || 0) !== plane)) continue;
      const s = a.big ? 74 : 50;
      const html = `<span class="tk-art ${a.boss ? 'boss' : ''} ${a.locked ? 'locked' : ''}" style="--s:${s}px"><em>${a.img ? `<img src="${esc(a.img)}" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : ''}</em>${a.n ? `<i>${a.n}</i>` : ''}${a.show ? `<b>${esc(a.more ? `${a.title} en ${a.more} meer` : a.title)}</b>` : ''}</span>`;
      const mk = L.marker(ll(a.p), { icon: L.divIcon({ className: 'tk-artpin', html, iconSize: [s, s + 8], iconAnchor: [s / 2, s + 8] }), zIndexOffset: a.big ? 900 : 600, title: a.title, alt: a.title }).addTo(lg);
      mk.on('click', () => goTo(a.p));
    }
  }, [artPins, mapId, plane, meta.data]); // eslint-disable-line react-hooks/exhaustive-deps
  // Skillplekken: hoe groter de cirkel, hoe meer er bij elkaar staan
  useEffect(() => {
    const lg = layers.current.spots;
    if (!lg) return;
    lg.clearLayers();
    const raw = lens === 'skilling' && rs3 ? spots.data?.skills?.[skill]?.[resource]?.spots || [] : [];
    if (!raw.length || plane) return;
    for (const [x, y, n] of raw) {
      if (!sameMap({ x, y })) continue;
      const mk = L.circleMarker(ll({ x, y }), { radius: Math.min(26, 9 + Math.sqrt(n) * 3.4), color: '#7fe0d6', weight: 3, fillColor: '#7fe0d6', fillOpacity: 0.25 }).addTo(lg);
      const hit = skillList?.find((q) => q.x === x && q.y === y);
      mk.bindTooltip(esc(hit?.name || `${n} stuks`), { direction: 'top', className: 'tk-tip' });
      mk.on('click', () => goTo(hit?.p || { x, y, plane: 0, mapId: -1, label: spotLabel((SKILL_SPOTS[skill] || []).find((r) => r[0] === resource) || [resource]) }));
    }
  }, [lens, skill, resource, spots.data, skillList, mapId, plane, meta.data]); // eslint-disable-line react-hooks/exhaustive-deps
  // Bij een andere lens of grondstof: in beeld brengen wat erbij hoort
  const fitOf = lens === 'skilling' ? (skillList || []).slice(0, 5).map((x) => x.p) : lens === 'quests' ? questList.filter((q) => q.p && sameMap(q.p)).map((q) => q.p) : lens === 'you' && window.innerWidth <= 900 ? artPins.filter((a) => a.big && sameMap(a.p)).slice(0, 1).map((a) => a.p) : [];
  const fitKey = `${lens}|${lens === 'skilling' ? resource : ''}|${fitOf.length}`;
  const fitDone = useRef('');
  useEffect(() => {
    const m = mapRef.current;
    if (!v3 || !m || howTo || target || fitOf.length < 1 || fitDone.current === fitKey) return;
    fitDone.current = fitKey;
    const wide = window.innerWidth > 900;
    m.flyToBounds(L.latLngBounds(fitOf.map(ll)), { paddingTopLeft: [70, 110], paddingBottomRight: [wide ? 400 : 40, wide ? 110 : 330], maxZoom: lens === 'you' ? 0 : 1, duration: 0.7 });
  }, [fitKey, meta.data, mapId]); // eslint-disable-line react-hooks/exhaustive-deps
  // Namen van gebieden (uitgezoomd) en steden (ingezoomd)
  useEffect(() => {
    const lg = layers.current.region;
    if (!lg) return;
    lg.clearLayers();
    if (!v3 || (mapId !== SURFACE[game] && mapId !== WORLD) || plane) return;
    const name = (t, x, y, c) => L.marker(ll({ x, y }), { icon: L.divIcon({ className: `tk-region ${c}`, html: `<span>${esc(t)}</span>`, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: -500 }).addTo(lg);
    for (const [t, x, y] of REGIONS[game]) name(t, x, y, 'gebied');
    for (const [k, x, y, p, mid, label] of pts.data?.points || []) if (k === 'rs3_city' && !p && sameMap({ x, y, mapId: mid })) name(label, x, y, 'stad');
  }, [v3, mapId, plane, meta.data, pts.data, game]); // eslint-disable-line react-hooks/exhaustive-deps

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
  // Plekken uit de kaartpunten (banken, winkels, altaren…), dichtstbijzijnde eerst als je een startpunt hebt
  const placeHits = (q) => {
    const icons = pts.data?.icons || {};
    const out = new Map();
    for (const [k, x, y, p, mid, label] of pts.data?.points || []) {
      const name = label || icons[k]?.name;
      if (!name || !name.toLowerCase().includes(q)) continue;
      const d = from ? Math.hypot(x - from.x, y - from.y) : 0;
      const prev = out.get(name);
      if (!prev || d < prev.d) out.set(name, { name, kind: icons[k]?.name || '', x, y, plane: p, mapId: fixMid(mid), d });
    }
    return [...out.values()].sort((a, b) => (a.name.toLowerCase().startsWith(q) ? 0 : 1) - (b.name.toLowerCase().startsWith(q) ? 0 : 1) || a.d - b.d || a.name.localeCompare(b.name)).slice(0, 5);
  };
  const wantClues = game === 'rs3' && sq.trim().length >= 3;
  const clueData = useAsync(() => (wantClues ? rs3Data('clues') : Promise.resolve(null)), [wantClues]);
  const hits = useMemo(() => {
    const q = sq.trim().toLowerCase();
    if (q.length < 2) return null;
    const m = (s) => String(s).toLowerCase().includes(q);
    return {
      quests: questPts.filter((x) => m(x.title)).slice(0, 4),
      teles: teleList.filter((x) => m(x.name)).slice(0, 4),
      pins: pins.filter((x) => m(x.name) || m(x.note || '')).slice(0, 3),
      maps: basemaps.filter((b) => b.mapId !== mapId && m(mapName(b))).slice(0, 3),
      places: placeHits(q),
      clues: clueData.data && q.length >= 3 ? searchClues(clueData.data.clues, q).filter((c) => c.x != null).slice(0, 3) : [],
    };
  }, [sq, questPts, teleList, pins, basemaps, mapId, pts.data, clueData.data]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const hasCat = useMemo(() => {
    const h = {};
    for (const [k] of pts.data?.points || []) h[catOf(k)] = true;
    return h;
  }, [pts.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = { none: 0, started: 0, done: 0 };
  here.forEach((q) => { counts[q.st] = (counts[q.st] || 0) + 1; });
  const layerCount = (k) => (k === 'quest' ? here.length : k === 'tele' ? teleList.filter((t) => sameMap(t)).length : k === 'pins' ? pins.length : ptCounts[k] || 0);
  const shownLayers = LAYERS.filter((l) => !l.pts || hasCat[l.k]);

  const copy = (x, y) => {
    const c = x != null ? { lng: x, lat: y } : mapRef.current?.getCenter();
    if (!c) return;
    navigator.clipboard?.writeText(`${Math.floor(c.lng)},${Math.floor(c.lat)},${plane}`);
    toast('Coördinaat gekopieerd', 'ok');
  };

  // De kaart vult precies de ruimte onder de navigatie, hoe hoog die ook is
  useEffect(() => {
    const nav = v3 && document.querySelector('.v3-nav');
    if (!nav || !wrapRef.current) return undefined;
    const set = () => { wrapRef.current?.style.setProperty('--navh', `${nav.offsetHeight}px`); mapRef.current?.invalidateSize(); };
    const ro = new ResizeObserver(set);
    ro.observe(nav); set();
    return () => ro.disconnect();
  }, [v3]);
  const boxes = !v3 || lens === 'all';
  const offSurface = !!plane || (mapId != null && mapId !== WORLD && mapId !== SURFACE[game]);
  return (
    <div className={v3 ? 'page tk-page' : 'page'}>
      {v3 ? <h1 className="sr-only">Map</h1> : <PageHead
        eyebrow={<><span>{cfg.label}</span><span className="dim">tegels van de wiki, altijd de nieuwste versie</span></>}
        title="Wereldkaart"
        sub="Rechtsklik ergens voor de snelste weg erheen. Elke “Toon op kaart” in tick. opent hier."
        right={(
          <div className="row" style={{ gap: 8 }}>
            {(target || query.route) && <a className="btn sm" href="#/map"><Icon name="x" size={13} /> Wissen</a>}
            <button className="btn sm" onClick={() => setFull(true)}><Icon name="expand" size={13} /> Volledig scherm</button>
          </div>
        )}
      />}
      {meta.error && <div className="card"><ErrorBox error={meta.error} onRetry={meta.reload} /></div>}
      <div ref={wrapRef} className={`tk-mapwrap rise ${v3 ? 'tk-v3' : ''} ${offSurface ? 'under' : ''} ${full ? 'tk-full' : ''} ${howTo ? 'has-how' : ''}`}>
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
                  {!!hits.places.length && <span className="tk-rhead">Plekken</span>}
                  {hits.places.map((p) => <button key={'pl' + p.name} onClick={() => { setSq(''); goTo({ ...p, label: p.name }); }}><span>{p.name}</span><em className="dim">{p.kind}</em></button>)}
                  {!!hits.clues.length && <span className="tk-rhead">Clues</span>}
                  {hits.clues.map((c, i) => <button key={'c' + i} onClick={() => { setSq(''); goTo({ x: c.x, y: c.y, plane: c.p || 0, mapId: c.m ?? -1, label: c.so || c.c }); }}><span className="ellipsis">{c.c}</span><em className="dim">{c.ty}</em></button>)}
                  {!!hits.pins.length && <span className="tk-rhead">Mijn pins</span>}
                  {hits.pins.map((p) => <button key={'p' + p.id} onClick={() => { setSq(''); goTo({ ...p, label: p.name }); }}><span>{p.name}</span><em className="dim">pin</em></button>)}
                  {!!hits.maps.length && <span className="tk-rhead">Kaarten</span>}
                  {hits.maps.map((b) => <button key={'m' + b.mapId} onClick={() => { setSq(''); setMapId(b.mapId); setPlane(0); }}><span>{mapName(b)}</span><em className="dim">kaart</em></button>)}
                  {!!wikiHits.length && <span className="tk-rhead">Op de wiki</span>}
                  {wikiHits.map((w) => <button key={'w' + w.title} onClick={() => pickWiki(w.title)}><span>{w.title}</span><em className="dim">zoek plek</em></button>)}
                  {!hits.quests.length && !hits.teles.length && !hits.clues.length && !hits.places.length && !hits.pins.length && !hits.maps.length && !wikiHits.length && <span className="small dim" style={{ padding: 8 }}>{sq.trim().length >= 3 ? 'Zoeken op de wiki…' : 'Typ verder…'}</span>}
                </div>
              )}

              {(boxes || offSurface) && <div className="tk-mapbox col" style={{ gap: 8 }}>
                <button className="tk-mappick row between" onClick={() => setPickOpen((v) => !v)} aria-expanded={pickOpen}>
                  <span className="col" style={{ gap: 0, minWidth: 0 }}><span className="small dim">Map</span><b className="ellipsis">{mapName(current) || '…'}</b></span>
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
                {!boxes && <button type="button" className="btn sm" onClick={() => { setMapId(game === 'rs3' ? SURFACE.rs3 : basemaps.some((b) => b.mapId === WORLD) ? WORLD : SURFACE[game]); setPlane(0); setHowTo(null); if (target) navigate('#/map'); }}>{mapId === SURFACE[game] || mapId === WORLD ? 'Terug naar de begane grond' : 'Terug naar de oppervlakte'}</button>}
              </div>}

              {boxes && <div className="tk-mapbox col" style={{ gap: 2 }}>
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
                {pts.loading && !pts.data && <span className="small dim" style={{ padding: '6px 8px 0' }}>Plekken laden van de wiki…</span>}
                {pts.error && (
                  <div className="tk-warn row between" role="status">
                    <span className="small">De wiki is niet bereikbaar, dus banken, winkels en andere plekken ontbreken nu.</span>
                    <button className="btn sm" onClick={pts.reload}>Opnieuw</button>
                  </div>
                )}
                <div className="row between small" style={{ padding: '8px 8px 0' }}><span className="dim">Minikaart</span><Toggle on={on.mini} onChange={(v) => setPref('mini', v)} label="Minikaart" /></div>
              </div>}

              {game === 'rs3' && lodes.length > 0 && (boxes || lens === 'travel') && (
                <div className="tk-mapbox col" style={{ gap: 6 }}>
                  <div className="row between">
                    <span className="tk-boxhead" style={{ padding: 0 }}>Mijn lodestones</span>
                    <a className="btn sm ghost" href={href('lodestones')}>Welke kan ik halen?</a><button className="btn sm ghost" onClick={() => setLodeEdit((v) => !v)} aria-expanded={lodeEdit}>{lodeEdit ? 'Klaar' : 'Aanpassen'}</button>
                  </div>
                  <span className="small dim">{myLodes ? `${lodes.filter((l) => lodeSet.has(l.id)).length} van ${lodes.length} vrijgespeeld. Advies gebruikt alleen deze.` : `tick. gaat nu uit van alle ${lodes.length}. Vink aan welke je hebt voor eerlijk advies.`}</span>
                  {lodeEdit && (
                    <>
                      <div className="row wrap" style={{ gap: 6 }}>
                        <button className="chip" onClick={() => setLodes(lodes.map((l) => l.id))}>Alles</button>
                        <button className="chip" onClick={() => setLodes([])}>Niets</button>
                      </div>
                      <div className="tk-lodes">
                        {lodes.map((l) => {
                          const has = !myLodes || lodeSet.has(l.id);
                          return (
                            <button key={l.id} className={`tk-lode ${has ? 'on' : ''}`} aria-pressed={has} disabled={autoLode(l.id, lodeAch)} title={autoLode(l.id, lodeAch) ? 'Uit je achievements' : undefined}
                              onClick={() => { const cur = myLodes || lodes.map((x) => x.id); setLodes(has ? cur.filter((id) => id !== l.id) : [...cur, l.id]); }}>
                              <i aria-hidden="true">{has ? '✓' : ''}</i>{l.name.replace(/ lodestone$/i, '')}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}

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

              {on.pins && (boxes || (lens === 'you' && pins.length > 0)) && (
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

            {v3 && (
              <>
                <div className="tk-lens" role="group" aria-label="Wat wil je zien?">
                  {lensesOf(game).map(([k, l]) => <button key={k} type="button" className={lens === k ? 'on' : ''} aria-pressed={lens === k} onClick={() => setLens(k)}>{l}</button>)}
                </div>
                {!howTo && !query.route && <MapLens lens={lens} you={youList} quests={questList} bosses={bossList} go={goTo}
                  loading={player.loading || starts.loading || qd.loading || spots.loading || osrsRoute.loading}
                  tele={{ known: !rs3 || !!myLodes, total: teleList.length, have: teleList.filter((t) => checkReq(t, reqCtx).status !== 'locked').length }}
                  skilling={{ skill, setSkill: (x) => { setSkillPick(x); setResPick(null); }, page: resource, setPage: (pg) => setResPick({ skill, page: pg }), list: skillList, under: spots.data?.skills?.[skill]?.[resource]?.under || 0 }} />}
              </>
            )}

            {howTo && (
              <aside className="tk-how" aria-label="Hoe kom ik hier?">
                <div className="row between"><span className="tk-how-eyebrow">{nearest ? `Dichtstbijzijnde ${nearest === 'bank' ? 'bank' : 'altaar'}` : 'Hoe kom ik hier?'}</span><button className="btn sm icon ghost" onClick={() => { setHowTo(null); setNearest(null); layers.current.how?.clearLayers(); }} aria-label="Sluiten"><Icon name="x" size={14} /></button></div>
                {v3 && howTo.card?.img && <img className={`tk-how-img ${howTo.card.boss ? 'boss' : ''}`} src={howTo.card.img} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                <span className="tk-how-title">{nearest ? `Vanaf ${howTo.label || 'deze plek'}` : howTo.label || 'Deze plek'}</span>
                {v3 && howTo.card && <span className="muted">{howTo.card.sub}{howTo.plane && (!(howTo.mapId > 0) || howTo.mapId === SURFACE[game]) ? `. Start op verdieping ${howTo.plane}` : ''}.</span>}
                {v3 && !howTo.card?.way && rs3 && islandAt(howTo) && <span>{islandAt(howTo).text}.</span>}
                {v3 && howTo.card?.way && <span>{howTo.card.way}.</span>}
                {v3 && howTo.card?.to && <div><a className="btn primary" href={howTo.card.to}>{howTo.card.btn}</a></div>}
                <div className="tk-from row between">
                  <span className="small"><span className="dim">Vanaf: </span>{from ? <b>{from.label || 'mijn plek'}</b> : <b>waar je ook bent</b>}{from && <span className="dim"> (+ teleports)</span>}</span>
                  {from ? <button className="btn sm ghost" onClick={() => setFrom(null)}>Wissen</button> : <span className="small dim">rechtsklik → Ik sta hier</span>}
                </div>
                {useRoute && (
                  <div className="row wrap" style={{ gap: 6 }}>
                    <select className="input" style={{ height: 32, width: 'auto', fontSize: 12.5 }} value={on.spellbook} onChange={(e) => setPref('spellbook', e.target.value)} aria-label="Spellbook">
                      {SPELLBOOKS.map(([k, l]) => <option key={k} value={k}>{l} spellbook</option>)}
                    </select>
                    <button className={`chip ${on.items ? 'on' : ''}`} onClick={() => setPref('items', !on.items)} aria-pressed={on.items}>Voorwerpen mee</button>
                    {!nearest && <button className="chip" onClick={() => setNearest('bank')}>Dichtstbijzijnde bank</button>}
                    {!nearest && <button className="chip" onClick={() => setNearest('altar')}>Altaar</button>}
                    {nearest && <button className="chip" onClick={() => setNearest(null)}>Terug</button>}
                  </div>
                )}

                {routeMode ? (
                  <>
                    {rt.loading && <div className="col" style={{ gap: 6 }}><Skel h={46} /><span className="small dim">Route uitrekenen langs muren, deuren en trappen…</span></div>}
                    {!rt.loading && !rt.options.length && <span className="small muted">Geen route gevonden met wat jij hebt vrijgespeeld. Zet "Voorwerpen mee" aan of kies een startpunt.</span>}
                    {rt.options.length > 1 && (
                      <div className="seg" role="group" aria-label="Kies een route">
                        {rt.options.map((o, i) => <button key={o.label} className={i === sel ? 'on' : ''} onClick={() => setSel(i)}>{o.label.replace('Vanaf je plek, zonder teleport', 'Zonder teleport').replace('Zonder teleport-voorwerpen', 'Zonder voorwerpen').replace('Snelste route', 'Snelst')} · {fmtSecs(o.secs)}</button>)}
                      </div>
                    )}
                    {rt.options[sel] && (
                      <div className="col" style={{ gap: 6 }}>
                        <div className="row between"><span className="small dim">{rt.options[sel].label}</span><span className="num tk-opt-time">{fmtSecs(rt.options[sel].secs)}</span></div>
                        <ol className="tk-steps">
                          {rt.options[sel].steps.map((st, i) => (
                            <li key={i} className={`tk-step ${st.kind}`}>
                              <span className="tk-step-ic" aria-hidden="true"><Icon name={STEP_ICON[st.kind] || 'route'} size={13} /></span>
                              <span className="col" style={{ gap: 0, flex: 1, minWidth: 0 }}>
                                <span>{st.kind === 'walk' ? `Loop ${st.length} ${st.length === 1 ? 'tegel' : 'tegels'}` : st.name || 'Verder'}</span>
                                {st.kind !== 'walk' && (st.req?.skills?.length || st.req?.quests?.length) ? <span className="small dim">Vereist: {[...(st.req.skills || []).map((x) => `${x.level} ${x.skill}`), ...(st.req.quests || [])].join(', ')}</span> : null}
                                {st.kind === 'item' && st.req?.items ? <span className="small dim">voorwerp nodig</span> : null}
                              </span>
                              <span className="small mono dim">{st.secs ? fmtSecs(st.secs) : ''}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {game === 'rs3' && (
                      <div className="row wrap" style={{ gap: 6 }}>
                        <button className={`chip ${on.items ? 'on' : ''}`} onClick={() => setPref('items', !on.items)} aria-pressed={on.items}>Voorwerpen mee</button>
                        <span className="small dim">{on.items ? 'sieraden en scrolls tellen mee' : 'alleen lodestones en lopen'}</span>
                      </div>
                    )}
                    {!teleList.length && <Skel h={60} />}
                    {rt?.error && <span className="small down">Routeplanner niet beschikbaar ({rt.error}); dit is een schatting.</span>}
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
                    {!!near.length && (
                      <div className="col" style={{ gap: 4 }}>
                        <span className="tk-rhead" style={{ padding: 0 }}>In de buurt</span>
                        {near.map((n) => (
                          <button key={n.cat} className="tk-near" onClick={() => goTo({ x: n.x, y: n.y, plane: n.plane, mapId: n.mapId, label: n.name })}>
                            <i style={{ background: n.color }} aria-hidden="true" />
                            <span className="col" style={{ gap: 0, flex: 1, minWidth: 0 }}><span className="small dim">{n.label}</span><b>{n.name}</b></span>
                            <span className="small mono dim">{n.dist} tegels</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
                <div className="row wrap" style={{ gap: 8 }}>
                  <button className="btn sm primary" onClick={() => addPin(howTo)}><Icon name="plus" size={13} /> Pin hier</button>
                  <button className="btn sm" onClick={() => { handlers.current.from(howTo); }}>Ik sta hier</button>
                  <button className="btn sm ghost" onClick={() => copy(howTo.x, howTo.y)}>Kopieer coördinaat</button>
                </div>
                <span className="small dim">{routeMode
                  ? <>Echte route langs muren, deuren, trappen, shortcuts, boten en teleports.{rt?.questsKnown === false ? ' Quest-eisen worden meegenomen zodra WikiSync je quests kent.' : ''} Verbindingen die afhangen van iets wat tick. niet kan zien (zoals diaries) worden overgeslagen.</>
                  : <>Tijd = teleport + rennen (schatting op afstand).{!hasQuests && game === 'osrs' ? ' Quest-eisen worden gecontroleerd zodra WikiSync je quests kent.' : ''}</>}</span>
              </aside>
            )}

            {menu && (
              <div className="tk-menu" style={{ left: menu.px, top: menu.py }} role="menu">
                <span className="small dim mono" style={{ padding: '4px 8px' }}>{menu.x}, {menu.y}</span>
                <button role="menuitem" onClick={() => { setHowTo({ x: menu.x, y: menu.y, plane, mapId: mapId === WORLD || mapId === SURFACE[game] ? -1 : mapId }); setSel(0); setMenu(null); }}>Hoe kom ik hier?</button>
                <button role="menuitem" onClick={() => { setFrom({ x: menu.x, y: menu.y, plane, mapId: mapId === WORLD || mapId === SURFACE[game] ? -1 : mapId, label: 'Mijn plek' }); setMenu(null); toast('Startpunt gezet: routes rekenen nu ook vanaf hier', 'ok'); }}>Ik sta hier</button>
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
