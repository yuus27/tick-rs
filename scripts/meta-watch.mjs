// Meta-scout, deel 1 (automatisch, draait wekelijks op GitHub): verzamelt signalen dat een trainingsadvies
// misschien niet meer klopt en zet ze in één overzicht. Deel 2 (de wekelijkse Claude-taak) leest dit en
// stelt correcties voor als pull request.
//
// Signalen:
//   1. Wiki-bewerkingen op de bronpagina's van elke skill sinds de laatste check (en bronnen die niet bestaan)
//   2. Nieuwe "Update:"-pagina's op de wiki (patch notes en nieuws van Jagex) van de afgelopen week
//   3. Wijzigingen in de PvME-guides (combat/PvM-meta) van de afgelopen week
//   4. Meldingen uit de app ("Klopt niet meer?", issues met [meta] in de titel)
//   5. Skills die "te controleren" zijn of langer dan 60 dagen niet nagekeken, plus de rotatie (langst niet gecheckt)
//   6. Inhoudelijke waarschuwingen uit scripts/training-lint.mjs en de open vragen (data/training/open-vragen.json)
//
// Met --cache <map> schrijft het script ook de volledige wikitekst van elke bronpagina en elke nieuwe
// Update-pagina weg, plus een diff sinds de laatste check. De workflow zet die map op de branch meta-bronnen,
// zodat de meta-scout met de echte tekst werkt (zijn eigen webtools zien grote wiki-pagina's maar half).
//
// Gebruik: node scripts/meta-watch.mjs [--out report.md] [--days 7] [--cache map]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lintSkill, lintOpen } from './training-lint.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', null);
const DAYS = Number(arg('--days', 7));
const CACHE = arg('--cache', null);
const UA = 'tick-meta-scout/2.0 (https://github.com/yuus27/tick-rs)';
const WIKI = 'https://runescape.wiki/api.php';
const WIKI_PAGE = (t) => `https://runescape.wiki/w/${encodeURIComponent(t.replace(/ /g, '_')).replace(/%2F/g, '/').replace(/%3A/g, ':')}`;
const since = new Date(Date.now() - DAYS * 864e5);
const TODAY = new Date().toISOString().slice(0, 10);
const GH = process.env.GITHUB_TOKEN;
const REPO = process.env.GITHUB_REPOSITORY || 'yuus27/tick-rs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const get = async (url, opts = {}) => {
  const r = await fetch(url, { ...opts, headers: { 'User-Agent': UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};
const wiki = async (params) => (await get(`${WIKI}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`)).json();
const slug = (t) => t.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 120);
const write = (rel, text) => {
  if (!CACHE) return;
  const f = path.join(CACHE, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
};

const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'training', 'rs3.json'), 'utf8'));
const skills = Object.values(data.skills);
const openFile = path.join(ROOT, 'data', 'training', 'open-vragen.json');
const openList = fs.existsSync(openFile) ? JSON.parse(fs.readFileSync(openFile, 'utf8')) : [];

// Eén revisie (met inhoud) van een pagina: de nieuwste, of de laatste vóór `before`
async function revision(title, before) {
  const p = { action: 'query', prop: 'revisions', titles: title, redirects: '1', rvprop: 'ids|timestamp|content', rvslots: 'main', rvlimit: '1' };
  if (before) Object.assign(p, { rvstart: before, rvdir: 'older' });
  const j = await wiki(p);
  const page = j.query?.pages?.[0];
  const rev = page?.revisions?.[0];
  return { title: page?.title || title, missing: !!page?.missing, redirect: j.query?.redirects?.[0]?.to || null, revid: rev?.revid, timestamp: rev?.timestamp, content: rev?.slots?.main?.content ?? null };
}

function unifiedDiff(a, b, labelA, labelB) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-'));
  const fa = path.join(dir, 'a');
  const fb = path.join(dir, 'b');
  fs.writeFileSync(fa, a);
  fs.writeFileSync(fb, b);
  const r = spawnSync('diff', ['-u', '--label', labelA, '--label', labelB, fa, fb], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  fs.rmSync(dir, { recursive: true, force: true });
  return r.stdout || '';
}

// 1. Wiki-bewerkingen per bronpagina (sinds de check van die skill), plus de tekst en diff in de cache
const cacheIndex = [];
async function wikiEdits() {
  const pages = new Map(); // titel → { since, skills:Set }
  for (const s of skills) {
    for (const m of s.methods) for (const src of m.src || []) {
      if (!src.wiki) continue;
      const p = pages.get(src.wiki) || { since: s.checked, skills: new Set() };
      if (s.checked < p.since) p.since = s.checked;
      p.skills.add(s.skill);
      pages.set(src.wiki, p);
    }
    for (const t of s.temp || []) for (const src of t.src || []) if (src.wiki && !pages.has(src.wiki)) pages.set(src.wiki, { since: s.checked, skills: new Set([s.skill]) });
  }
  const out = [];
  for (const [title, p] of pages) {
    try {
      const j = await wiki({ action: 'query', prop: 'revisions', titles: title, redirects: '1', rvprop: 'timestamp|user|comment|size', rvlimit: '50', rvend: `${p.since}T00:00:00Z` });
      const page = j.query?.pages?.[0];
      if (page?.missing) { out.push({ title, skills: [...p.skills], missing: true }); continue; }
      const revs = (page?.revisions || []).filter((r) => !/^(Bot|.*bot)$/i.test(r.user || ''));
      const e = { title, skills: [...p.skills], count: revs.length, last: revs[0]?.timestamp, comments: revs.map((r) => r.comment).filter(Boolean).slice(0, 4), redirect: j.query?.redirects?.[0]?.to || null };
      out.push(e);
      if (CACHE) {
        const cur = await revision(title);
        const file = `pagina/${slug(title)}.wiki`;
        write(file, cur.content ?? '');
        const row = { title, skills: e.skills, revid: cur.revid, timestamp: cur.timestamp, file, since: p.since, edits: revs.length };
        if (revs.length) {
          await sleep(250);
          const old = await revision(title, `${p.since}T00:00:00Z`);
          if (old.content != null && cur.content != null && old.revid !== cur.revid) {
            row.diff = `diff/${slug(title)}.diff`;
            row.oldrevid = old.revid;
            write(row.diff, unifiedDiff(old.content, cur.content, `${title} @ ${old.revid} (${old.timestamp})`, `${title} @ ${cur.revid} (${cur.timestamp})`));
          }
        }
        cacheIndex.push(row);
      }
    } catch (err) { out.push({ title, skills: [...p.skills], error: err.message }); }
    await sleep(250); // vriendelijk voor de wiki
  }
  return out.sort((a, b) => (b.count || 0) - (a.count || 0));
}

// 2. Nieuwe Update-pagina's (patch notes, nieuwsposts) van de afgelopen week, via de wiki
const updatesIndex = [];
async function updates() {
  try {
    const si = await wiki({ action: 'query', meta: 'siteinfo', siprop: 'namespaces' });
    const ns = Object.values(si.query?.namespaces || {}).find((n) => n.name === 'Update' || n.canonical === 'Update');
    if (!ns) return [{ error: 'Update-namespace niet gevonden op de wiki' }];
    const j = await wiki({ action: 'query', list: 'recentchanges', rcnamespace: String(ns.id), rctype: 'new', rcend: since.toISOString(), rcprop: 'title|timestamp', rclimit: '50' });
    const list = (j.query?.recentchanges || []).map((r) => ({ title: r.title, date: r.timestamp, url: WIKI_PAGE(r.title) }));
    for (const u of list) {
      try {
        const rev = await revision(u.title);
        u.text = rev.content || '';
        u.skills = skills.map((s) => s.skill).filter((k) => (u.text.match(new RegExp(`\\b${k}\\b`, 'g')) || []).length >= 2);
        if (CACHE) {
          const file = `updates/${slug(u.title)}.wiki`;
          write(file, u.text);
          updatesIndex.push({ title: u.title, date: u.date, file, skills: u.skills });
        }
      } catch (err) { u.error = err.message; }
      await sleep(250);
    }
    return list;
  } catch (err) { return [{ error: err.message }]; }
}

// 3. PvME-guides (GitHub)
async function pvme() {
  try {
    const r = await get(`https://api.github.com/repos/pvme/pvme-guides/commits?since=${since.toISOString()}&per_page=50`, { headers: GH ? { Authorization: `Bearer ${GH}` } : {} });
    const list = await r.json();
    return list.map((c) => ({ msg: c.commit.message.split('\n')[0], date: c.commit.author?.date, url: c.html_url }));
  } catch (e) { return [{ error: e.message }]; }
}

// 4. Meldingen uit de app
async function reports() {
  if (!GH) return [];
  try {
    const r = await get(`https://api.github.com/search/issues?q=${encodeURIComponent(`repo:${REPO} is:issue is:open "[meta]" in:title`)}`, { headers: { Authorization: `Bearer ${GH}` } });
    return ((await r.json()).items || []).map((i) => ({ title: i.title, url: i.html_url, n: i.number }));
  } catch (e) { return [{ error: e.message }]; }
}

// 5. Achterstallig en rotatie
const age = (s) => Math.floor((Date.now() - Date.parse(s.checked)) / 864e5);
const overdue = skills
  .map((s) => ({ skill: s.skill, status: s.status, days: age(s) }))
  .filter((s) => s.status !== 'geverifieerd' || s.days > 60)
  .sort((a, b) => b.days - a.days);
const rotation = [...skills].sort((a, b) => a.checked.localeCompare(b.checked) || a.skill.localeCompare(b.skill)).slice(0, 10);

// 6. Lint en open vragen
const lint = [...skills.flatMap((s) => lintSkill(s, { game: 'rs3', today: TODAY })), ...lintOpen(openList, { today: TODAY })];
const open = openList.filter((q) => q.status === 'open');

const [edits, ups, pv, reps] = await Promise.all([wikiEdits(), updates(), pvme(), reports()]);

// Welke skills moeten deze week het eerst bekeken worden?
const score = new Map(skills.map((s) => [s.skill, 0]));
const bump = (k, n) => score.has(k) && score.set(k, score.get(k) + n);
for (const r of reps) for (const s of skills) if (r.title?.includes(`] ${s.skill}:`)) bump(s.skill, 100);
for (const e of edits) for (const k of e.skills || []) bump(k, e.missing ? 30 : Math.min(30, (e.count || 0) * 3));
for (const o of overdue) bump(o.skill, o.status !== 'geverifieerd' ? 20 : 10);
const COMBAT = ['Attack', 'Strength', 'Defence', 'Constitution', 'Ranged', 'Magic', 'Necromancy'];
if (pv.some((c) => !c.error)) for (const k of COMBAT) bump(k, 5);
for (const u of ups) for (const k of u.skills || []) bump(k, 15);
for (const w of lint) bump(w.skill, w.type === 'trager' || w.type === 'gat' ? 15 : 8);
for (const q of open) bump(q.skill, 5);
const priority = [...score].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} (${v})`);

const lines = [];
lines.push(`# Meta-scout: week van ${TODAY}`, '');
lines.push(`Data: \`data/training/rs3.json\`, laatst bijgewerkt ${data.updated}. Signalen van de afgelopen ${DAYS} dagen.`, '');
if (CACHE) lines.push(`Volledige wikitekst van alle bronpagina's, diffs sinds de laatste check en de nieuwe Update-pagina's staan op de branch \`meta-bronnen\` (zie \`INDEX.md\` daar).`, '');
lines.push('## Eerst bekijken', '', priority.length ? priority.slice(0, 12).map((p) => `- ${p}`).join('\n') : '_Niets dringends._', '');
lines.push('## Meldingen uit de app', '', reps.length ? reps.map((r) => (r.error ? `- ⚠ ${r.error}` : `- [${r.title}](${r.url}) (#${r.n})`)).join('\n') : '_Geen._', '');
lines.push('## Waarschuwingen in de data', '', lint.length ? lint.map((w) => `- **${w.skill}** [${w.type}]: ${w.msg}`).join('\n') : '_Geen._', '');
lines.push('## Open vragen', '', open.length ? open.map((q) => `- **${q.skill}** \`${q.id}\` (sinds ${q.sinds}): ${q.vraag}`).join('\n') : '_Geen._', '');
lines.push('## Wiki-bewerkingen op bronpagina\'s', '');
const real = edits.filter((e) => e.count);
lines.push(real.length ? real.map((e) => `- **${e.title}** (${e.skills.join(', ')}): ${e.count} bewerking(en), laatste ${e.last?.slice(0, 10)}${e.comments.length ? ` · ${e.comments.map((c) => `"${c.slice(0, 80)}"`).join('; ')}` : ''}`).join('\n') : '_Geen._');
const missing = edits.filter((e) => e.missing);
if (missing.length) lines.push('', '**Bronpagina\'s die niet (meer) bestaan:**', ...missing.map((e) => `- ⚠ ${e.title} (${e.skills.join(', ')})`));
const redirects = edits.filter((e) => e.redirect);
if (redirects.length) lines.push('', '_Doorverwijzingen (bron mag naar de echte titel):_ ' + redirects.map((e) => `${e.title} → ${e.redirect}`).join('; '));
const errs = edits.filter((e) => e.error);
if (errs.length) lines.push('', `_${errs.length} pagina('s) niet opgehaald: ${errs.slice(0, 5).map((e) => e.title).join(', ')}_`);
lines.push('', '## Updates en patch notes (wiki)', '', ups.length ? ups.map((u) => (u.error && !u.title ? `- ⚠ ${u.error}` : `- [${u.title}](${u.url}) · ${u.date?.slice(0, 10)}${u.skills?.length ? ` · noemt ${u.skills.join(', ')}` : ''}`)).join('\n') : '_Geen nieuwe Update-pagina\'s._', '');
lines.push('## PvME-wijzigingen (combat-meta)', '', pv.length ? pv.slice(0, 20).map((c) => (c.error ? `- ⚠ ${c.error}` : `- [${c.msg}](${c.url})`)).join('\n') : '_Geen._', '');
lines.push('## Te controleren of verouderd', '', overdue.length ? overdue.map((o) => `- ${o.skill}: ${o.status}, ${o.days} dagen geleden gecheckt`).join('\n') : '_Alles is recent gecheckt._', '');
lines.push('## Rotatie (langst niet gecheckt)', '', rotation.map((s) => `- ${s.skill}: ${s.checked} (${s.status})`).join('\n'), '');
lines.push('---', '_Automatisch gemaakt door `scripts/meta-watch.mjs`. De wekelijkse meta-scout-taak gebruikt dit om correcties voor te stellen als pull request._');

const md = lines.join('\n');
if (OUT) fs.writeFileSync(OUT, md);
else console.log(md);

if (CACHE) {
  const idx = ['# Bronnen voor de meta-scout', '', `Opgehaald op ${new Date().toISOString()} door \`scripts/meta-watch.mjs\`. Alles is wikitekst van runescape.wiki (CC BY-NC-SA 3.0): gebruik het als bron voor feiten, niet om tekst over te nemen.`, '',
    '## Bronpagina\'s', '', '| Pagina | Skills | Revisie | Bestand | Diff sinds check |', '|---|---|---|---|---|',
    ...cacheIndex.sort((a, b) => a.title.localeCompare(b.title)).map((r) => `| ${r.title} | ${r.skills.join(', ')} | ${r.revid} (${r.timestamp?.slice(0, 10)}) | \`${r.file}\` | ${r.diff ? `\`${r.diff}\` (${r.edits} bewerkingen sinds ${r.since}, vanaf ${r.oldrevid})` : '—'} |`),
    '', '## Nieuwe Update-pagina\'s', '', updatesIndex.length ? ['| Pagina | Datum | Bestand | Noemt |', '|---|---|---|---|', ...updatesIndex.map((u) => `| ${u.title} | ${u.date?.slice(0, 10)} | \`${u.file}\` | ${u.skills.join(', ') || '—'} |`)].join('\n') : '_Geen._', ''];
  write('INDEX.md', idx.join('\n'));
  write('report.md', md);
}
