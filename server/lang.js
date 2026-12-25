// In welke taal tick. draait: je instelling, en anders de taal van je browser. Wie tick. al gebruikte voordat er Engels was, houdt Nederlands.
// In het Engels vertaalt dit ook de paar teksten die van de server komen (server/en.json) en het trainingsadvies (dat zijn eigen vertaling meebrengt).
import fs from 'node:fs';
import path from 'node:path';

const EN = JSON.parse(fs.readFileSync(new URL('./en.json', import.meta.url), 'utf8'));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATTERNS = Object.entries(EN).filter(([k]) => k.includes('{0}')).map(([k, v]) => [new RegExp(`^${k.split(/\{\d\}/).map(esc).join('([\\s\\S]*?)')}$`), v]);

export const pickLang = (settings, accept = '') => {
  if (settings?.lang === 'nl' || settings?.lang === 'en') return settings.lang;
  if (settings?.welcomed || settings?.rs3Name || settings?.osrsName) return 'nl';
  return /^\s*nl\b/i.test(accept) ? 'nl' : 'en';
};
export function toEnglish(text, own) {
  if (own && Object.hasOwn(own, text)) return own[text];
  if (Object.hasOwn(EN, text)) return EN[text];
  if (text.length > 200) return text;
  for (const [re, v] of PATTERNS) { const m = re.exec(text); if (m) return v.replace(/\{(\d)\}/g, (_, i) => m[Number(i) + 1]); }
  return text;
}
export function deepEnglish(v, own) {
  if (typeof v === 'string') return toEnglish(v, own);
  if (Array.isArray(v)) return v.map((x) => deepEnglish(x, own));
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = k === 'src' || k === 'id' ? v[k] : deepEnglish(v[k], own); return o; }
  return v;
}

export function setupLang({ app, getSettings, distDir }) {
  const langOf = async (req) => { let s = null; try { s = await getSettings(); } catch { /* nog geen instellingen */ } return pickLang(s, req.headers['accept-language']); };
  // Alleen de antwoorden waar tekst van tick. zelf in zit. Je eigen data, prijzen en wiki-pagina's blijven precies zoals ze zijn.
  app.use('/api', async (req, res, next) => {
    const training = /^\/\w+\/training$/.test(req.path), own = training || /^\/\w+\/(player|route|mappoints|teleports|map|dps|recommended|data)\b/.test(req.path);
    if ((await langOf(req)) === 'en') {
      const json = res.json.bind(res);
      res.json = (body) => {
        if (training && body?.skills) { const { en, ...rest } = body; return json({ ...rest, skills: deepEnglish(rest.skills, en || {}) }); }
        if (own) return json(deepEnglish(body));
        return json(body && typeof body.error === 'string' ? { ...body, error: toEnglish(body.error) } : body);
      };
    }
    next();
  });
  // De pagina zelf weet meteen in welke taal hij moet openen, zonder flits
  return async (req, res) => {
    const l = await langOf(req), html = await fs.promises.readFile(path.join(distDir, 'index.html'), 'utf8');
    res.set('Cache-Control', 'no-store').type('html').send(html.replace('<html lang="nl">', `<html lang="${l}">`).replace('<head>', `<head><script>window.__tickLang='${l}'</script>`));
  };
}
