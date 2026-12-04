// Meta-scout, deel 1 (automatisch, draait wekelijks op GitHub): verzamelt signalen dat een trainingsadvies
// misschien niet meer klopt en zet ze in één overzicht. Deel 2 (de wekelijkse Claude-taak) leest dit en
// stelt correcties voor als pull request; een mens keurt ze goed.
//
// Signalen:
//   1. Wiki-bewerkingen op de bronpagina's van elke skill sinds de laatste check
//   2. Nieuws en patch notes van Jagex van de afgelopen week
//   3. Wijzigingen in de PvME-guides (combat/PvM-meta) van de afgelopen week
//   4. Meldingen uit de app ("Klopt niet meer?", issues met [meta] in de titel)
//   5. Skills die "te controleren" zijn of langer dan 60 dagen niet nagekeken
//
// Gebruik: node scripts/meta-watch.mjs [--out report.md] [--days 7]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', null);
const DAYS = Number(arg('--days', 7));
const UA = 'tick-meta-scout/1.0 (https://github.com/yuus27/tick-rs)';
const WIKI = 'https://runescape.wiki/api.php';
const since = new Date(Date.now() - DAYS * 864e5);
const GH = process.env.GITHUB_TOKEN;
const REPO = process.env.GITHUB_REPOSITORY || 'yuus27/tick-rs';

const get = async (url, opts = {}) => {
  const r = await fetch(url, { ...opts, headers: { 'User-Agent': UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};

const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'training', 'rs3.json'), 'utf8'));
const skills = Object.values(data.skills);

// 1. Wiki-bewerkingen per bronpagina (sinds de check van die skill)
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
  }
  const out = [];
  for (const [title, p] of pages) {
    try {
      const u = `${WIKI}?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'revisions', titles: title, rvprop: 'timestamp|user|comment|size', rvlimit: '50', rvend: `${p.since}T00:00:00Z` })}`;
      const j = await (await get(u)).json();
      const revs = (j.query?.pages?.[0]?.revisions || []).filter((r) => !/^(Bot|.*bot)$/i.test(r.user || ''));
      if (revs.length) out.push({ title, skills: [...p.skills], count: revs.length, last: revs[0].timestamp, comments: revs.map((r) => r.comment).filter(Boolean).slice(0, 4) });
    } catch (e) { out.push({ title, skills: [...p.skills], error: e.message }); }
    await new Promise((r) => setTimeout(r, 250)); // vriendelijk voor de wiki
  }
  return out.sort((a, b) => (b.count || 0) - (a.count || 0));
}

// 2. Jagex-nieuws (RSS)
async function news() {
  try {
    const xml = await (await get('https://secure.runescape.com/m=news/latestNews.rss')).text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
      const t = (k) => (m[1].match(new RegExp(`<${k}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${k}>`)) || [])[1]?.trim();
      return { title: t('title'), link: t('link'), date: new Date(t('pubDate')), cat: t('category') };
    });
    return items.filter((i) => i.date >= since);
  } catch (e) { return [{ error: e.message }]; }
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

// 5. Achterstallig
const overdue = skills
  .map((s) => ({ skill: s.skill, status: s.status, days: Math.floor((Date.now() - Date.parse(s.checked)) / 864e5) }))
  .filter((s) => s.status !== 'geverifieerd' || s.days > 60)
  .sort((a, b) => b.days - a.days);

const [edits, nws, pv, reps] = await Promise.all([wikiEdits(), news(), pvme(), reports()]);

// Welke skills moeten deze week het eerst bekeken worden?
const score = new Map(skills.map((s) => [s.skill, 0]));
const bump = (k, n) => score.has(k) && score.set(k, score.get(k) + n);
for (const r of reps) for (const s of skills) if (r.title?.includes(`] ${s.skill}:`)) bump(s.skill, 100);
for (const e of edits) for (const k of e.skills || []) bump(k, Math.min(30, (e.count || 0) * 3));
for (const o of overdue) bump(o.skill, o.status !== 'geverifieerd' ? 20 : 10);
const COMBAT = ['Attack', 'Strength', 'Defence', 'Constitution', 'Ranged', 'Magic', 'Necromancy'];
if (pv.some((c) => !c.error)) for (const k of COMBAT) bump(k, 5);
for (const n of nws) if (n.title) for (const s of skills) if (new RegExp(`\\b${s.skill}\\b`, 'i').test(n.title)) bump(s.skill, 25);
const priority = [...score].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} (${v})`);

const lines = [];
lines.push(`# Meta-scout: week van ${new Date().toISOString().slice(0, 10)}`, '');
lines.push(`Data: \`data/training/rs3.json\`, laatst bijgewerkt ${data.updated}. Signalen van de afgelopen ${DAYS} dagen.`, '');
lines.push('## Eerst bekijken', '', priority.length ? priority.slice(0, 8).map((p) => `- ${p}`).join('\n') : '_Niets dringends._', '');
lines.push('## Meldingen uit de app', '', reps.length ? reps.map((r) => (r.error ? `- ⚠ ${r.error}` : `- [${r.title}](${r.url})`)).join('\n') : '_Geen._', '');
lines.push('## Wiki-bewerkingen op bronpagina\'s', '');
const real = edits.filter((e) => e.count);
lines.push(real.length ? real.map((e) => `- **${e.title}** (${e.skills.join(', ')}): ${e.count} bewerking(en), laatste ${e.last?.slice(0, 10)}${e.comments.length ? ` · ${e.comments.map((c) => `"${c.slice(0, 80)}"`).join('; ')}` : ''}`).join('\n') : '_Geen._');
const errs = edits.filter((e) => e.error);
if (errs.length) lines.push('', `_${errs.length} pagina('s) niet opgehaald: ${errs.slice(0, 5).map((e) => e.title).join(', ')}_`);
lines.push('', '## Jagex-nieuws', '', nws.length ? nws.map((n) => (n.error ? `- ⚠ ${n.error}` : `- [${n.title}](${n.link}) · ${n.date.toISOString().slice(0, 10)}${n.cat ? ` · ${n.cat}` : ''}`)).join('\n') : '_Geen._', '');
lines.push('## PvME-wijzigingen (combat-meta)', '', pv.length ? pv.slice(0, 20).map((c) => (c.error ? `- ⚠ ${c.error}` : `- [${c.msg}](${c.url})`)).join('\n') : '_Geen._', '');
lines.push('## Te controleren of verouderd', '', overdue.length ? overdue.map((o) => `- ${o.skill}: ${o.status}, ${o.days} dagen geleden gecheckt`).join('\n') : '_Alles is recent gecheckt._', '');
lines.push('---', '_Automatisch gemaakt door `scripts/meta-watch.mjs`. De wekelijkse meta-scout-taak gebruikt dit om correcties voor te stellen als pull request._');

const md = lines.join('\n');
if (OUT) fs.writeFileSync(OUT, md);
else console.log(md);
