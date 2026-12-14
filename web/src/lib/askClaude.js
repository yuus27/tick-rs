// "Vraag Claude": vanaf elke pagina met één klik naar Claude, met een prompt die de juiste context al heeft.
//
// Een pagina registreert met useAskClaude(builder) wat er nu te vragen valt. De builder geeft terug:
//   { pagina, titel, vragen: ['…'], vraag, context: { Skill: 'Smithing', 'Doel-level': 55 }, data: ['regel', …], tools: ['rs3_xp_cost'] }
//   - context: korte ID's en getallen (altijd mee, ook met tick-tools)
//   - data:    een momentopname voor een Claude zónder tick-tools (bijv. de app op je telefoon)
//   - tools:   welke tick-tools Claude hiervoor het best kan gebruiken
// buildPrompt() maakt daar de tekst van, en houdt geheimen (sleutels, koppelcode, paden, IP's) eruit.
import { useEffect, useRef } from 'react';
export { TEMPLATES } from '../../../server/shared/prompts.js';

export const DEFAULT_PROFILE = 'Je bent mijn RuneScape 3-coach. Antwoord in het Nederlands, kort en concreet. Controleer feiten eerst met de tick-tools en de wiki, niet uit je geheugen. Noem bij elke stap ALLE eisen vooraf (levels, quests, items, toegang, veiligheidsmarges). Let op "crafted once"-regels (Necromancy-wapens en -robes). Bij GE-advies: kijk naar instant buy/sell, de spread en het volume; geen instant-aankopen van illiquide items.';

export const URL_MAX = 6000; // daarboven: kopiëren en een lege chat openen
export const SNAPSHOT_MAX = 2500; // momentopname zonder tick-tools
export const MONEY_PAGES = ['wealth', 'ge']; // alleen hier mogen cash en bezittingen mee (afgerond)

// Sleutels die nooit in een prompt horen, hoe een pagina ze ook noemt
const SECRET_KEY = /token|secret|password|passwd|wachtwoord|sleutel|koppelcode|pairing|auth|cookie|bearer|api[-_ ]?key|\bkey\b|\bcode\b|\bip\b|host|port|path|pad|map\b|dir|file|bestand|url|link/i;
const MONEY_KEY = /cash|bezitting|holding|vermogen|wealth|bank|net ?worth/i;

// Getal → "~40M": genoeg voor advies, niet je exacte saldo
export function roughGp(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  const a = Math.abs(v);
  const s = v < 0 ? '-' : '';
  if (a >= 1e9) return `~${s}${+(a / 1e9).toFixed(1)}B`.replace('.', ',');
  if (a >= 1e6) return `~${s}${Math.round(a / 1e6)}M`;
  if (a >= 1e3) return `~${s}${Math.round(a / 1e3)}K`;
  return `~${s}${Math.round(a)}`;
}

// Haal alles weg dat op een geheim, pad of adres lijkt. `secrets` = waarden die we kennen en die er nooit in mogen.
export function scrub(text, secrets = []) {
  let t = String(text ?? '');
  for (const s of secrets) if (s && String(s).length >= 6) t = t.split(String(s)).join('[verwijderd]');
  return t
    .replace(/\bBearer\s+\S+/gi, '[verwijderd]')
    .replace(/https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]|(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.[\d.]+)(?::\d+)?\S*/gi, '[lokaal adres]')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/g, '[IP]')
    .replace(/[?&#](?:code|token|key|k|pair|secret)=[^\s&#]+/gi, '')
    .replace(/(?:[A-Za-z]:\\|\\\\)[^\s"'<>|]*/g, '[pad]')
    .replace(/(?:^|[\s"'(])(?:~|\/(?:home|Users|root|tmp|var|etc|mnt|opt))\/[^\s"')]*/g, (m) => `${m[0] === '/' || m[0] === '~' ? '' : m[0]}[pad]`)
    .replace(/%[A-Z_]+%\\?[^\s"']*/g, '[pad]')
    .replace(/\b[A-Za-z0-9_-]{28,}\b/g, (m) => (/[0-9]/.test(m) && /[A-Za-z]/.test(m) ? '[verwijderd]' : m));
}

const fmtVal = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100)) : String(v));

// Context (korte ID's): geen geheimen, en geld alleen op de geld-pagina's, afgerond
export function cleanContext(context = {}, pagina = '') {
  const out = [];
  for (const [k, v] of Object.entries(context || {})) {
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (SECRET_KEY.test(k)) continue;
    if (MONEY_KEY.test(k)) {
      if (!MONEY_PAGES.includes(pagina)) continue;
      out.push([k, typeof v === 'number' ? roughGp(v) : String(v)]);
      continue;
    }
    out.push([k, Array.isArray(v) ? v.map(fmtVal).join(', ') : fmtVal(v)]);
  }
  return out;
}

const stamp = (d) => {
  const x = d instanceof Date ? d : new Date(d);
  return x.toLocaleString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

// Momentopname: regels tot maximaal SNAPSHOT_MAX tekens (de kop telt mee); wat niet past, valt eraf
export function snapshotBlock(data = [], { now = new Date(), max = SNAPSHOT_MAX } = {}) {
  const lines = (Array.isArray(data) ? data : String(data || '').split('\n')).map((l) => String(l).trim()).filter(Boolean);
  if (!lines.length) return '';
  const head = `Momentopname uit tick. (${stamp(now)}; kan inmiddels verouderd zijn):`;
  const tail = '- … (ingekort)';
  const out = [head];
  let len = head.length;
  for (let i = 0; i < lines.length; i++) {
    const line = `- ${lines[i]}`.slice(0, 400);
    const room = max - len - 1 - (i < lines.length - 1 ? tail.length + 1 : 0);
    if (line.length > room) { out.push(tail); break; }
    out.push(line);
    len += line.length + 1;
  }
  return out.join('\n');
}

// De prompt zelf
export function buildPrompt({ pagina = '', titel = '', vraag = '', context = {}, data = [], tools = [], mcp = false, profiel = DEFAULT_PROFILE, now = new Date(), secrets = [] } = {}) {
  const parts = [];
  const prof = String(profiel ?? '').trim();
  if (prof) parts.push(prof);
  parts.push(`Vraag${titel ? ` (vanuit tick., ${titel})` : ' (vanuit tick.)'}: ${String(vraag || '').trim() || 'Wat raad je me hier aan?'}`);
  const ctx = cleanContext(context, pagina);
  if (ctx.length) parts.push(`Context: ${ctx.map(([k, v]) => `${k}: ${v}`).join(' · ')}`);
  if (mcp) {
    const t = [...new Set(['get_account', ...(tools || [])])];
    parts.push(`Haal alle feiten (levels, quests, prijzen, wiki) zelf op met de tick-tools, bijvoorbeeld ${t.join(', ')} en read_wiki_page. Vertrouw niet op je geheugen en noem de wiki-pagina's die je gebruikt.`);
  } else {
    const snap = snapshotBlock(data, { now });
    if (snap) parts.push(snap);
    parts.push('Je hebt geen toegang tot tick. Controleer feiten op de RuneScape Wiki (runescape.wiki) en zeg het als iets in de momentopname niet lijkt te kloppen.');
  }
  return scrub(parts.join('\n\n'), secrets);
}

// Link naar Claude: de webversie of de desktopapp (claude://, vult de prompt alleen in, verstuurt niets).
// Te lang voor een URL? Dan kopiëren en een lege chat openen.
export function claudeLink(prompt, { target = 'web', max = URL_MAX } = {}) {
  const base = target === 'desktop' ? 'claude://claude.ai/new' : 'https://claude.ai/new';
  const url = `${base}?q=${encodeURIComponent(prompt)}`;
  if (url.length > max) return { url: base, tooLong: true, length: url.length };
  return { url, tooLong: false, length: url.length };
}

export const isClaudeUrl = (u) => /^(https:\/\/claude\.ai\/new|claude:\/\/claude\.ai\/new)(\?q=[^#\s]*)?$/.test(String(u || ''));

// Openen: in de desktop-app via de brug (shell.openExternal in Electron), anders via de browser
export async function openClaude(url) {
  if (!isClaudeUrl(url)) throw new Error('Geen geldige Claude-link');
  if (window.tick?.openClaude) return window.tick.openClaude(url);
  if (url.startsWith('claude://')) { window.location.href = url; return true; }
  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}

// ---------- registratie per pagina ----------
let current = null;
export function useAskClaude(builder) {
  const ref = useRef(builder);
  ref.current = builder;
  useEffect(() => {
    const entry = { get: () => ref.current?.() };
    current = entry;
    return () => { if (current === entry) current = null; };
  }, []);
}
export function currentAsk() {
  try { return current?.get() || null; } catch { return null; }
}
// Een kaart of rij opent de dialoog met een eigen vraag
export function askClaude(spec) {
  window.dispatchEvent(new CustomEvent('tick:ask', { detail: spec || null }));
}
