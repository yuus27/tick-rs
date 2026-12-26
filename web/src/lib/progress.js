// Progressie: hoeveel je nu doet tegenover de dag, week of maand ervoor.
// Alles komt uit de XP-momentopnames die tick. al bijhoudt (xptrack.js: per uur de laatste 2 dagen, per dag ruim een jaar),
// je sessies (speeltijd, quests) en voor RS3 het Adventurer's Log (quests).
import { DEC } from './lang.js';
import { levelFor, xpFor } from './xp.js';
import { skillMax } from './games.js';
import { xpMap } from './xptrack.js';
import { kindOf } from './advlog.js';

const DAY = 864e5;
const keyOf = (game, rsn) => `${game}:${String(rsn || '').toLowerCase()}`;
const sumXp = (m) => (m ? Object.values(m).reduce((a, v) => a + (v || 0), 0) : null);

// Alle momentopnames op volgorde (dag en uur door elkaar), plus "nu" als laatste.
// Met het Adventurer's Log (RS3) erbij worden gaten tussen metingen opgevuld met je level-ups (zie anchorTimeline).
export function timeline(hist, game, rsn, skills, now = Date.now(), log = null) {
  const h = hist?.[keyOf(game, rsn)];
  const seen = new Set();
  const all = [...(h?.daily || []), ...(h?.hourly || [])]
    .filter((s) => s && s.t && s.xp && !seen.has(s.t) && seen.add(s.t))
    .sort((a, b) => a.t - b.t)
    .map((s) => ({ t: s.t, xp: s.xp }));
  const cur = xpMap(skills);
  if (Object.keys(cur).length) all.push({ t: now, xp: cur });
  return anchorTimeline(all, log);
}

// ---------- inhaal-synchronisatie ----------
// Heeft tick. een tijd niet gemeten (de app stond uit), dan komt alle XP uit die tijd bij de eerstvolgende meting
// terecht: "vandaag" lijkt dan enorm. Waar het Adventurer's Log level-ups of XP-mijlpalen uit die tijd heeft, weten
// we wanneer een skill een bepaalde XP had; daar zetten we extra meetpunten (per skill rechtlijnig tussen de punten).
// Wat dan nog niet te plaatsen is, onthouden we als "gat": die XP telt bij de volgende meting, en periodes
// die zo'n gat bevatten krijgen de markering "inclusief inhaal-synchronisatie".
// Vanaf 6 uur zonder meting gebruiken we level-ups uit het log; pas vanaf 30 uur (je hebt een hele dag of meer
// niet gemeten) krijgt een periode de markering. Wie tick. elke avond opent, krijgt dus geen melding.
export const GAP_MS = 6 * 3600e3;
export const CATCHUP_MS = 30 * 3600e3;

// Ankerpunten uit het log: { t, skill, xp } (minimaal zoveel XP op dat moment)
export function logAnchors(log) {
  const out = [];
  for (const e of log || []) {
    const t = Date.parse(e?.date);
    if (!Number.isFinite(t)) continue;
    const txt = `${e.text || ''} ${e.details || ''}`;
    const lv = txt.match(/I levell?ed my ([A-Za-z]+) skill,? I am now level (\d+)/i);
    if (lv) { out.push({ t, skill: cap(lv[1]), xp: xpFor(Number(lv[2]), cap(lv[1])) }); continue; }
    const ms = txt.match(/at least (\d+) experience points in the ([A-Za-z]+) skill/i) || (() => { const m = String(e.text || '').match(/^(\d+)\s*XP in ([A-Za-z]+)/i); return m ? [m[0], m[1], m[2]] : null; })();
    if (ms) out.push({ t, skill: cap(ms[2]), xp: Number(ms[1]) });
  }
  return out.sort((a, b) => a.t - b.t);
}
const cap = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1).toLowerCase();

export function anchorTimeline(tl, log = null) {
  const gaps = [];
  if (!Array.isArray(tl) || tl.length < 2) { const r = tl || []; r.gaps = gaps; return r; }
  const anchors = logAnchors(log);
  const out = [tl[0]];
  for (let i = 0; i < tl.length - 1; i++) {
    const s = tl[i];
    const e = tl[i + 1];
    if (e.t - s.t > GAP_MS) {
      const mine = anchors.filter((a) => a.t > s.t && a.t < e.t && s.xp[a.skill] != null && e.xp[a.skill] != null && e.xp[a.skill] > s.xp[a.skill]);
      const by = {};
      for (const a of mine) (by[a.skill] ||= []).push({ t: a.t, xp: Math.min(e.xp[a.skill], Math.max(s.xp[a.skill], a.xp)) });
      // XP van een skill op moment T: rechtlijnig tussen de bekende punten (begin, ankers, eind)
      const at = (sk, T) => {
        const pts = [{ t: s.t, xp: s.xp[sk] }, ...by[sk], { t: e.t, xp: e.xp[sk] }];
        let prev = pts[0];
        for (const p of pts) {
          if (p.t === T) return p.xp;
          if (p.t > T) return Math.round(prev.xp + ((p.xp - prev.xp) * (T - prev.t)) / Math.max(1, p.t - prev.t));
          prev = p;
        }
        return prev.xp;
      };
      const times = [...new Set(mine.map((a) => a.t))].sort((a, b) => a - b);
      for (const T of times) {
        const xp = { ...s.xp };
        for (const sk of Object.keys(by)) xp[sk] = at(sk, T);
        out.push({ t: T, xp, syn: true });
      }
      // Wat niet te plaatsen is: skills zonder anker, en bij skills met ankers het stuk na het laatste anker
      const per = {};
      let total = 0;
      for (const [n, v] of Object.entries(e.xp)) {
        if (s.xp[n] == null) continue;
        const from = by[n] ? by[n][by[n].length - 1].xp : s.xp[n];
        const g = Math.max(0, v - from);
        if (g) { per[n] = g; total += g; }
      }
      gaps.push({ from: s.t, to: e.t, total, per, placed: Object.keys(by), long: e.t - s.t > CATCHUP_MS });
    }
    out.push(e);
  }
  out.gaps = gaps;
  return out;
}

// XP in [a, b) die uit een lang meetgat (meer dan 30 uur) komt dat vóór a begon, en dus deels van eerder kan zijn
export function catchUpIn(tl, a, b) {
  const hits = (tl?.gaps || []).filter((g) => g.long && g.total > 0 && g.to >= a && g.to < b && g.from < a);
  if (!hits.length) return null;
  return { xp: hits.reduce((t, g) => t + g.total, 0), since: Math.min(...hits.map((g) => g.from)), until: Math.max(...hits.map((g) => g.to)), skills: [...new Set(hits.flatMap((g) => Object.keys(g.per)))] };
}

// Je XP op moment T: de laatste meting op of vóór T
export function xpAt(tl, T) {
  let lo = 0;
  let hi = tl.length - 1;
  let hit = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (tl[mid].t <= T) { hit = tl[mid]; lo = mid + 1; } else hi = mid - 1;
  }
  return hit;
}

// Winst tussen a en b. Als er vóór a nog niets gemeten is, telt vanaf de eerste meting binnen de periode.
export function gainBetween(tl, a, b) {
  const end = xpAt(tl, b);
  if (!end) return null;
  let start = xpAt(tl, a);
  let partial = false;
  if (!start) {
    start = tl.find((s) => s.t > a && s.t <= b) || null;
    partial = true;
    if (!start) return null;
  }
  const per = {};
  let total = 0;
  for (const [n, v] of Object.entries(end.xp)) {
    const g = start.xp[n] != null ? Math.max(0, v - start.xp[n]) : 0;
    if (g) per[n] = g;
    total += g;
  }
  return { per, total, from: start.xp, to: end.xp, partial };
}

export function levelsBetween(game, from, to) {
  if (!from || !to) return 0;
  let n = 0;
  for (const [s, v] of Object.entries(to)) {
    if (from[s] == null) continue;
    n += Math.max(0, levelFor(v, s, skillMax(game, s)) - levelFor(from[s], s, skillMax(game, s)));
  }
  return n;
}

// ---------- periodes ----------
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const startOfWeek = (t) => { const d = new Date(startOfDay(t)); const wd = (d.getDay() + 6) % 7; return addDays(d.getTime(), -wd); };
const startOfMonth = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
const addMonths = (t, n) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); };
const addHours = (t, n) => { const d = new Date(t); d.setHours(d.getHours() + n); return d.getTime(); };

const DAYS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const dm = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };

// Begin, grenzen en namen per periode. Grenzen van de vorige periode lopen gelijk op (zelfde uur, dag of week erin).
export function periodOf(kind, now = Date.now()) {
  if (kind === 'day') {
    const cur = startOfDay(now);
    const prev = addDays(cur, -1);
    const edges = (s) => Array.from({ length: 13 }, (_, i) => addHours(s, i * 2));
    return { kind, cur, prev, curEdges: edges(cur), prevEdges: edges(prev), labels: Array.from({ length: 12 }, (_, i) => String(i * 2)), ticks: ['0:00', '6:00', '12:00', '18:00', '24:00'],
      curName: 'Vandaag', prevName: 'Gisteren', vsShort: 'gisteren', full: 'gisteren totaal', inPrev: 'gisteren', noun: 'dag', kicker: 'VANDAAG TEGEN GISTEREN', barsTitle: 'XP per 2 uur' };
  }
  if (kind === 'month') {
    const cur = startOfMonth(now);
    const prev = addMonths(cur, -1);
    const next = addMonths(cur, 1);
    const edges = (s, e) => [s, addDays(s, 7), addDays(s, 14), addDays(s, 21), addDays(s, 28), e].filter((x, i, a) => i === 0 || x > a[i - 1]);
    const mc = MONTHS[new Date(cur).getMonth()];
    const mp = MONTHS[new Date(prev).getMonth()];
    return { kind, cur, prev, curEdges: edges(cur, next), prevEdges: edges(prev, cur), labels: ['wk 1', 'wk 2', 'wk 3', 'wk 4', 'rest'], ticks: ['1', '8', '15', '22', '29'],
      curName: mc[0].toUpperCase() + mc.slice(1), prevName: mp[0].toUpperCase() + mp.slice(1), vsShort: mp, full: `heel ${mp}`, inPrev: `in ${mp}`, noun: 'maand', kicker: `${mc.toUpperCase()} TEGEN ${mp.toUpperCase()}`, barsTitle: 'XP per week' };
  }
  const cur = startOfWeek(now);
  const prev = addDays(cur, -7);
  const edges = (s) => Array.from({ length: 8 }, (_, i) => addDays(s, i));
  return { kind: 'week', cur, prev, curEdges: edges(cur), prevEdges: edges(prev), labels: DAYS, ticks: DAYS,
    curName: 'Deze week', prevName: 'Vorige week', vsShort: 'vorige week', full: 'hele vorige week', inPrev: 'vorige week', noun: 'week', kicker: 'DEZE WEEK TEGEN VORIGE WEEK', barsTitle: 'XP per dag',
    range: `${dm(cur)} t/m ${dm(addDays(cur, 6))}` };
}

// Quests die je in een periode afrondde: RS3 uit het Adventurer's Log, anders uit je sessies
export function questsBetween(game, log, sessions, a, b) {
  if (game === 'rs3' && log?.length) {
    return log.filter((e) => kindOf(e) === 'quest' && /^Quest complete/i.test(e.text || '') && Date.parse(e.date) >= a && Date.parse(e.date) < b).length;
  }
  let n = 0;
  for (const h of sessions || []) if ((h.end || 0) >= a && (h.end || 0) < b) n += (h.quests || []).length;
  return n;
}

// Speeltijd uit je sessies (het deel dat in de periode valt)
export function playtimeBetween(sessions, a, b) {
  let ms = 0;
  for (const h of sessions || []) {
    const s = Math.max(a, h.start || h.startedAt || 0);
    const e = Math.min(b, h.end || (h.startedAt ? Date.now() : 0));
    if (e > s) ms += e - s;
  }
  return ms;
}

export function compare(kind, { tl, game, log, sessions, now = Date.now() }) {
  const P = periodOf(kind, now);
  const elapsed = now - P.cur;
  const cur = gainBetween(tl, P.cur, now);
  const prev = gainBetween(tl, P.prev, P.cur);
  const mid = Math.min(P.cur, P.prev + elapsed);
  const prevSoFar = gainBetween(tl, P.prev, mid);
  const bucket = (edges, stop) => edges.slice(0, -1).map((a, i) => {
    const b = edges[i + 1];
    if (a >= stop) return null;
    const g = gainBetween(tl, a, Math.min(b, stop));
    return g ? g.total : null;
  });
  const curB = bucket(P.curEdges, now);
  const prevB = bucket(P.prevEdges, P.cur);
  const skills = new Set([...Object.keys(cur?.per || {}), ...Object.keys(prev?.per || {})]);
  const perSkill = [...skills].map((s) => ({ skill: s, cur: cur?.per?.[s] || 0, prev: prev?.per?.[s] || 0 })).sort((x, y) => y.cur - x.cur || y.prev - x.prev);
  return {
    P,
    cur: cur?.total ?? null,
    prev: prev?.total ?? null,
    prevSoFar: prevSoFar?.total ?? null,
    partialPrev: !!prev?.partial,
    // per onderdeel: nu, de vorige periode tot hetzelfde moment, en de hele vorige periode
    levels: { cur: levelsBetween(game, cur?.from, cur?.to), soFar: levelsBetween(game, prevSoFar?.from, prevSoFar?.to), prev: levelsBetween(game, prev?.from, prev?.to) },
    quests: { cur: questsBetween(game, log, sessions, P.cur, now + 1), soFar: questsBetween(game, log, sessions, P.prev, mid), prev: questsBetween(game, log, sessions, P.prev, P.cur) },
    play: { cur: playtimeBetween(sessions, P.cur, now), soFar: playtimeBetween(sessions, P.prev, mid), prev: playtimeBetween(sessions, P.prev, P.cur) },
    curB,
    prevB,
    perSkill,
    // XP die na een periode zonder metingen in één keer binnenkwam ("inclusief inhaal-synchronisatie")
    catchUp: { cur: catchUpIn(tl, P.cur, now + 1), soFar: catchUpIn(tl, P.prev, mid), prev: catchUpIn(tl, P.prev, P.cur) },
  };
}

// Is de huidige dag, week of maand nog leeg, dan de laatste periode waarin je wel speelde (hooguit een jaar terug)
const PAST = { day: ['Je laatste speeldag', 'De dag ervoor', 'de dag ervoor', 'hele dag ervoor'], week: ['Je laatste actieve week', 'De week ervoor', 'de week ervoor', 'hele week ervoor'], month: ['Je laatste actieve maand', 'De maand ervoor', 'de maand ervoor', 'hele maand ervoor'] };
export function lastActive(kind, opts) {
  const now = opts.now ?? Date.now();
  let end = periodOf(kind, now).cur;
  const first = opts.tl?.[0]?.t ?? now;
  for (let i = 0; i < (kind === 'day' ? 366 : kind === 'week' ? 53 : 12) && end > first; i++) {
    const p = periodOf(kind, end - 1);
    if (gainBetween(opts.tl, p.cur, end - 1)?.total > 0) {
      const c = compare(kind, { ...opts, now: end - 1 });
      const [curName, prevName, vsShort, full] = PAST[kind];
      const range = kind === 'day' ? new Date(p.cur).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' }) : kind === 'week' ? c.P.range : c.P.curName.toLowerCase();
      return { ...c, past: true, P: { ...c.P, curName, prevName, vsShort, full, range, kicker: `${range}`.toUpperCase() } };
    }
    end = p.cur;
  }
  return null;
}

// ---------- records ----------
// Beste dag, week en maand sinds tick. meet, en je langste en huidige reeks dagen met XP
export function records(tl, now = Date.now()) {
  if (tl.length < 2) return null;
  const first = tl[0].t;
  const best = (startFn, stepFn) => {
    let s = startFn(first);
    let top = null;
    while (s <= now) {
      const e = stepFn(s);
      const g = xpAt(tl, s) ? gainBetween(tl, s, Math.min(e, now)) : null;
      // Een periode met een inhaal-synchronisatie telt niet als record: die XP kan van eerder zijn
      if (g && g.total > 0 && !catchUpIn(tl, s, Math.min(e, now) + 1) && (!top || g.total > top.total)) top = { total: g.total, start: s, end: e };
      s = e;
    }
    return top;
  };
  const day = best(startOfDay, (s) => addDays(s, 1));
  const week = best(startOfWeek, (s) => addDays(s, 7));
  const month = best(startOfMonth, (s) => addMonths(s, 1));
  // Reeksen: dagen met meer XP aan het eind dan aan het begin
  let longest = 0;
  let run = 0;
  let current = 0;
  for (let s = addDays(startOfDay(first), 1); s <= now; s = addDays(s, 1)) {
    const g = gainBetween(tl, s, Math.min(addDays(s, 1), now));
    if (g && g.total > 0) { run += 1; longest = Math.max(longest, run); } else if (s < startOfDay(now)) run = 0;
    current = run;
  }
  return { day, week, month, longest, current, since: first };
}

// Een zin over hoe het ging. Een periode loopt nog, dus we vergelijken eerlijk: met hetzelfde moment in de vorige periode.
export function story(c, rec) {
  const base = storyOf(c, rec);
  if (!c.catchUp?.cur) return base;
  return { headline: base.headline, text: `${base.text} Let op: hier zit XP bij uit een tijd waarin tick. niet mat (inhaal-synchronisatie).`, catchUp: true };
}
function storyOf(c, rec) {
  const { P } = c;
  const K = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.', DEC)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1).replace('.', DEC)}K` : String(Math.round(v)));
  const top = c.perSkill[0];
  const topTxt = top && top.cur > 0 ? ` De meeste XP ging naar ${top.skill} (${K(top.cur)}).` : '';
  const isBest = rec?.[P.kind] && c.cur > 0 && rec[P.kind].start === P.cur && !c.catchUp?.cur;
  const nowTxt = P.kind === 'day' ? 'vandaag' : P.kind === 'week' ? 'deze week' : 'deze maand';
  const atTxt = P.kind === 'day' ? 'Gisteren rond deze tijd' : `Op dit moment ${P.vsShort}`;
  if (!c.cur) {
    if (c.prev) return { headline: `Nog niets gedaan ${nowTxt}`, text: `${P.prevName} werd het ${K(c.prev)} XP${c.prevSoFar ? `, en rond dit moment stond je al op ${K(c.prevSoFar)}` : ''}. Tijd om in te loggen.` };
    return { headline: 'Nog geen XP gemeten', text: 'Zodra je speelt en tick. je stats ophaalt, zie je hier hoe het gaat.' };
  }
  if (c.prev == null) return { headline: `${K(c.cur)} XP ${nowTxt}`, text: `Over ${P.vsShort} heeft tick. nog geen meting, dus er valt nog niet te vergelijken.${topTxt}` };
  const rest = c.prev - c.cur;
  if (isBest) return { headline: `Je beste ${P.noun} sinds tick. meet`, text: `${K(c.cur)} XP ${nowTxt}${c.prev ? `, tegen ${K(c.prev)} ${P.inPrev}` : ''}.${topTxt}` };
  if (c.prev && c.cur >= c.prev) return { headline: `Je hebt ${P.vsShort} al ingehaald`, text: `${K(c.cur)} XP ${nowTxt}, ${P.inPrev} werd het ${K(c.prev)}. Alles wat je nu doet is winst.${topTxt}` };
  const so = c.prevSoFar ?? 0;
  const goal = c.prev ? ` ${P.prevName} eindigde op ${K(c.prev)}: nog ${K(rest)} om dat te verslaan.` : '';
  if (c.cur > so * 1.05) return { headline: `Je loopt voor op ${P.vsShort}`, text: `${atTxt} had je ${K(so)}, nu ${K(c.cur)}.${goal}${topTxt}` };
  if (c.cur >= so * 0.95) return { headline: `Gelijk op met ${P.vsShort}`, text: `${atTxt} had je ook ${K(so)}.${goal}${topTxt}` };
  return { headline: `Je loopt achter op ${P.vsShort}`, text: `${atTxt} had je al ${K(so)}, nu ${K(c.cur)}.${goal}${topTxt}` };
}

// ---------- extra's per periode: GP, doelen en drops ----------
// Vermogen: de laatste stand vóór b min de laatste stand vóór a (null als er vóór a nog niets gemeten is)
export function wealthBetween(hist, a, b) {
  if (!Array.isArray(hist) || !hist.length) return null;
  let start = null;
  let end = null;
  for (const h of hist) { if (h.t <= a) start = h; if (h.t <= b) end = h; }
  return start && end ? end.total - start.total : null;
}
// Welk deel daarvan is alleen "geteld": je vulde je bank voor het eerst in, of zette een item erbij dat tick. nog niet kende.
// Dat is geen winst. Kocht je het item, dan ging er cash af en telt het niet mee.
export function countedBetween(w, a, b) {
  const hist = w?.hist, first = w?.counts?.[0]?.t ?? w?.count?.t ?? null;
  if (!Array.isArray(hist) || hist.length < 2) return 0;
  const seen = new Set(Object.keys(hist[0].q || {})); let sum = 0;
  for (let i = 1; i < hist.length; i++) {
    const p = hist[i - 1], c = hist[i], jump = Math.max(0, c.total - p.total), fresh = Object.keys(c.q || {}).filter((id) => !seen.has(id));
    for (const id of fresh) seen.add(id);
    if (p.t < a && c.t <= a) continue;
    if (c.t > b) break;
    if (first != null && first > p.t && first <= c.t) sum += jump;
    else if (fresh.length && jump) sum += Math.min(jump, fresh.reduce((x, id) => x + (c.px?.[id] || 0) * (c.q[id] || 0), 0));
  }
  return sum;
}
// Wat je echt verdiende: het verschil zonder wat je alleen invulde
export function earnedBetween(w, a, b) { const d = wealthBetween(w?.hist, a, b); return d == null ? null : d - countedBetween(w, a, b); }
export const goalsBetween = (goals, a, b) => (goals || []).filter((g) => g.doneAt && g.doneAt >= a && g.doneAt < b).length;
// Drops uit je Adventurer's Log: aantal en waarde (priceOfItem(naam) → prijs of null)
export function dropsBetween(log, a, b, kindOf, dropItem, priceOfItem) {
  let n = 0;
  let value = 0;
  for (const e of log || []) {
    const t = Date.parse(e.date);
    if (!(t >= a && t < b) || kindOf(e) !== 'drop') continue;
    n++;
    const it = dropItem(e);
    value += (it && priceOfItem(it)) || 0;
  }
  return { n, value };
}
// Hetzelfde voor nu, de vorige periode tot hetzelfde moment, en de hele vorige periode
export function threeWay(P, now, fn) {
  const mid = Math.min(P.cur, P.prev + (now - P.cur));
  return { cur: fn(P.cur, now + 1), soFar: fn(P.prev, mid), prev: fn(P.prev, P.cur) };
}
