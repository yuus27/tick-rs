// Voegt de trainingsadviezen per skill (data/training/<game>/<Skill>.json) samen tot data/training/<game>.json
// en controleert ze. Met --check faalt het script als het samengevoegde bestand niet meer klopt (voor CI).
// Inhoudelijke waarschuwingen (gaten, overlap, een trage "best") staan in scripts/training-lint.mjs en laten
// de build niet falen. Open vragen staan in data/training/open-vragen.json.
//   node scripts/build-training.mjs          → samenvoegen en schrijven
//   node scripts/build-training.mjs --check  → alleen controleren
//   node scripts/build-training.mjs --lint-json → alleen de waarschuwingen als JSON (voor meta-watch)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintSkill, lintOpen } from './training-lint.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'training');
const CHECK = process.argv.includes('--check');
const LINT_JSON = process.argv.includes('--lint-json');

const SKILLS = {
  rs3: ['Attack', 'Strength', 'Defence', 'Constitution', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecrafting', 'Hunter', 'Construction', 'Summoning', 'Dungeoneering', 'Divination', 'Invention', 'Archaeology', 'Necromancy'],
  osrs: ['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecraft', 'Hunter', 'Construction', 'Sailing'],
};
const KINDS = ['best', 'afk', 'cheap', 'iron', 'alt'];
const EFFORT = ['actief', 'gemiddeld', 'afk'];
const GP = ['profit', 'cost', 'none'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

let errors = 0;
const err = (where, msg) => { errors++; console.error(`✗ ${where}: ${msg}`); };
const warnings = [];
const isSrc = (x) => x && ((typeof x.wiki === 'string' && x.wiki) || (typeof x.url === 'string' && /^https:\/\//.test(x.url)));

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
    // art: [figuur, foto van de plek, pagina voor de kaart]; alleen OSRS (RS3 heeft methodart.js)
    if (m.art && !(Array.isArray(m.art) && m.art.length === 3)) err(w, 'art moet [figuur, plek, pagina] zijn');
  }
  if (!s.methods.some((m) => m.kind === 'best' && m.from <= 1)) err(at, 'geen "best"-methode vanaf level 1');
  // Tijdelijke content (events, Double XP): de app toont alleen wat nog niet verlopen is
  if (s.temp != null) {
    if (!Array.isArray(s.temp)) err(at, 'temp moet een lijst zijn');
    else for (const t of s.temp) {
      const w = `${at}#temp`;
      if (typeof t.title !== 'string' || t.title.length < 3) err(w, 'title ontbreekt');
      if (typeof t.note !== 'string' || t.note.length < 3 || t.note.length > 300) err(w, 'note ontbreekt of is te lang (max 300 tekens)');
      if (!DATE.test(t.until || '')) err(w, 'until moet YYYY-MM-DD zijn');
      if (t.from != null && !DATE.test(t.from)) err(w, 'from moet YYYY-MM-DD zijn');
      if (!Array.isArray(t.src) || !t.src.length || !t.src.every(isSrc)) err(w, 'src (bron) ontbreekt');
    }
  }
  // Logboek: wat de meta-scout aanpaste (nieuwste eerst, max 5)
  if (s.log != null) {
    if (!Array.isArray(s.log)) err(at, 'log moet een lijst zijn');
    else {
      if (s.log.length > 5) err(at, 'log heeft meer dan 5 regels; haal de oudste weg');
      for (const l of s.log) {
        if (!DATE.test(l.date || '')) err(`${at}#log`, 'date moet YYYY-MM-DD zijn');
        if (typeof l.text !== 'string' || l.text.length < 3 || l.text.length > 240) err(`${at}#log`, 'text ontbreekt of is te lang (max 240 tekens)');
      }
      const dates = s.log.map((l) => l.date);
      if (dates.some((d, i) => i && d > dates[i - 1])) err(`${at}#log`, 'nieuwste regel moet bovenaan staan');
    }
  }
  warnings.push(...lintSkill(s, { game }));
}

// Open vragen: tegenstrijdigheden en dingen die nog uitgezocht moeten worden
function validateOpen(file) {
  if (!fs.existsSync(file)) return [];
  let list;
  try { list = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { err('open-vragen.json', `geen geldige JSON: ${e.message}`); return []; }
  if (!Array.isArray(list)) { err('open-vragen.json', 'moet een lijst zijn'); return []; }
  const ids = new Set();
  for (const q of list) {
    const w = `open-vragen.json#${q.id}`;
    if (!q.id || ids.has(q.id)) err(w, 'id ontbreekt of is dubbel');
    ids.add(q.id);
    if (!SKILLS.rs3.includes(q.skill)) err(w, `onbekende skill "${q.skill}"`);
    if (typeof q.vraag !== 'string' || q.vraag.length < 10) err(w, 'vraag ontbreekt');
    if (!DATE.test(q.sinds || '')) err(w, 'sinds moet YYYY-MM-DD zijn');
    if (!['open', 'opgelost'].includes(q.status)) err(w, 'status moet "open" of "opgelost" zijn');
    if (q.status === 'opgelost' && (!DATE.test(q.opgelost || '') || typeof q.uitkomst !== 'string')) err(w, 'een opgeloste vraag heeft opgelost (datum) en uitkomst nodig');
    if (!Array.isArray(q.bronnen) || !q.bronnen.length || !q.bronnen.every(isSrc)) err(w, 'bronnen ontbreken');
  }
  return list;
}

const open = validateOpen(path.join(DIR, 'open-vragen.json'));
warnings.push(...lintOpen(open));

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
  // Engels: data/training/en.json, Nederlandse tekst → Engelse tekst. Wat nog geen vertaling heeft, blijft Nederlands en krijgt een waarschuwing.
  const texts = new Set();
  const pick = (s) => { for (const m of s.methods || []) for (const v of [m.title, m.where, m.why, m.how, m.gp?.note]) if (typeof v === 'string') texts.add(v); for (const v of [s.notes, ...(s.temp || []).flatMap((t) => [t.title, t.where, t.note]), ...(s.log || []).map((l) => l.text)]) if (typeof v === 'string') texts.add(v); };
  Object.values(skills).forEach(pick);
  const all = fs.existsSync(path.join(DIR, 'en.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'en.json'), 'utf8')) : {};
  const en = Object.fromEntries(Object.entries(all).filter(([k]) => texts.has(k)));
  const NL = /\b(de|het(?!')|een|je|voor|met|niet|vanaf|bij|naar|dan|maar|wordt|geeft|meer|rond|tussen|overal|ook)\b/i;
  for (const t of texts) if (!en[t] && NL.test(t)) warnings.push({ skill: '-', type: 'engels', msg: `zet de Engelse versie ("Nederlands": "Engels") in data/training/en.json: "${t.slice(0, 70)}"` });
  const out = { version: 1, game, updated: dates[dates.length - 1] || null, en, skills: Object.fromEntries(SKILLS[game].filter((k) => skills[k]).map((k) => [k, skills[k]])) };
  const text = JSON.stringify(out) + '\n';
  const target = path.join(DIR, `${game}.json`);
  if (CHECK) {
    const cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
    if (cur !== text) err(target, 'loopt niet gelijk met de losse skill-bestanden; draai node scripts/build-training.mjs');
  } else if (!errors && !LINT_JSON) {
    fs.writeFileSync(target, text);
    console.log(`✓ ${game}: ${Object.keys(out.skills).length} skills, ${Object.values(out.skills).reduce((a, s) => a + s.methods.length, 0)} methodes → ${path.relative(ROOT, target)}`);
  }
}
if (LINT_JSON) { console.log(JSON.stringify({ errors, warnings, open: open.filter((q) => q.status === 'open') })); process.exit(0); }
if (warnings.length) {
  console.log(`\n⚠ ${warnings.length} waarschuwing(en) (laten de build niet falen):`);
  for (const w of warnings) console.log(`  ⚠ ${w.skill} [${w.type}]: ${w.msg}`);
}
if (errors) { console.error(`\n${errors} fout(en)`); process.exit(1); }
if (CHECK) console.log('✓ trainingsdata klopt');
