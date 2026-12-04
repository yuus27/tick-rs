// Trainingsadvies: tick.'s eigen, gecureerde methodes per skill en levelrange.
// De nieuwste versie staat op GitHub (data/training/<game>.json op main), zodat een verbeterde methode
// bij iedereen binnenkomt zonder app-update. Lukt dat niet, dan gebruiken we het bestand dat met de app meekwam.
import fs from 'node:fs/promises';
import path from 'node:path';

const REMOTE = (game) => `https://raw.githubusercontent.com/yuus27/tick-rs/main/data/training/${game}.json`;
const TTL = 6 * 3600e3;

// Minimale controle: alleen wat er goed uitziet, nemen we over van GitHub
const sane = (d, game) => d && d.version === 1 && d.game === game && d.skills && typeof d.skills === 'object'
  && Object.values(d.skills).every((s) => Array.isArray(s.methods) && s.methods.every((m) => Number.isInteger(m.from) && Number.isInteger(m.to) && typeof m.title === 'string'));

export function setupTraining({ app, wrap, UpstreamError, ROOT, dataDir }) {
  const mem = new Map(); // game → { at, data, source }

  async function bundled(game) {
    try { return JSON.parse(await fs.readFile(path.join(ROOT, 'data', 'training', `${game}.json`), 'utf8')); } catch { return null; }
  }
  async function cached(game) {
    try { return JSON.parse(await fs.readFile(path.join(dataDir, `training-${game}.json`), 'utf8')); } catch { return null; }
  }

  async function load(game, force) {
    const m = mem.get(game);
    if (m && !force && Date.now() - m.at < TTL) return m;
    let data = null;
    let source = 'remote';
    try {
      const r = await fetch(REMOTE(game), { signal: AbortSignal.timeout(8000), headers: { 'Cache-Control': 'no-cache' } });
      if (r.ok) {
        const d = await r.json();
        if (sane(d, game)) {
          data = d;
          fs.mkdir(dataDir, { recursive: true }).then(() => fs.writeFile(path.join(dataDir, `training-${game}.json`), JSON.stringify(d))).catch(() => {});
        }
      }
    } catch { /* offline of GitHub traag */ }
    if (!data) {
      // Neem de nieuwste van wat we lokaal hebben: eerder opgehaald of meegeleverd
      const [c, b] = await Promise.all([cached(game), bundled(game)]);
      const pick = [c, b].filter((d) => sane(d, game)).sort((x, y) => String(y.updated).localeCompare(String(x.updated)))[0];
      data = pick || null;
      source = pick === c ? 'cache' : 'app';
    }
    const out = { at: Date.now(), data, source };
    if (data) mem.set(game, out);
    return out;
  }

  app.get('/api/:game/training', wrap(async (req, res) => {
    const game = req.params.game;
    if (game !== 'rs3' && game !== 'osrs') throw new UpstreamError(400, 'Onbekend spel');
    const { data, source } = await load(game, req.query.fresh === '1');
    if (!data) return res.status(404).json({ error: 'Nog geen trainingsadvies voor dit spel' });
    res.set('Cache-Control', 'no-store').json({ ...data, source });
  }));
}
