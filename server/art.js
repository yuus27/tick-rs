// Game-art voor het nieuwe ontwerp: een vaste lijst plaatjes van de RuneScape Wiki, één keer opgehaald en daarna van schijf.
//   GET /api/art/<sleutel>   (alleen sleutels uit deze lijst; nooit een vrije bestandsnaam)
import fs from 'node:fs/promises';
import path from 'node:path';

const RS3 = 'https://runescape.wiki/images/', OSRS = 'https://oldschool.runescape.wiki/images/';
export const ART = {
  'rs3-vandaag': [RS3, 'City_of_Um.png'], 'rs3-geld': [RS3, 'Grand_Exchange_(Varrock).png'], 'rs3-avontuur': [RS3, "War's_Retreat.png"], 'rs3-skills': [RS3, 'Max_Guild.png'],
  'rs3-held': [RS3, 'Hermod,_the_Spirit_of_War.png'],
  'osrs-vandaag': [OSRS, 'Prifddinas.png'], 'osrs-geld': [OSRS, 'Grand_Exchange.png'], 'osrs-avontuur': [OSRS, 'Darkmeyer.png'], 'osrs-skills': [OSRS, 'Farming_Guild.png'],
  'osrs-held': [OSRS, 'TzKal-Zuk.png'],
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
    try { res = await fetchImpl(base + encodeURIComponent(name), { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(30000) }); } catch { throw new UpstreamError(502, 'De wiki is niet bereikbaar'); }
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
