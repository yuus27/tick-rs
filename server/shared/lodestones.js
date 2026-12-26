// RS3-lodestones: welke je hebt en hoe je aan de rest komt.
// Elke lodestone heeft een achievement ("Activate the lodestone in ..."). Met WikiSync ziet tick. dus zelf welke je hebt.
// Gecontroleerd op de RuneScape Wiki (Lodestone Network en de pagina per lodestone), december 2026.
const ACH = {
  lode_al_kharid: 1951, lode_ashdale: 1952, lode_burthorpe: 1953, lode_draynor: 1954, lode_edgeville: 1955, lode_falador: 1956, lode_lumbridge: 1957, lode_port_sarim: 1958,
  lode_taverley: 1959, lode_varrock: 1960, lode_anachronia: 1961, lode_ardougne: 1962, lode_bandit_camp: 1963, lode_canifis: 1964, lode_catherby: 1965, lode_eagles_peak: 1966,
  lode_fremennik_province: 1967, lode_karamja: 1968, lode_lunar_isle: 1969, lode_menaphos: 1970, lode_ooglog: 1971, lode_prifddinas: 1972, lode_seers_village: 1973, lode_tirannwn: 1974,
  lode_wilderness_crater: 1975, lode_yanille: 1976, lode_fort_forinthry: 3261, lode_city_of_um: 3328, lode_wendlewick: 4918,
};
// saved = zelf afgevinkt (array of null). Geeft een array met id's, of null als tick. het echt niet weet (dan tellen ze allemaal).
export function lodesOf(saved, achIds) {
  const got = new Set(achIds || []), auto = Object.keys(ACH).filter((k) => got.has(ACH[k]));
  if (!auto.length) return Array.isArray(saved) ? saved : null;
  return [...new Set([...auto, ...(Array.isArray(saved) ? saved : [])])];
}
export const autoLode = (id, achIds) => !!ACH[id] && (achIds || []).includes(ACH[id]);

// q = quest die je nodig hebt, part = begonnen is genoeg, how = als lopen vanaf je dichtstbijzijnde lodestone niet het hele verhaal is
const WAY = {
  lode_lunar_isle: { q: 'Lunar Diplomacy' }, lode_bandit_camp: { q: 'Desert Treasure' }, lode_prifddinas: { q: "Plague's End" }, lode_wendlewick: { q: 'Visions of Havenhythe', how: 'Staat ten noorden van de vuurtoren in Wendlewick, op Havenhythe' },
  lode_catherby: { note: 'Je loopt over White Wolf Mountain, of na Fishing Contest door de tunnel eronder' },
  lode_tirannwn: { q: 'Regicide', part: true }, lode_menaphos: { q: 'The Jack of Spades', part: true }, lode_city_of_um: { q: 'Necromancy!', part: true, how: 'Neem de Underworld portal, net ten noorden van de Draynor lodestone' },
  lode_fort_forinthry: { q: 'New Foundations', how: 'Je bouwt hem zelf met 10 limestone bricks' }, lode_canifis: { q: 'Priest in Peril', how: 'Loop vanaf Varrock naar het oosten, door de Temple of Paterdomus' },
  lode_ashdale: { how: 'Praat in Port Sarim met Gudrik, hij brengt je erheen' }, lode_karamja: { how: 'Vaar vanaf Port Sarim of Ardougne en loop naar de Brimhaven Dungeon' },
  lode_anachronia: { how: 'Je bouwt hem in het base camp met 150 stone en 150 clay, na de eerste Town Hall' }, lode_wilderness_crater: { how: 'Ligt in level 15 Wilderness, dus neem niets kostbaars mee' },
};
const short = (l) => l.name.replace(/ lodestone$/i, '');
// Alle lodestones met: heb je hem, kun je hem nu halen, en hoe. questOf(q) → done | started | none | null (onbekend)
export function lodePlan(lodes, have, questOf = () => null) {
  const set = new Set(have || []), mine = lodes.filter((l) => set.has(l.id) && !(l.mapId > 0));
  return lodes.map((l) => {
    const w = WAY[l.id] || {}, st = w.q ? questOf(w.q) : 'done';
    const ok = st == null ? null : st === 'done' || (!!w.part && st === 'started');
    const near = w.how || l.mapId > 0 ? null : mine.map((m) => ({ m, d: Math.round(Math.hypot(m.x - l.x, m.y - l.y)) })).sort((a, b) => a.d - b.d)[0] || null;
    return { l, name: short(l), have: set.has(l.id), quest: w.q || null, part: !!w.part, ok, how: w.how || '', note: w.note || '', near: near && { l: near.m, name: short(near.m), dist: near.d } };
  }).sort((a, b) => (a.ok === false) - (b.ok === false) || (a.near?.dist ?? 9999) - (b.near?.dist ?? 9999));
}
