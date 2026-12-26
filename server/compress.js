// Kleiner over de lijn. Bestanden van de app zijn bij het bouwen al verkleind (scripts/compress.mjs), antwoorden van /api gaan live.
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Live-streams moeten meteen door, anders komen wijzigingen van de AI te laat in de app
const STREAM = /^\/api\/(events|mcp)(\/|$)/i;

export const shrinkAnswers = () => compression({
  threshold: 1024,
  level: 4,
  brotli: { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
  filter: (req, res) => !STREAM.test(req.path) && !/event-stream/.test(String(res.getHeader('Content-Type') || '')) && compression.filter(req, res),
});

// Geeft de .br of .gz naast een bestand, als die er is en de browser hem aankan
export function readyMade(dir) {
  let have = new Set();
  try { have = new Set(fs.readdirSync(dir)); } catch { /* geen build */ }
  return (req, res, next) => {
    const name = req.path.slice(1), accept = String(req.headers['accept-encoding'] || '');
    if (!have.has(`${name}.br`) && !have.has(`${name}.gz`)) return next();
    res.vary('Accept-Encoding');
    const pick = [['br', 'br'], ['gzip', 'gz']].find(([enc, ext]) => new RegExp(`\\b${enc}\\b(?!\\s*;\\s*q=0(\\.0+)?\\b)`).test(accept) && have.has(`${name}.${ext}`));
    if (!pick) return next();
    res.type(path.extname(name));
    res.set('Content-Encoding', pick[0]);
    req.url = `/${name}.${pick[1]}`;
    return next();
  };
}
