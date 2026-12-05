// RS3-kaartpunten uit de RuneScape Wiki (Bucket:Coordinates), per wiki-categorie.
// De RS3-wiki publiceert geen lijst met kaart-icoontjes zoals OSRS, maar wel de coördinaten
// uit de infoboxen van banken, winkels, altaren, mijnen enzovoort. Die bundelen we hier tot punten
// in hetzelfde formaat als de OSRS-icoontjes: [sleutel, x, y, verdieping, mapId, naam, wikipagina].

const FIELDS = "'page_name','type','title','x','y','plane','mapid'";
const esc = (s) => String(s).replace(/\\/g, '').replace(/'/g, "\\'");
const cat = (c) => `'Category:${esc(c)}'`;
const pages = (list) => (list.length === 1 ? `{'page_name','${esc(list[0])}'}` : `bucket.Or(${list.map((p) => `{'page_name','${esc(p)}'}`).join(',')})`);

// key: punt-soort; where: bucket-voorwaarde; R: punten van dezelfde pagina binnen R tegels samenvoegen
export const RS3_SETS = [
  { key: 'rs3_bank', where: cat('Banks') },
  { key: 'rs3_bank', where: pages(['Bank chest', 'Bank deposit box', 'Grand Exchange clerk']), R: 6 },
  { key: 'rs3_altar', where: cat('Altars') },
  { key: 'rs3_rcaltar', where: cat('Runecrafting altars') },
  { key: 'rs3_shop', where: cat('Shops') },
  { key: 'rs3_mine', where: cat('Mines'), R: 10 },
  { key: 'rs3_fish', where: cat('Fishing spots'), R: 12 },
  { key: 'rs3_tree', where: cat('Trees'), R: 12 },
  { key: 'rs3_hunter', where: cat('Hunter areas'), R: 10 },
  { key: 'rs3_wisp', where: cat('Wisps'), R: 12 },
  { key: 'rs3_dig', where: cat('Dig sites'), R: 15 },
  { key: 'rs3_station', where: pages(['Anvil', 'Furnace', 'Range', 'Spinning wheel', 'Pottery oven', 'Loom', 'Well', 'Sawmill', 'Tannery', 'Cooking range (Lumbridge Castle)']), R: 4 },
  { key: 'rs3_dungeon', where: cat('Dungeons'), R: 20 },
  { key: 'rs3_minigame', where: cat('Minigames'), R: 20 },
  { key: 'rs3_guild', where: cat('Guilds'), R: 20 },
  { key: 'rs3_slayer', where: pages(['Slayer Masters']), label: 'Slayer master' },
  { key: 'rs3_transport', where: pages(['Obelisk (Wilderness)']) },
  { key: 'rs3_city', where: cat('Cities'), R: 30 },
  { key: 'rs3_tele', where: "bucket.Or({'type','teleport destination'},{'type','transport destination'})", tele: true },
];

// Werkstations krijgen een eigen naam per soort
const STATION = { Anvil: 'Aambeeld', Furnace: 'Oven (smelten)', Range: 'Fornuis', 'Cooking range (Lumbridge Castle)': 'Fornuis', 'Spinning wheel': 'Spinnewiel', 'Pottery oven': 'Pottenbakkersoven', Loom: 'Weefgetouw', Well: 'Waterbron', Sawmill: 'Zagerij', Tannery: 'Looierij' };

export const RS3_ICONS = {
  rs3_bank: 'Bank', rs3_altar: 'Altaar', rs3_rcaltar: 'Runecrafting-altaar', rs3_shop: 'Winkel', rs3_mine: 'Mijn',
  rs3_fish: 'Visplek', rs3_tree: 'Boom', rs3_hunter: 'Hunter-gebied', rs3_wisp: 'Divination-plek', rs3_dig: 'Opgraving',
  rs3_station: 'Werkplek', rs3_dungeon: 'Dungeon', rs3_minigame: 'Minigame', rs3_guild: 'Guild', rs3_slayer: 'Slayer master',
  rs3_transport: 'Vervoer', rs3_city: 'Stad', rs3_tele: 'Teleport-bestemming',
};

export const RS3_LAYER = {
  rs3_bank: 'bank', rs3_altar: 'altar', rs3_rcaltar: 'altar', rs3_shop: 'shop',
  rs3_mine: 'skill', rs3_fish: 'skill', rs3_tree: 'skill', rs3_hunter: 'skill', rs3_wisp: 'skill', rs3_dig: 'skill', rs3_station: 'skill',
  rs3_dungeon: 'dungeon', rs3_minigame: 'dungeon', rs3_guild: 'dungeon', rs3_slayer: 'dungeon',
  rs3_transport: 'transport', rs3_tele: 'transport',
};

// Verzamel-teleports zonder vaste plek (locators, outfits, capes) laten we weg
const TELE_SKIP = /locator|outfit|Locator\/|jewellery box|cape|hood|Max Guild|Skill portal|Portable|quiver|Grace of the elves|Hoardstalker/i;
const CHARGES = / \((?:c|\d+|t|u|i|e|uncharged|charged)\)$/;

export const stripWiki = (s) => String(s || '')
  .replace(/\[\[File:[^\]]*\]\]/g, '')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
  .replace(/'''?/g, '').replace(/<[^>]+>/g, ' ').replace(/&#58;/g, ':')
  .replace(/\s+/g, ' ').trim();

function rowsOf(list) {
  const out = [];
  for (const r of list) {
    const xs = Array.isArray(r.x) ? r.x : [r.x];
    const ys = Array.isArray(r.y) ? r.y : [r.y];
    for (let i = 0; i < Math.min(xs.length, ys.length); i++) {
      const x = Math.round(+xs[i]), y = Math.round(+ys[i]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || (x === 0 && y === 0)) continue; // 0,0 = geen echte plek
      out.push({ x, y, p: +r.plane || 0, m: r.mapid == null || r.mapid === '' ? -1 : +r.mapid, r });
    }
  }
  return out;
}

// Bouw de punten uit de ruwe bucket-rijen per set (los van het ophalen, zodat het testbaar is)
export function buildRs3Points(results) {
  const points = [];
  const seen = new Set();
  const push = (pt) => {
    const id = `${pt[0]}|${pt[1]},${pt[2]},${pt[3]}`;
    if (seen.has(id)) return;
    seen.add(id);
    points.push(pt);
  };
  for (const { set, rows } of results) {
    if (set.tele) {
      const byPos = new Map();
      for (const r of rows) {
        if (TELE_SKIP.test(r.page_name || '')) continue;
        for (const a of rowsOf([r])) {
          const k = `${a.x},${a.y},${a.p}`;
          const page = String(r.page_name).replace(CHARGES, '');
          const t = stripWiki(r.title);
          if (!byPos.has(k)) byPos.set(k, { ...a, names: [], page });
          byPos.get(k).names.push(page + (t ? ': ' + t : ''));
        }
      }
      for (const t of byPos.values()) push([set.key, t.x, t.y, t.p, t.m, [...new Set(t.names)].slice(0, 3).join(' · ').slice(0, 110), t.page]);
      continue;
    }
    // Per pagina clusteren
    const byPage = new Map();
    for (const r of rows) {
      const pg = r.page_name;
      if (!pg || /^List of /.test(pg)) continue;
      if (!byPage.has(pg)) byPage.set(pg, []);
      byPage.get(pg).push(r);
    }
    for (const [pg, list] of byPage) {
      const R = set.R || 0;
      const cl = [];
      for (const a of rowsOf(list)) {
        const c = cl.find((c) => c.p === a.p && c.m === a.m && Math.abs(c.x - a.x) <= R && Math.abs(c.y - a.y) <= R);
        if (!c) cl.push(a);
      }
      const label = set.label || STATION[pg] || pg;
      for (const c of cl) push([set.key, c.x, c.y, c.p, c.m, label, pg]);
    }
  }
  return points;
}

// Haal alle sets op via de bucket-API van de RS3-wiki (pagina's van 5000 rijen)
export async function fetchRs3Points({ fetchCached, api, ttlMs = 7 * 24 * 3600e3 }) {
  const getSet = async (set) => {
    const rows = [];
    for (let off = 0; off < 50000; off += 5000) {
      const q = `bucket('coordinates').select(${FIELDS}).where(${set.where}).limit(5000).offset(${off}).run()`;
      const j = await fetchCached(`${api}?action=bucket&format=json&query=${encodeURIComponent(q)}`, ttlMs);
      const b = Array.isArray(j?.bucket) ? j.bucket : [];
      rows.push(...b);
      if (b.length < 5000) break;
    }
    return { set, rows };
  };
  const settled = await Promise.allSettled(RS3_SETS.map(getSet));
  const ok = settled.filter((s) => s.status === 'fulfilled').map((s) => s.value);
  if (!ok.length) throw settled[0]?.reason || new Error('Geen RS3-kaartpunten');
  return { points: buildRs3Points(ok), partial: ok.length < RS3_SETS.length };
}
