// Zoekt Nederlandse teksten in de app die nog geen Engelse versie hebben in web/src/i18n/en.json.
// Gebruik: node scripts/i18n-check.mjs   (tests/i18n.test.mjs gebruikt dezelfde controle)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import babel from '@babel/core';
import i18n from './i18n-babel.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'web/src');
export const DUTCH = /(?<![\w'])(je|jij|jouw|een|het|niet|voor|met|naar|wordt|worden|deze|dit|nog|geen|zijn|bij|kun|kan|hoe|waar|welke|alle|zonder|meer|van|uit|op|aan|als|ook|maar|terug|opslaan|sluiten)(?![\w'])/i;
// Wat Nederlands moet blijven: het changelog (alleen de titels van oudere versies) en teksten die de code zelf met Nederlandse invoer vergelijkt
const SKIP = new Set(['changelog.js']);

export function missing() {
  const catalog = JSON.parse(fs.readFileSync(path.join(SRC, 'i18n/en.json'), 'utf8')), out = [];
  for (const f of fs.readdirSync(SRC, { recursive: true }).filter((x) => /\.jsx?$/.test(x) && !SKIP.has(path.basename(x)))) {
    const file = path.join(SRC, f), b = path.basename(f);
    const onText = (key, _f, line) => { if (DUTCH.test(key) && ![key, `~${key}`, `${b}::${key}`, `${b}::~${key}`].some((k) => Object.hasOwn(catalog, k))) out.push(`${f}:${line} ${key.slice(0, 120)}`); };
    babel.transformSync(fs.readFileSync(file, 'utf8'), { filename: file, configFile: false, babelrc: false, code: false, parserOpts: { plugins: ['jsx'], sourceType: 'module' }, plugins: [[i18n, { catalog, onText }]] });
  }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const m = missing(); console.log(m.length ? `${m.length} teksten zonder Engelse versie:\n${m.join('\n')}` : '✓ Elke tekst heeft een Engelse versie'); process.exitCode = m.length ? 1 : 0; }
