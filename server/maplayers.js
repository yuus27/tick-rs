// Kaartlagen voor de wereldkaart:
//  /api/:game/teleports  teleports met hun eisen (meegeleverd in data/teleports)
//  /api/:game/mappoints  klikbare punten: banken, altaren, transport, skilling, dungeons… (OSRS: de icoon-data
//                        van de wiki-kaart; RS3: coördinaten uit de wiki-infoboxen, zie rs3points.js)
//  /api/:game/locate     de plek op de kaart van een wiki-pagina (voor "Toon op kaart" overal in tick.)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fetchRs3Points, RS3_ICONS, RS3_LAYER } from './rs3points.js';

const OSRS_ICONS = 'https://maps.runescape.wiki/osrs/data/iconLists/MainIcons.json';
const OSRS_ICON_LOC = 'https://maps.runescape.wiki/osrs/data/overlayMaps/MainMapIconLoc.json';

// Wiki-icoon → laag in tick.
export const ICON_LAYER = {
  bank: 'bank', grand_exchange: 'bank',
  altar: 'altar',
  transportation: 'transport', 'agility_short-cut': 'transport', dungeon_link: 'transport', map_link: 'transport', house_portal: 'transport',
  mining_site: 'skill', fishing_spot: 'skill', rare_trees: 'skill', farming_patch: 'skill', hunter_training: 'skill', agility_training: 'skill',
  woodcutting_stump: 'skill', anvil: 'skill', furnace: 'skill', cooking_range: 'skill', spinning_wheel: 'skill', loom: 'skill', potters_wheel: 'skill',
  sawmill: 'skill', tannery: 'skill', water_source: 'skill',
  dungeon: 'dungeon', minigame: 'dungeon', raids_lobby: 'dungeon', slayer_master: 'dungeon',
};

export function setupMapLayers({ app, wrap, UpstreamError, ROOT, fetchCached, wikiApi }) {
  let rs3Memo = null;
  const bundled = new Map();
  const readBundled = async (file) => {
    if (!bundled.has(file)) {
      try { bundled.set(file, JSON.parse(await fs.readFile(path.join(ROOT, 'data', 'teleports', file), 'utf8'))); } catch { bundled.set(file, null); }
    }
    return bundled.get(file);
  };
  const gameOk = (req) => {
    const g = req.params.game;
    if (g !== 'osrs' && g !== 'rs3') throw new UpstreamError(404, 'Onbekende game');
    return g;
  };

  app.get('/api/:game/teleports', wrap(async (req, res) => {
    const g = gameOk(req);
    const d = await readBundled(`${g}.json`);
    if (!d) throw new UpstreamError(500, 'Teleport-data ontbreekt');
    res.json(d);
  }));

  app.get('/api/:game/mappoints', wrap(async (req, res) => {
    const g = gameOk(req);
    const points = [];
    const icons = {};
    if (g === 'osrs') {
      const [list, loc] = await Promise.all([fetchCached(OSRS_ICONS, 24 * 3600e3), fetchCached(OSRS_ICON_LOC, 24 * 3600e3)]);
      const folder = list?.folder || 'https://maps.runescape.wiki/osrs/images/';
      // Alle icoontjes die al op de kaart staan (winkels, banken, vispekken…), zodat ze klikbaar worden
      for (const [k, v] of Object.entries(list?.icons || {})) {
        if (/^you_are_here|IconNotFound/.test(k)) continue;
        const link = String(v['wiki-link'] || '');
        icons[k] = { name: v.name || k, url: folder + v.filename, wiki: link ? decodeURIComponent(link.split('/w/').pop()).replace(/_/g, ' ') : null };
      }
      for (const f of loc?.features || []) {
        const k = f?.properties?.icon;
        const c = f?.geometry?.coordinates;
        if (!icons[k] || !Array.isArray(c)) continue;
        points.push([k, c[0], c[1], c[2] || 0, f.properties.mapID ?? 0]);
      }
      const tr = await readBundled('osrs-transport.json');
      for (const [label, x, y, p] of tr?.points || []) points.push(['transport_rl', x, y, p, 0, label]);
      icons.transport_rl = { name: 'Vervoer', url: null };
    } else {
      // RS3: punten uit de coördinaten op de wiki (banken, winkels, altaren, mijnen, teleport-bestemmingen…)
      if (!rs3Memo || rs3Memo.exp < Date.now()) {
        rs3Memo = { exp: Date.now() + 6 * 3600e3, data: fetchRs3Points({ fetchCached, api: wikiApi.rs3 }) };
        rs3Memo.data.catch(() => { rs3Memo = null; });
      }
      const r = await rs3Memo.data;
      if (r.partial) rs3Memo.exp = Math.min(rs3Memo.exp, Date.now() + 5 * 60e3);
      points.push(...r.points);
      for (const [k, name] of Object.entries(RS3_ICONS)) icons[k] = { name, url: null };
    }
    // Winkels (OSRS: alle winkel-icoontjes van de wiki; RS3: rs3_shop)
    const layers = { ...ICON_LAYER, ...RS3_LAYER };
    for (const [k, v] of Object.entries(icons)) if (!layers[k] && /shop|store|stall|merchant|market/i.test(k + ' ' + v.name)) layers[k] = 'shop';
    res.json({ icons, layers, points, source: g === 'osrs' ? 'RuneScape Wiki-kaart (Weird Gloop) en RuneLite' : 'RuneScape Wiki (coördinaten uit de infoboxen)' });
  }));

  // Coördinaten uit wikitekst: LocLine "x:3222,y:3218", {{Map|3222,3218|plane=1}}, {{Map|x=..|y=..}}, "|map = x,y"
  const locMemo = new Map();
  app.get('/api/:game/locate', wrap(async (req, res) => {
    const g = gameOk(req);
    const page = String(req.query.page || '').trim().slice(0, 200);
    if (!page) throw new UpstreamError(400, 'Geen pagina');
    const key = g + ':' + page.toLowerCase();
    const memo = locMemo.get(key);
    if (memo && memo.exp > Date.now()) return res.json(memo.data);
    const api = wikiApi[g];
    let found = null;
    if (g === 'rs3') {
      const q = `bucket('coordinates').select('x','y','plane','mapid').where('page_name','${page.replace(/\\/g, '').replace(/'/g, "\\'")}').limit(1).run()`;
      try {
        const b = await fetchCached(`${api}?action=bucket&format=json&query=${encodeURIComponent(q)}`, 24 * 3600e3);
        const r = b?.bucket?.[0];
        if (r && r.x != null && r.y != null) found = { x: +r.x, y: +r.y, plane: +(r.plane || 0), mapId: r.mapid != null ? +r.mapid : -1 };
      } catch { /* val terug op de wikitekst */ }
    }
    let title = page;
    if (!found) {
      const j = await fetchCached(`${api}?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(page)}`, 6 * 3600e3);
      const p = j?.query?.pages?.[0];
      title = p?.title || page;
      found = parseCoords(p?.revisions?.[0]?.slots?.main?.content || '');
    }
    const data = found ? { page: title, ...found } : { page: title, missing: true };
    locMemo.set(key, { exp: Date.now() + 6 * 3600e3, data });
    res.json(data);
  }));
}

export function parseCoords(wt) {
  if (!wt) return null;
  const plane = (s) => +(s.match(/\bplane\s*=\s*(\d)/i)?.[1] || s.match(/\|\s*plane\s*:\s*(\d)/i)?.[1] || 0);
  const mapId = (s) => { const m = s.match(/\bmapid\s*=\s*(-?\d+)/i); return m ? +m[1] : -1; };
  // 1. LocLine / ObjectLocLine (OSRS): "x:3222,y:3218"
  let m = wt.match(/\{\{\s*(?:Obj(?:ect)?)?LocLine[^}]*?\bx:(\d+),\s*y:(\d+)[^}]*\}\}/i) || wt.match(/\bx:(\d{3,4}),\s*y:(\d{3,5})/);
  if (m) {
    const blk = m[0];
    return { x: +m[1], y: +m[2], plane: plane(blk), mapId: mapId(blk) };
  }
  // 2. {{Map|...}}
  for (const t of wt.matchAll(/\{\{\s*Map\s*\|([^}]*)\}\}/gi)) {
    const body = t[1];
    const kv = Object.fromEntries([...body.matchAll(/(\w+)\s*=\s*(-?\d+)/g)].map((a) => [a[1].toLowerCase(), +a[2]]));
    if (kv.x != null && kv.y != null) return { x: kv.x, y: kv.y, plane: kv.plane ?? 0, mapId: kv.mapid ?? -1 };
    const pair = body.match(/(?:^|\|)\s*(\d{3,4})\s*,\s*(\d{3,5})/);
    if (pair) return { x: +pair[1], y: +pair[2], plane: plane(body), mapId: mapId(body) };
  }
  // 3. "|map = 3222,3218" of "|startmap = ..."
  m = wt.match(/\|\s*(?:start)?map\s*=\s*(\d{3,4})\s*,\s*(\d{3,5})(?:\s*,\s*(\d))?/i);
  if (m) return { x: +m[1], y: +m[2], plane: +(m[3] || 0), mapId: -1 };
  return null;
}
