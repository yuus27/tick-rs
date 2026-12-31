// OSRS-clues: van de clue-pagina's op de wiki (sjabloon Clue info) naar dezelfde vorm als de RS3-clues:
// { d: tier, ty: soort, ti: titel, c: wat er staat, lo: waar en wat, x, y, m, p, tv: reizen, rq: nodig, an: antwoord, qs: vraag, fi: wie je verslaat, em: emotes, eq: items, im: kaartplaatje }
const TYPES = [['anagram', 'anagram'], ['cryptic', 'cryptic'], ['coordinate', 'coordinate'], ['emote', 'emote'], ['map clue', 'map'], ['cipher', 'cipher'], ['music', 'music'], ['hot and cold', 'hot']];
// Op de meeste kaart-pagina's ontbreekt het plaatje; dit is hoe het bestand op de wiki heet
const MAPS = {
  "Behind the Chemist's house in Rimmington": 'Chemist house', 'Between Seers\' Village and Rellekka': 'North Seers', Miscellania: 'Miscellania', 'Mort Myre Swamp': 'Mort Myre', 'North of the Tower of Life': 'Tower of Life', 'At the entrance to the Ourania Cave': 'Lava chaos altar',
  'South-east of the Lighthouse': 'Lighthouse peninsula', "The crate in McGrubor's Wood": 'McGrubors', 'The crate west of the Clock Tower': 'Clocktower', 'West of the Crafting Guild': 'hobgoblin peninsula',
  'A crate in the Lumber Yard': 'Lumberyard', "In a crate at the Dark Warriors' Fortress": "Dark Warriors' Fortress", 'In a crate by the stairs to the Observatory Dungeon': 'observatory', 'In the western section of West Ardougne': 'West Ardougne', "South of the Legends' Guild": 'Picnic tables', 'South-east of the Wilderness Agility Course': 'small volcanoes', 'Yanille anvils': 'Yanille anvil',
  'At the Soul Altar': 'Soul Altar', 'East of Burgh de Rott': 'Burgh de Rott furnace', 'In the Mogre Camp': 'Mogre Camp', 'South-west of Tree Gnome Village': 'Castle Wars', 'The crate in south-western Ape Atoll': 'ape atoll shack', 'Zul-Andra': 'Zul-Andra',
};
export function plainWiki(s) {
  let t = String(s || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[\s\S]*?(?:\/>|<\/ref>)/g, '').replace(/\[\[File:[^\]]*\]\]/gi, '').replace(/\{\{Fairycode\|([^}|]*)[^}]*\}\}/gi, (_, c) => c.toUpperCase()).replace(/\{\{FloorNumber\|uk=(\d+)[^}]*\}\}/gi, 'floor $1');
  for (let i = 0; i < 3; i++) t = t.replace(/\{\{[^{}]*\}\}/g, '');
  return t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/'{2,}/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
}
// Het sjabloon Clue info, met geneste accolades en links heel gelaten
function fields(text) {
  const i = text.search(/\{\{Clue info/i); if (i < 0) return null;
  const out = {}; let depth = 0, link = 0, cur = '', key = null;
  const push = () => { if (key == null) { key = ''; return; } const m = cur.match(/^\s*([\w ]+?)\s*=([\s\S]*)$/); if (m) out[m[1].toLowerCase()] = m[2].trim(); };
  for (let k = i + 2; k < text.length; k++) {
    const two = text.slice(k, k + 2);
    if (two === '{{') { depth++; cur += two; k++; continue; }
    if (two === '}}') { if (!depth) { push(); break; } depth--; cur += two; k++; continue; }
    if (two === '[[') link++; else if (two === ']]') link = Math.max(0, link - 1);
    if (text[k] === '|' && !depth && !link) { push(); cur = ''; continue; }
    cur += text[k];
  }
  return out;
}
const one = (s) => s.replace(/\s*\n+\s*/g, ' ').trim();
export function compactOldClue(title, text) {
  const m = /^Clue scroll \((beginner|easy|medium|hard|elite|master)\) - (.+)$/.exec(title);
  if (!m || !text || /^\s*#REDIRECT/i.test(text) || /Twisted League/i.test(title) || /unobtainable/i.test(text.slice(0, Math.max(0, text.search(/\{\{Clue info/i))) || (text.search(/\{\{Clue info/i) < 0 ? text : ''))) return null;
  const f = fields(text); if (!f) return null;
  const head = text.slice(0, text.search(/\{\{Clue info/i)), kind = (head.match(/is an? (?:possible )?\[\[([^\]]*)\]\]/i)?.[1] || '').toLowerCase(), ty = TYPES.find(([w]) => kind.includes(w))?.[1]; if (!ty) return null;
  const d = m[1], ti = m[2].replace(/\.$/, ''), said = plainWiki(f.text), i = said.indexOf('\n');
  const c = one((/reveals?/i.test(i < 0 ? '' : said.slice(0, i)) ? said.slice(i + 1) : said).replace(/^Th(?:e|is) \w+(?: clue)? reveals?[^:]*:?\s*/i, '').replace(/^(?:who|where|what) to \w+(?: to)?(?: next)?:\s*/i, '')) || ti;
  let note = plainWiki(f.notes); const an = note.match(/Answers?:\s*([^\n]+)/i)?.[1], qs = note.match(/Question:\s*([\s\S]*?)\s*(?:\n\s*)?Answers?:/i)?.[1], fi = note.match(/(?:^|\n)\s*Kill (?:an? |the )?([^\n.(]+)/i)?.[1];
  note = one(note.replace(/The clue (?:requires completion of|has) an? (?:challenge scroll|additional challenge)[^:\n]*:?/gi, '').replace(/Question:[\s\S]*?Answers?:[^\n]*/gi, '').replace(/(?:^|\n)\s*Kill (?:an? |the )?[^\n]*/gi, ''));
  const xy = String(f.map || '').match(/\{\{Map\|(?:[^}]*?\|)?\s*(?:x\s*=\s*)?(\d{3,5})\s*[,|]\s*(?:y\s*=\s*)?(\d{3,5})/i), map = String(f.map || '').match(/\{\{Map[^}]*\}\}/i)?.[0] || '';
  if (ty === 'hot') note = note.split(/(?<=\.)\s/)[0];
  const place = ty === 'emote' && f.location ? one(plainWiki(f.location)) : null, rq = one(plainWiki(f.items));
  const tr = text.match(/==\s*Transpor[a-z]*\s*==\s*([\s\S]*?)(?=\n==|$)/i)?.[1], tv = tr ? tr.split('\n').filter((l) => /^\*/.test(l)).map((l) => one(plainWiki(l.replace(/^\*+/, '')))).filter(Boolean).map((l) => `* ${l}`).join(' ') : '';
  const file = String(f.text + (f.notes || '')).match(/\[\[File:([^\]|]*)/i)?.[1]?.replace(/_/g, ' ').trim() || (MAPS[ti] ? `Map clue ${MAPS[ti]}.png` : null);
  const eq = [1, 2, 3, 4, 5, 6].map((n) => one(plainWiki(f[`equipment${n}`]))).filter(Boolean), em = [f.emote, f.emote2].map((e) => one(plainWiki(e))).filter(Boolean);
  const mid = Number(map.match(/mapID\s*=\s*(-?\d+)/i)?.[1] ?? -1), p = Number(map.match(/plane\s*=\s*(\d)/i)?.[1] || 0);
  return { d, ty, ti, c: ty === 'map' ? ti : c, lo: place || note || (ty === 'map' ? c : ti), ...(place && note ? { so: note } : {}), ...(xy ? { x: Number(xy[1]), y: Number(xy[2]), m: mid === 0 ? -1 : mid, p } : {}), ...(tv ? { tv } : {}), ...(rq ? { rq } : {}), ...(an ? { an: an.replace(/\s*\(.*$/, '').trim() } : {}), ...(qs ? { qs: one(qs) } : {}), ...(fi ? { fi: fi.trim() } : {}), ...(em.length ? { em } : {}), ...(eq.length ? { eq } : {}), ...(ty === 'map' && file ? { im: file } : {}) };
}
// Hot Cold: de lijst met plekken (alleen de beginner-lijst heeft plekken op de kaart)
export function hotSpots(text, d = 'beginner') {
  return String(text || '').split(/\n\|-/).map((row) => { const m = row.match(/\{\{Map\|\s*(\d{3,5})\s*,\s*(\d{3,5})/), lo = one(plainWiki(row.split('\n').find((l) => /^\|(?!-)/.test(l) && !/File:|\{\{Map/.test(l))?.slice(1))); return m && lo && !/^\{?\|/.test(lo) ? { d, ty: 'hot', ti: lo, c: 'Strange device', lo, x: Number(m[1]), y: Number(m[2]), m: -1, p: 0 } : null; }).filter(Boolean);
}
