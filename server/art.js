// Game-art voor het nieuwe ontwerp: een vaste lijst plaatjes van de RuneScape Wiki, één keer opgehaald en daarna van schijf.
//   GET /api/art/<sleutel>   (alleen sleutels uit deze lijst; nooit een vrije bestandsnaam)
import fs from 'node:fs/promises';
import path from 'node:path';
import { SKILL_PLACES } from './shared/skillplaces.js';
import { RS3_BOSSES } from './shared/rs3bosses.js';
import { BOSS_PLACES } from './shared/bossplaces.js';

const RS3 = 'https://runescape.wiki/images/', OSRS = 'https://oldschool.runescape.wiki/images/';
export const ART = {
  // Zonder account of levels: Lumbridge, waar iedereen begint. Anders de plek van je skill.
  'rs3-vandaag-start': [RS3, 'Lumbridge.png'], 'rs3-geld': [RS3, 'Grand_Exchange_(Varrock).png'], 'rs3-avontuur': [RS3, "War's_Retreat.png"], 'rs3-skills': [RS3, 'Max_Guild.png'],
  'osrs-vandaag': [OSRS, 'Prifddinas.png'], 'osrs-geld': [OSRS, 'Grand_Exchange.png'], 'osrs-avontuur': [OSRS, 'Darkmeyer.png'], 'osrs-skills': [OSRS, 'Farming_Guild.png'],
  'osrs-held': [OSRS, 'TzKal-Zuk.png'],
  ...Object.fromEntries(RS3_BOSSES.map((b) => [`rs3-boss-${b.key}`, [RS3, b.img]])),
  ...Object.fromEntries(Object.entries(BOSS_PLACES).map(([k, [img]]) => [`rs3-bossplek-${k}`, [RS3, img]])),
  ...Object.fromEntries(Object.entries(SKILL_PLACES).flatMap(([s, p]) => [[`rs3-skill-${s.toLowerCase()}`, [RS3, p.img]], ...(p.fig ? [[`rs3-figuur-${s.toLowerCase()}`, [RS3, p.fig]]] : [])])),
};
const MAX = 12 * 1024 * 1024;
const isPng = (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

export function setupArt({ app, wrap, UpstreamError, dataDir, userAgent, fetchImpl = fetch }) {
  const dir = path.join(dataDir, 'art');
  const busy = new Map();
  const load = async (key) => {
    const file = path.join(dir, `${key}.png`);
    try { const b = await fs.readFile(file); if (isPng(b)) return b; } catch { /* nog niet bewaard */ }
    const [base, name] = ART[key];
    let res;
    try { res = await fetchImpl(base + encodeURIComponent(name.replace(/ /g, '_')), { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(30000) }); } catch { throw new UpstreamError(502, 'De wiki is niet bereikbaar'); }
    if (!res.ok) throw new UpstreamError(502, `Wiki gaf ${res.status}`);
    const b = Buffer.from(await res.arrayBuffer());
    if (!isPng(b) || b.length > MAX) throw new UpstreamError(502, 'Geen bruikbaar plaatje');
    try { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(`${file}.tmp`, b); await fs.rename(`${file}.tmp`, file); } catch { /* dan volgende keer opnieuw */ }
    return b;
  };
  app.get('/api/art/:key', wrap(async (req, res) => {
    const key = req.params.key;
    if (!Object.hasOwn(ART, key)) throw new UpstreamError(404, 'Onbekend plaatje');
    if (!busy.has(key)) busy.set(key, load(key).finally(() => busy.delete(key)));
    const b = await busy.get(key);
    res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=604800', 'X-Content-Type-Options': 'nosniff' }).send(b);
  }));
}
