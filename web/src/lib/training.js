// Trainingsadvies: kies uit tick.'s eigen methodes (data/training/<game>.json) wat nu bij jou past.
import { DEC } from './lang.js';
import { getJSON, useAsync } from './api.js';
import { questStatus } from './wiki.js';
import { xpFor, levelFor } from './xp.js';
import { skillMax } from './games.js';

export const KIND = {
  best: { label: 'Best choice', short: 'Beste', icon: 'star' },
  afk: { label: 'AFK', short: 'AFK', icon: 'clock' },
  cheap: { label: 'Goedkoop', short: 'Goedkoop', icon: 'coins' },
  iron: { label: 'Ironman', short: 'Ironman', icon: 'shield' },
  alt: { label: 'Ook goed', short: 'Alternatief', icon: 'route' },
};
const ORDER = ['best', 'afk', 'cheap', 'iron', 'alt'];
export const EFFORT = { actief: 'Actief', gemiddeld: 'Gemiddeld', afk: 'AFK' };

export function useTraining(game) {
  return useAsync(() => getJSON(`/api/${game}/training`, 30 * 60e3), [game], { enabled: !!game });
}

// Past een methode bij dit level? Een range die tot de max loopt, geldt ook óp de max.
const inRange = (m, lvl, cap) => lvl >= m.from && (lvl < m.to || (m.to >= cap && lvl <= m.to));

// Wat mis je nog voor deze methode? Leeg = je kunt hem doen. null-status van een quest = onbekend.
export function missingFor(m, { levels, quests }) {
  const out = [];
  for (const [s, need] of Object.entries(m.req?.skills || {})) {
    const have = levels?.[s];
    // Onbekend level (geen RSN, of spelerdata niet geladen): niet stilletjes als "gehaald" tellen
    if (have == null) out.push({ type: 'skill', skill: s, need, unknown: true });
    else if (have < need) out.push({ type: 'skill', skill: s, need, have });
  }
  for (const q of m.req?.quests || []) {
    const st = questStatus(quests, q);
    if (st === 'done') continue;
    if (st === 'started' && m.req.partial) continue;
    if (st == null) { out.push({ type: 'quest', quest: q, unknown: true, partial: !!m.req.partial }); continue; }
    out.push({ type: 'quest', quest: q, status: st, partial: !!m.req.partial });
  }
  return out;
}

const avg = (xph) => (xph?.length ? (xph[0] + (xph[1] ?? xph[0])) / 2 : null);

// Uren tot een doel-XP met deze methode (gemiddelde van de XP-range)
export function hoursTo(m, xp, targetXp) {
  const r = avg(m.xph);
  if (!r || xp == null || targetXp <= xp) return null;
  return (targetXp - xp) / r;
}

// Alles voor één skill op jouw level: picks per soort, wat daarna komt, en of je het kunt doen
export function advise(data, { game, skill, level, xp, levels, quests, iron }) {
  const s = data?.skills?.[skill];
  if (!s) return null;
  const cap = skillMax(game, skill);
  const lvl = level ?? 1;
  // Ironman-methodes (kind 'iron') alleen voor ironmen: anders kan zo'n methode als "beste haalbare" bovenkomen
  const fits = s.methods.filter((m) => inRange(m, lvl, cap) && (!iron || m.iron !== false) && (iron || m.kind !== 'iron'));
  // Op de max telt een range die daar eindigt ook mee; begint er óp dit level een methode van dezelfde soort,
  // dan gaat die voor (Cooking 99: sailfish 99+ in plaats van de methode tot 99).
  const here = fits.filter((m) => !(lvl >= m.to && fits.some((o) => o !== m && o.kind === m.kind && o.from === lvl)));
  const withMiss = (m) => ({ ...m, missing: missingFor(m, { levels, quests }) });
  const all = here.map(withMiss);
  // Per soort de eerste die je kunt doen; anders de eerste (met wat je mist)
  const picks = [];
  for (const k of ORDER) {
    if (k === 'iron' && !iron) continue;
    const list = all.filter((m) => m.kind === k);
    if (!list.length) continue;
    const can = list.find((m) => !m.missing.some((x) => !x.unknown));
    picks.push({ kind: k, m: can || list[0], others: list.filter((x) => x !== (can || list[0])) });
  }
  // Is er een 'beste' die je (nog) niet kunt doen? Dan wordt de beste haalbare de hoofdkeuze en tonen we de geblokkeerde als doel.
  const best = picks.find((p) => p.kind === 'best');
  let main = best?.m || picks[0]?.m || null;
  let blocked = null;
  if (main && main.missing.some((x) => !x.unknown)) {
    const doable = all.find((m) => m !== main && !m.missing.some((x) => !x.unknown));
    if (doable) { blocked = main; main = doable; }
  }
  // Wat er hierna komt: de eerstvolgende 'best'-methodes boven je level
  const next = s.methods
    .filter((m) => m.kind === 'best' && m.from > lvl && (!iron || m.iron !== false))
    .sort((a, b) => a.from - b.from)
    .filter((m, i, arr) => arr.findIndex((x) => x.from === m.from) === i)
    .slice(0, 4)
    .map(withMiss);
  // Volgende mijlpaal: waar de huidige range eindigt, of je volgende level
  const until = main ? Math.min(main.to >= cap ? cap : main.to, cap) : Math.min(lvl + 1, cap);
  const nextAt = next[0]?.from ?? null;
  const target = Math.max(lvl + 1, Math.min(until, nextAt ?? until));
  return {
    s,
    cap,
    level: lvl,
    main,
    blocked,
    picks: picks.filter((p) => p.m !== main && p.m !== blocked),
    next,
    target: target <= cap ? target : null,
    hours: main && xp != null && target <= cap ? hoursTo(main, xp, xpFor(target, skill)) : null,
    stale: daysSince(s.checked) > 60,
  };
}

export const daysSince = (d) => (d ? (Date.now() - Date.parse(d)) / 864e5 : Infinity);

// Tijdelijke content (events, Double XP) die vandaag loopt. Datums zijn YYYY-MM-DD en tellen inclusief.
export function activeTemp(s, today = new Date().toISOString().slice(0, 10)) {
  return (s?.temp || []).filter((t) => t?.until && t.until >= today && (!t.from || t.from <= today));
}

// Laatste aanpassingen van de meta-scout aan deze skill (nieuwste eerst)
export const recentLog = (s, n = 2) => (Array.isArray(s?.log) ? s.log.slice(0, n) : []);

// Mooie XP/u: 880K–1M
export function fmtXph(xph, short) {
  if (!xph?.length) return null;
  return xph.length > 1 && xph[1] !== xph[0] ? `${short(xph[0])}–${short(xph[1])}` : short(xph[0]);
}

export function fmtHours(h) {
  if (h == null) return null;
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 10) return `${h.toFixed(1).replace('.', DEC)} uur`;
  return `${Math.round(h)} uur`;
}

// Een melding over een verouderde methode, als vooraf ingevuld GitHub-issue (de meta-scout leest deze mee)
export function reportUrl({ game, skill, m, level, text }) {
  const title = `[meta] ${skill}: ${m ? m.title : 'advies'} (${game.toUpperCase()}, level ${level ?? '?'})`;
  const body = [
    `**Skill:** ${skill} (${game.toUpperCase()})`,
    `**Level:** ${level ?? '?'}`,
    m ? `**Methode in tick.:** ${m.title} (${m.from}–${m.to}, id \`${m.id}\`)` : null,
    '',
    '**Wat klopt er niet / wat doe jij nu?**',
    text || '',
    '',
    '_Gemeld vanuit tick. De wekelijkse meta-scout neemt dit mee._',
  ].filter((x) => x != null).join('\n');
  return `https://github.com/yuus27/tick-rs/issues/new?${new URLSearchParams({ title, body, labels: 'meta' })}`;
}

export { levelFor, xpFor };
