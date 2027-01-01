// Wat deed je en wanneer? Eén lijst uit alles wat een datum heeft: het Adventurer's Log, je sessies,
// de momentopnames van je XP en killcounts, en wat tick. zelf zag verschijnen (quests en achievements).
import { levelFor } from './xp.js';
import { kindOf } from './advlog.js';

const DAY = 864e5, RUIM = 1.5 * DAY;
const low = (s) => String(s || '').toLowerCase().replace(/ \(miniquest\)$/, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Onthoudt wanneer iets voor het eerst op je account stond. De eerste keer is het beginpunt: daarvan is geen datum.
// lists: { quest: [namen], ach: [ids], ca: [ids] } · geeft null als er niets nieuws is
export function noteSeen(prev, lists, now = Date.now()) {
  const out = { ...(prev || {}) }; let changed = false;
  for (const [k, list] of Object.entries(lists)) {
    if (!list?.length) continue;
    const cur = prev?.[k];
    if (!cur) { out[k] = { base: [...list], at: [], c: now }; changed = true; continue; }
    const had = new Set([...cur.base, ...cur.at.map((x) => x[0])]), fresh = list.filter((x) => !had.has(x));
    // Ineens heel veel nieuw: dan was de vorige lijst niet compleet. Daar hoort geen datum bij.
    if (fresh.length > 25) out[k] = { ...cur, base: [...cur.base, ...fresh], c: now };
    else if (fresh.length) out[k] = { ...cur, at: [...cur.at, ...fresh.map((x) => [x, cur.c, now])], c: now };
    else if (now - cur.c > 3 * 36e5) out[k] = { ...cur, c: now };
    else continue;
    changed = true;
  }
  return changed ? out : null;
}

// Uit de momentopnames: levels en kills, met de tijd ertussen als het niet precies bekend is
export function climbs(snaps, cap = () => 99) {
  const out = [], trained = new Map();
  const list = [...(snaps || [])].filter((s) => s?.t && s.xp).sort((a, b) => a.t - b.t);
  for (let i = 1; i < list.length; i++) {
    const p = list[i - 1], n = list[i]; if (n.t === p.t) continue;
    for (const [s, x] of Object.entries(n.xp)) {
      const was = p.xp[s]; if (was == null || x <= was) continue;
      trained.set(s, { k: 'skill', name: s, a: p.t, t: n.t, xp: x - was });
      const top = cap(s), a = levelFor(was, s, top), b = levelFor(x, s, top);
      for (let l = Math.max(a + 1, b - 20); l <= b; l++) out.push({ k: 'level', name: s, n: l, a: p.t, t: n.t });
    }
    if (p.kc && n.kc) for (const [name, v] of Object.entries(n.kc)) {
      const d = v - (p.kc[name] ?? 0); if (d <= 0) continue;
      const clue = name.match(/^Clue Scrolls \((\w+)\)/i);
      if (clue && clue[1].toLowerCase() !== 'all') out.push({ k: 'clue', name: clue[1].toLowerCase(), n: d, a: p.t, t: n.t });
      else if (!clue && !/^(LMS|Bounty|PvP|Soul Wars|League|Deadman|Collections|Rifts)/i.test(name)) out.push({ k: 'kill', name, n: d, a: p.t, t: n.t });
    }
  }
  return { list: out, trained: [...trained.values()].sort((a, b) => b.t - a.t || b.xp - a.xp) };
}

// Regels uit het log die tick. verder niet leest, maar waar je wel naar kunt vragen
const rest = (raw) => (raw || []).flatMap((e) => {
  const t = Date.parse(e?.date), x = `${e?.text || ''} ${e?.details || ''}`; if (!t || ['drop', 'kill', 'level', 'quest'].includes(kindOf(e))) return [];
  if (/treasure trail|clue scroll/i.test(x)) return [{ k: 'clue', name: x.match(/\b(easy|medium|hard|elite|master)\b/i)?.[1].toLowerCase() || '', n: 1, t }];
  return /archaeolog|artefact/i.test(x) ? [{ k: 'art', name: String(e.text).replace(/\.$/, ''), t }] : [];
});

// Alles bij elkaar, nieuwste eerst. Wat op twee plekken staat telt één keer, met de preciesste datum.
export function pastEvents({ log = [], raw = null, sessions = [], snaps = null, seen = null, cap } = {}) {
  const C = climbs(snaps, cap), best = new Map(), put = (e, key) => { const o = best.get(key), ruim = (x) => x.t - (x.a ?? x.t); if (!o || ruim(e) < ruim(o)) best.set(key, { ...o, ...e, a: e.a }); };
  let i = 0; const loose = (e) => best.set(`#${i++}`, e), had = (k) => [...log, ...C.list].some((e) => e.k === k);
  for (const e of log) { if (e.k === 'quest') put(e, `quest|${low(e.name)}`); else if (e.k === 'level') put(e, `level|${e.name}|${e.n}`); else if (e.k === 'kill' || e.k === 'drop') loose(e); }
  for (const e of rest(raw)) loose(e);
  const kills = had('kill');
  for (const s of sessions) {
    for (const q of s.quests || []) put({ k: 'quest', name: q, a: s.start, t: s.end }, `quest|${low(q)}`);
    for (const x of s.skills || []) for (let l = Math.max((x.from ?? x.to) + 1, x.to - 20); l <= x.to; l++) put({ k: 'level', name: x.skill, n: l, a: s.start, t: s.end }, `level|${x.skill}|${l}`);
    if (!kills) for (const x of s.kills || []) loose({ k: 'kill', name: x.name, n: x.n, a: s.start, t: s.end });
  }
  for (const e of C.list) if (e.k === 'level') put(e, `level|${e.name}|${e.n}`); else loose(e);
  for (const [name, a, t] of seen?.quest?.at || []) put({ k: 'quest', name, a, t }, `quest|${low(name)}`);
  for (const k of ['ach', 'ca']) for (const [id, a, t] of seen?.[k]?.at || []) loose({ k, id, a, t });
  const tr = new Map(C.trained.map((x) => [x.name, x]));
  for (const s of sessions) for (const x of s.skills || []) if (x.xp > 0 && !(tr.get(x.skill)?.t >= s.end)) tr.set(x.skill, { k: 'skill', name: x.skill, a: s.start, t: s.end, xp: x.xp });
  for (const e of log) if (e.k === 'level' && !(tr.get(e.name)?.t >= e.t)) tr.set(e.name, { k: 'skill', name: e.name, t: e.t, xp: 0 });
  // Een level haal je na het vorige en voor het volgende: dat maakt een ruime schatting een stuk preciezer
  const per = new Map(); for (const e of best.values()) if (e.k === 'level') per.set(e.name, [...(per.get(e.name) || []), e]);
  for (const l of per.values()) { l.sort((a, b) => a.n - b.n); for (let j = l.length - 2; j >= 0; j--) if (l[j].t > l[j + 1].t) l[j].t = l[j + 1].t; for (let j = 1; j < l.length; j++) if (l[j].a != null && l[j].a < (l[j - 1].a ?? l[j - 1].t)) l[j].a = Math.min(l[j].t, l[j - 1].a ?? l[j - 1].t); }
  for (const e of best.values()) { const x = e.k === 'level' && e.a == null && tr.get(e.name); if (x?.a != null && e.t > x.a && e.t <= x.t) tr.set(e.name, { ...x, a: e.t }); }
  const at = (e) => (e.vague ? (e.a + e.t) / 2 : e.t), sort = (l) => l.map((e) => (e.a != null && e.t - e.a > RUIM ? { ...e, vague: true } : e)).sort((a, b) => at(b) - at(a) || (b.n || 0) - (a.n || 0));
  return sort([...best.values(), ...tr.values()]);
}
