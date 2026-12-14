// RS3 Slayer: de takenlijst van een Slayer master vergelijken. Hoe groot is de kans op elke taak, hoeveel
// Slayer-XP levert hij gemiddeld op, en welke taken kun je het best blokkeren of overslaan?
// Puur rekenwerk (geen React), zodat het los te testen is. De takenlijst komt van /api/rs3/slayer/<master>.

// Slayer masters met een eigen pagina "Slayer assignment/<naam>" op de wiki. Chaeldar is de standaard.
export const SLAYER_MASTERS = ['Turael', 'Spria', 'Mazchna', 'Achtryn', 'Vannaka', 'Chaeldar', 'Sumona', 'Duradel', 'Lapalok', 'Kuradal', 'Morvran', 'Laniakea', 'Mandrith'];
export const DEFAULT_MASTER = 'Chaeldar';
export const DEFAULT_SKIP_COST = 30;

const SKILLS = ['Attack', 'Strength', 'Defence', 'Constitution', 'Ranged', 'Prayer', 'Magic', 'Necromancy', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecrafting', 'Hunter', 'Construction', 'Summoning', 'Dungeoneering', 'Divination', 'Invention', 'Archaeology'];
const SKILL_OF = Object.fromEntries(SKILLS.map((s) => [s.toLowerCase(), s]));

// "60 Slayer, Morytania access" → { skills: { Slayer: 60 }, combat, quests: [{ n, partial }], anyOf: [[...]], other: [] }
// Ook "Slayer 60" (icoon vóór het getal) en "What Lies Below or partial completion of Desert Treasure" (één van beide).
export function parseUnlock(text) {
  const out = { skills: {}, combat: 0, quests: [], anyOf: [], other: [] };
  const quest = (s) => {
    const t = s.trim().replace(/\.$/, '');
    const m = t.match(/^(?:partial completion of|started|partial)\s+(.+)$/i);
    return m ? { n: m[1].trim(), partial: true } : { n: t, partial: false };
  };
  for (const raw of String(text || '').split(/,|;|\n/)) {
    const t = raw.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    let m = t.match(/^(\d{1,3})\s*combat(?: level)?$/i) || t.match(/^combat(?: level)?\s*(\d{1,3})$/i);
    if (m) { out.combat = Math.max(out.combat, Number(m[1])); continue; }
    m = t.match(/^(\d{1,3})\s+([A-Za-z]+)(?:\s*\(b\))?$/) || t.match(/^([A-Za-z]+)\s+(\d{1,3})(?:\s*\(b\))?$/);
    if (m) {
      const [lvl, name] = /^\d/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
      if (/^combat$/i.test(name)) { out.combat = Math.max(out.combat, Number(lvl)); continue; }
      const sk = SKILL_OF[name.toLowerCase()];
      if (sk) { out.skills[sk] = Math.max(out.skills[sk] || 0, Number(lvl)); continue; }
    }
    // Morytania: sinds 27 maart 2012 is Priest in Peril niet meer nodig. Zonder de quest kill je één keer de ghoul
    // onder Paterdomus (wiki: "Ghoul (Paterdomus)"). Geen echte eis dus, alleen een opmerking.
    if (/^morytania access$/i.test(t)) { out.other.push({ n: 'Morytania', note: 'Priest in Peril of één keer de ghoul onder Paterdomus' }); continue; }
    if (/\sor\s/i.test(t)) { out.anyOf.push(t.split(/\s+or\s+/i).map(quest)); continue; }
    if (/^(members|membership)$/i.test(t)) continue;
    out.quests.push(quest(t));
  }
  return out;
}

// Mag je deze taak krijgen? ok: true / false / null (iets onbekends, zoals een quest zonder status)
// questStatus(n) → 'done' | 'started' | 'none' | null
export function eligibility(u, { levels = {}, combat = null, questStatus = () => null } = {}) {
  const missing = [];
  const unknown = [];
  for (const [s, l] of Object.entries(u.skills)) {
    const have = levels[s] ?? 1;
    if (have < l) missing.push({ kind: 'skill', skill: s, level: l, have });
  }
  if (u.combat) {
    if (combat == null) unknown.push({ kind: 'combat', level: u.combat });
    else if (combat < u.combat) missing.push({ kind: 'combat', level: u.combat, have: combat });
  }
  const qOk = (q) => { const st = questStatus(q.n); return st == null ? null : q.partial ? st !== 'none' : st === 'done'; };
  for (const q of u.quests) {
    const ok = qOk(q);
    if (ok === false) missing.push({ kind: 'quest', ...q });
    else if (ok == null) unknown.push({ kind: 'quest', ...q });
  }
  for (const alts of u.anyOf) {
    const res = alts.map(qOk);
    if (res.some((x) => x === true)) continue;
    if (res.every((x) => x === false)) missing.push({ kind: 'anyOf', alts });
    else unknown.push({ kind: 'anyOf', alts });
  }
  return { ok: missing.length ? false : unknown.length ? null : true, missing, unknown };
}

// Eén taak uit de dataset: { n, a: [min, max], cb: [min, max], xp: [min, max], u: 'eisen', w: gewicht }
// xpKill: XP per kill die je zelf opgeeft (je doet een bepaalde variant); anders de laagste van de wiki.
const avg = (r) => ((r?.[0] ?? 0) + (r?.[1] ?? r?.[0] ?? 0)) / 2;
export function slayerCompare(tasks, { levels = {}, combat = null, questStatus = () => null, blocks = [], skips = [], xpKill = {}, skipCost = DEFAULT_SKIP_COST, countUnknown = true } = {}) {
  const B = new Set(blocks);
  const S = new Set(skips);
  const rows = (tasks || []).map((t) => {
    const u = parseUnlock(t.u);
    const el = eligibility(u, { levels, combat, questStatus });
    const amount = avg(t.a);
    const own = Number(xpKill[t.n]);
    // Zonder eigen waarde: de laagste variant (is die 0, de hoogste). Loopt de range ver uiteen, dan is het een gok.
    const lo = t.xp?.[0] ?? 0;
    const hi = t.xp?.[1] ?? lo;
    const perKill = own > 0 ? own : lo > 0 ? lo : hi;
    const xpGuess = !(own > 0) && (lo <= 0 || hi > lo * 3);
    return {
      n: t.n, w: t.w || 0, amount, amountRange: t.a, xpRange: t.xp, cb: t.cb, unlock: t.u || '', req: u,
      eligible: el.ok, missing: el.missing, unknown: el.unknown,
      xpKill: perKill, xpKillOwn: own > 0, xpGuess, xpTask: amount * perKill,
      blocked: B.has(t.n), skip: S.has(t.n),
    };
  });
  const inPool = (r) => !r.blocked && r.w > 0 && (r.eligible === true || (countUnknown && r.eligible == null));
  const pool = rows.filter(inPool);
  const W = pool.reduce((a, r) => a + r.w, 0);
  for (const r of rows) r.p = inPool(r) && W ? r.w / W : 0;
  const keep = pool.filter((r) => !r.skip);
  const Wk = keep.reduce((a, r) => a + r.w, 0);
  const avgOf = (list) => { const w = list.reduce((a, r) => a + r.w, 0); return w ? list.reduce((a, r) => a + r.w * r.xpTask, 0) / w : 0; };
  const avgXpPerTask = avgOf(keep);
  const skipRate = W ? 1 - Wk / W : 0;
  const skipsPerTask = skipRate < 1 ? skipRate / (1 - skipRate) : null;

  // Blokkeren: hoeveel hoger wordt de gemiddelde XP per taak (en hoeveel minder vaak moet je overslaan)?
  const blockAdvice = pool.map((r) => {
    const restKeep = keep.filter((x) => x !== r);
    const restW = W - r.w;
    const restWk = Wk - (r.skip ? 0 : r.w);
    const newAvg = avgOf(restKeep);
    const newSkipRate = restW ? 1 - restWk / restW : 0;
    return { n: r.n, p: r.p, xpTask: r.xpTask, gain: newAvg - avgXpPerTask, gainPct: avgXpPerTask ? (newAvg - avgXpPerTask) / avgXpPerTask : 0, skipsSaved: (skipsPerTask ?? 0) - (newSkipRate < 1 ? newSkipRate / (1 - newSkipRate) : 0) };
  }).filter((x) => x.gain > 0 || x.skipsSaved > 0.001)
    .sort((a, b) => b.gain - a.gain || b.skipsSaved - a.skipsSaved);

  // Overslaan: taken die (veel) minder dan gemiddeld opleveren en die je vaak krijgt
  const skipAdvice = keep.filter((r) => r.xpTask < avgXpPerTask * 0.5).sort((a, b) => b.p - a.p || a.xpTask - b.xpTask)
    .map((r) => ({ n: r.n, p: r.p, xpTask: r.xpTask }));

  return {
    rows: rows.sort((a, b) => b.p - a.p || b.xpTask - a.xpTask || a.n.localeCompare(b.n)),
    totalWeight: W, poolSize: pool.length, avgXpPerTask, skipRate, skipsPerTask,
    pointsPerTask: skipsPerTask != null ? skipsPerTask * skipCost : null,
    blockAdvice: blockAdvice.slice(0, 6), skipAdvice: skipAdvice.slice(0, 6),
    locked: rows.filter((r) => r.eligible === false).length, unknown: rows.filter((r) => r.eligible == null).length,
  };
}

// Leesbare eis: "60 Slayer (jij 52)", "quest Cabin Fever", "één van: …"
export function missingLabel(m) {
  if (m.kind === 'skill') return `${m.level} ${m.skill}${m.have != null ? ` (jij ${m.have})` : ''}`;
  if (m.kind === 'combat') return `combat ${m.level}${m.have != null ? ` (jij ${m.have})` : ''}`;
  if (m.kind === 'quest') return `${m.label || m.n}${m.partial ? ' (begonnen is genoeg)' : ''}`;
  if (m.kind === 'anyOf') return `één van: ${m.alts.map((q) => `${q.n}${q.partial ? ' (begonnen)' : ''}`).join(' / ')}`;
  return String(m.n || '');
}

// ---------- de takentabel van de wiki lezen (HTML van action=parse) ----------
const strip = (h) => String(h || '')
  // Skill-eisen als <span data-skill="Slayer" data-level="60"> → "60 Slayer"
  .replace(/<[^>]*data-skill="([^"]+)"[^>]*data-level="(\d+)"[^>]*>/g, ' $2 $1 ')
  .replace(/<br\s*\/?>/gi, ', ')
  .replace(/<img[^>]*alt="([^"]*)"[^>]*>/gi, (_, alt) => ` ${alt.replace(/\.(png|gif|svg)$/i, '').replace(/[-_ ]?icon$/i, '').replace(/_/g, ' ')} `)
  .replace(/<sup[\s\S]*?<\/sup>/gi, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#039;/g, "'").replace(/&quot;/g, '"')
  .replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim()
  // "60 Slayer Slayer" / "60 Slayer 60" (data-skill plus het icoon of het getal nog eens) → "60 Slayer"
  .replace(/\b(\d{1,3}) ([A-Z][a-z]+)(?: (?:\2|\1)\b)+/g, '$1 $2');
const num = (s) => { const n = Number(String(s ?? '').replace(/[, ]/g, '')); return Number.isFinite(n) && String(s ?? '').trim() !== '' ? n : null; };

// Geeft [{ n, a, cb, xp, u, w }] of [] als de tabel niet te vinden is.
// Kolommen: Monster | Amount (min, max) | Combat level (min, max) | Slayer experience (min, max) | Unlock requirements | Weighting.
// Staat min = max, dan gebruikt de wiki één cel met colspan="2": die vullen we aan.
export function parseSlayerTable(html) {
  const tables = String(html || '').match(/<table[\s\S]*?<\/table>/gi) || [];
  const table = tables.find((t) => /Weighting/i.test(t) && /Slayer experience/i.test(t)) || tables.find((t) => /Weighting/i.test(t));
  if (!table) return [];
  const out = [];
  for (const tr of table.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
    if (/<th/i.test(tr) && !/<td/i.test(tr)) continue;
    const cells = [];
    const raws = [];
    for (const m of tr.matchAll(/<t([dh])([^>]*)>([\s\S]*?)<\/t\1>/gi)) {
      const span = Number((m[2].match(/colspan="?(\d+)/i) || [])[1]) || 1;
      const txt = strip(m[3]);
      for (let i = 0; i < span; i++) { cells.push(txt); raws.push(m[3]); }
    }
    if (cells.length < 9) continue;
    const c = cells.slice(-9);
    const w = num(c[8]);
    // Naam zonder plaatjes (een monster-icoon heeft zijn bestandsnaam als alt)
    const name = strip(String(raws[raws.length - 9]).replace(/<img[^>]*>/gi, '')).replace(/\s*\[.*?\]\s*/g, '').trim();
    if (w == null || !name || /^total/i.test(name)) continue;
    const pair = (x, y) => { const a = num(x); const b = num(y); return a == null && b == null ? null : [a ?? b, b ?? a]; };
    out.push({ n: name, a: pair(c[1], c[2]) || [0, 0], cb: pair(c[3], c[4]) || [0, 0], xp: pair(c[5], c[6]) || [0, 0], u: c[7], w });
  }
  return out;
}
