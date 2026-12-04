// Voegt de trainingsadviezen per skill (data/training/<game>/<Skill>.json) samen tot data/training/<game>.json
// en controleert ze. Met --check faalt het script als het samengevoegde bestand niet meer klopt (voor CI).
//   node scripts/build-training.mjs          → samenvoegen en schrijven
//   node scripts/build-training.mjs --check  → alleen controleren
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'training');
const CHECK = process.argv.includes('--check');

const SKILLS = {
  rs3: ['Attack', 'Strength', 'Defence', 'Constitution', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecrafting', 'Hunter', 'Construction', 'Summoning', 'Dungeoneering', 'Divination', 'Invention', 'Archaeology', 'Necromancy'],
};
const KINDS = ['best', 'afk', 'cheap', 'iron', 'alt'];
const EFFORT = ['actief', 'gemiddeld', 'afk'];
const GP = ['profit', 'cost', 'none'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

let errors = 0;
const err = (where, msg) => { errors++; console.error(`✗ ${where}: ${msg}`); };

function validate(game, s, file) {
  const at = `${game}/${file}`;
  if (!SKILLS[game].includes(s.skill)) err(at, `onbekende skill "${s.skill}"`);
  if (`${s.skill}.json` !== file) err(at, 'bestandsnaam en skill verschillen');
  if (!DATE.test(s.checked || '')) err(at, 'checked moet YYYY-MM-DD zijn');
  if (!['geverifieerd', 'te controleren'].includes(s.status)) err(at, 'status moet "geverifieerd" of "te controleren" zijn');
  if (!Array.isArray(s.methods) || !s.methods.length) { err(at, 'geen methods'); return; }
  const ids = new Set();
  for (const m of s.methods) {
    const w = `${at}#${m.id}`;
    if (!m.id || ids.has(m.id)) err(w, 'id ontbreekt of is dubbel');
    ids.add(m.id);
    if (!Number.isInteger(m.from) || !Number.isInteger(m.to) || m.from < 1 || m.to > 126 || m.to < m.from) err(w, 'from/to ongeldig');
    if (!KINDS.includes(m.kind)) err(w, `kind moet een van ${KINDS.join(', ')} zijn`);
    if (!EFFORT.includes(m.effort)) err(w, `effort moet een van ${EFFORT.join(', ')} zijn`);
    for (const k of ['title', 'where', 'why']) if (typeof m[k] !== 'string' || m[k].length < 3) err(w, `${k} ontbreekt`);
    if (m.why && m.why.length > 420) err(w, 'why is te lang (max 420 tekens)');
    if (m.xph != null && !(Array.isArray(m.xph) && m.xph.length >= 1 && m.xph.length <= 2 && m.xph.every((v) => Number.isFinite(v) && v > 0))) err(w, 'xph moet [min] of [min, max] zijn');
    if (m.gp && !GP.includes(m.gp.type)) err(w, 'gp.type ongeldig');
    if (m.req?.skills) for (const [k, v] of Object.entries(m.req.skills)) if (!SKILLS[game].includes(k) || !Number.isInteger(v)) err(w, `req.skills.${k} ongeldig`);
    if (m.req?.quests && !Array.isArray(m.req.quests)) err(w, 'req.quests moet een lijst zijn');
    if (!Array.isArray(m.src) || !m.src.length) err(w, 'src (bron) ontbreekt');
  }
  if (!s.methods.some((m) => m.kind === 'best' && m.from <= 1)) err(at, 'geen "best"-methode vanaf level 1');
}

for (const game of Object.keys(SKILLS)) {
  const dir = path.join(DIR, game);
  if (!fs.existsSync(dir)) { err(game, `map ${path.relative(ROOT, dir)} ontbreekt (staat hij in .gitignore?)`); continue; }
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const skills = {};
  for (const f of files) {
    let s;
    try { s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { err(`${game}/${f}`, `geen geldige JSON: ${e.message}`); continue; }
    validate(game, s, f);
    skills[s.skill] = s;
  }
  for (const sk of SKILLS[game]) if (!skills[sk]) err(game, `skill ${sk} ontbreekt`);
  const dates = Object.values(skills).map((s) => s.checked).sort();
  const out = { version: 1, game, updated: dates[dates.length - 1] || null, skills: Object.fromEntries(SKILLS[game].filter((k) => skills[k]).map((k) => [k, skills[k]])) };
  const text = JSON.stringify(out) + '\n';
  const target = path.join(DIR, `${game}.json`);
  if (CHECK) {
    const cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
    if (cur !== text) err(target, 'loopt niet gelijk met de losse skill-bestanden; draai node scripts/build-training.mjs');
  } else if (!errors) {
    fs.writeFileSync(target, text);
    console.log(`✓ ${game}: ${Object.keys(out.skills).length} skills, ${Object.values(out.skills).reduce((a, s) => a + s.methods.length, 0)} methodes → ${path.relative(ROOT, target)}`);
  }
}
if (errors) { console.error(`\n${errors} fout(en)`); process.exit(1); }
if (CHECK) console.log('✓ trainingsdata klopt');
