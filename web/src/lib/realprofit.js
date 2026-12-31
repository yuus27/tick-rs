// Winst die je ook echt krijgt (RS3): de rekensom van de wiki, maar dan met jouw cash, de buy limit en wat er het laatste uur
// echt op de GE werd verhandeld. Rekent met één uur werk: de meeste buy limits gelden per vier uur, dus daarna is het vaak wachten.
import { curGame } from './games.js';
import { wikiApi, useAsync } from './api.js';
import { useMemo } from 'react';
import { RS3_BOSSES } from './bosses.js';

// "2500*25/100 + 5000*15/100" of "{{#expr:(3600 / 122 * 28) round 0}}" → getal. Alleen rekentekens, anders null.
export function sum(s) {
  const t = String(s ?? '').replace(/\{\{\s*#expr\s*:/gi, '(').replace(/\}\}/g, ')').replace(/\bround\s*\d+/gi, '').replace(/,/g, '').trim();
  if (!t || !/^[\d\s.+\-*/()]+$/.test(t)) return null;
  let i = 0; const c = t.replace(/\s+/g, '');
  const num = () => { if (c[i] === '-') { i++; return -num(); } if (c[i] === '(') { i++; const v = add(); if (c[i] !== ')') throw new Error('haakje'); i++; return v; } const m = /^\d*\.?\d+/.exec(c.slice(i)); if (!m) throw new Error('getal'); i += m[0].length; return Number(m[0]); };
  const mul = () => { let v = num(); while (c[i] === '*' || c[i] === '/') { const o = c[i++], w = num(); v = o === '*' ? v * w : v / w; } return v; };
  const add = () => { let v = mul(); while (c[i] === '+' || c[i] === '-') { const o = c[i++], w = mul(); v = o === '+' ? v + w : v - w; } return v; };
  try { const v = add(); return i === c.length && Number.isFinite(v) ? v : null; } catch { return null; }
}

// Een sjabloon opdelen in parameters; | in {{...}} en [[...]] telt niet mee
function params(t, at) {
  const out = {}; let d = 0, cur = '', k = at; const parts = [];
  for (; k < t.length; k++) {
    const two = t.slice(k, k + 2);
    if (two === '{{' || two === '[[') { d++; cur += two; k++; continue; }
    if (two === '}}' || two === ']]') { d--; if (d === 0) break; cur += two; k++; continue; }
    if (t[k] === '|' && d === 1) { parts.push(cur); cur = ''; } else cur += t[k];
  }
  for (const p of [...parts, cur].slice(1)) { const e = p.indexOf('='); if (e > 0) out[p.slice(0, e).trim().toLowerCase()] = p.slice(e + 1).trim(); }
  return out;
}
const yes = (v) => /^(y|yes|1|true)$/i.test(v || '');
// Alle tabellen op een methodepagina → [{ version, kph, inputs, outputs }] met aantallen per uur
export function parseTables(wikitext) {
  const t = String(wikitext || '').replace(/<!--[\s\S]*?-->/g, ''), out = [];
  for (const m of t.matchAll(/\{\{\s*Mmgtable\b/gi)) {
    const p = params(t, m.index), per = yes(p.isperkill), kph = sum(p.kph) ?? (per ? null : 1);
    if (!kph) continue;
    const read = (kind) => Array.from({ length: 40 }, (_, i) => i + 1).filter((i) => p[`${kind}${i}`]).map((i) => {
      const k = `${kind}${i}`, q = p[`${k}num`] == null || p[`${k}num`] === '' ? 1 : sum(p[`${k}num`]);
      return { n: p[k].replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').trim(), q: q == null ? null : per && !yes(p[`${k}isph`]) ? q * kph : q, v: p[`${k}value`] ? sum(p[`${k}value`]) : undefined };
    });
    out.push({ version: p.version || '', kph, inputs: read('input'), outputs: read('output') });
  }
  return out;
}
const norm = (s) => String(s || '').toLowerCase().trim();
// De tabel die bij deze rij hoort: "Making ghostly ink (Greater)" → versie Greater
export function tableFor(m, tables) {
  if (!tables?.length) return null;
  if (tables.length === 1) return tables[0];
  const name = norm(m.name);
  return [...tables].filter((t) => t.version && name.endsWith(`(${norm(t.version)})`))[0] || null;
}

const MIN_SELL = 5; // van iets zeldzaams verkoop je er maar een paar; dat het laatste uur niemand kocht zegt dan niets
// cash = je cash nu (null = niet ingevuld). Geeft { gp, cost, hours, limit, ... } voor één uur werk, of null als het niet eerlijk te rekenen is.
export function realProfit(t, { price, cash = null, taxPct = 2 }) {
  if (!t) return null;
  const row = (x) => (norm(x.n) === 'coins' ? { price: 1 } : x.v !== undefined ? { price: x.v } : price(x.n));
  const ins = t.inputs.map((x) => ({ ...x, r: row(x) })), outs = t.outputs.map((x) => ({ ...x, r: row(x) }));
  if ([...ins, ...outs].some((x) => x.q == null) || ins.some((x) => (x.r?.buy ?? x.r?.price) == null) || !outs.length) return null;
  const known = outs.filter((x) => (x.r?.sell ?? x.r?.price) != null);
  if (!known.length) return null;
  const cost = ins.reduce((a, x) => a + x.q * (x.r.buy ?? x.r.price), 0);
  const val = (x) => { const p = x.r.sell ?? x.r.price; return x.r.id == null || x.r.id === 995 ? p : p - Math.floor(p * taxPct / 100); };
  const main = [...known].sort((a, b) => b.q * val(b) - a.q * val(a))[0];
  // f = welk deel van een uur werk je kwijt kunt. De kleinste grens telt.
  const caps = [];
  // Grondstoffen die je in vier uur kunt kopen: hooguit de buy limit, en hooguit wat er langskomt
  for (const x of ins) if (x.q > 0 && x.r.id != null && x.r.id !== 995) {
    if (x.r.limit) caps.push({ why: 'limit', n: x.n, f: x.r.limit / x.q, have: x.r.limit, need: x.q });
    if (x.r.vol != null && x.q > MIN_SELL) caps.push({ why: 'supply', n: x.n, f: (x.r.vol * 4) / x.q, have: x.r.vol, need: x.q });
  }
  if (main.r.vol != null && main.q > MIN_SELL && main.r.id !== 995) caps.push({ why: 'demand', n: main.n, f: (main.r.vol * 4) / main.q, have: main.r.vol, need: main.q });
  const perHour = cost;
  if (cash != null && cost > 0) caps.push({ why: 'cash', f: cash / cost, have: cash, need: cost });
  const low = caps.sort((a, b) => a.f - b.f)[0], f = Math.max(0, Math.min(1, low ? low.f : 1));
  const cap = (x) => (x === main || x.r.vol == null || x.q * f <= MIN_SELL || x.r.id === 995 ? x.q * f : Math.min(x.q * f, x.r.vol * 4));
  const income = known.reduce((a, x) => a + cap(x) * val(x), 0), gp = income - cost * f;
  // Komt het geld uit iets zeldzaams, en leg je er zelf in, dan is het een gok
  const rare = known.filter((x) => x.q / t.kph < 0.2).reduce((a, x) => a + x.q * val(x), 0), all = known.reduce((a, x) => a + x.q * val(x), 0);
  const limit = low && low.f < 0.999 ? low : null;
  const state = f < 0.02 ? (low.why === 'demand' ? 'unsold' : low.why === 'supply' ? 'nosupply' : low.why === 'limit' ? 'limit' : 'cash') : gp <= 0 ? 'loss' : limit?.why === 'cash' ? 'cash' : cost > 0 && rare > all * 0.6 ? 'luck' : limit ? limit.why : 'ok';
  return { gp: Math.max(0, Math.round(gp)), loss: gp <= 0, cost: Math.round(perHour * f), fullCost: Math.round(perHour), hours: f, limit, state, out: main.n, share: cash > 0 ? (perHour * f) / cash : null };
}
// Mag deze methode vooraan? Niets wat je niet verkocht of betaald krijgt
export const worth = (r) => !r || !['unsold', 'nosupply', 'loss'].includes(r.state) && !(r.state === 'cash' && r.hours < 0.25);
export const gpOf = (m) => (m.real ? m.real.gp : m.profit);

// De boss die bij een methode hoort: "Killing Nex: Angel of Death" → aod. De langste naam wint.
export function bossOfMethod(name) {
  if (curGame() !== 'rs3') return null;
  const t = norm(name).replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ');
  if (!/\bkill|\bboss|\bfight|\bdefeat/.test(t)) return null;
  const clean = (n) => norm(n).replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').replace(/^the /, '');
  return RS3_BOSSES.flatMap((b) => [b.n, b.s, ...(b.al || [])].filter(Boolean).map((n) => ({ b, n: clean(n) }))).filter((x) => x.n.length > 2 && new RegExp(`\\b${x.n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(t)).sort((a, b) => b.n.length - a.n.length)[0]?.b || null;
}

// Wikitekst van veel pagina's tegelijk (hooguit 550 tekens aan titels per keer) → { titel: tabellen }
export async function loadTables(titles) {
  const groups = [[]];
  for (const t of [...new Set(titles)]) { const g = groups[groups.length - 1]; if (g.join('|').length + t.length > 550 || g.length >= 40) groups.push([t]); else g.push(t); }
  const out = {};
  await Promise.all(groups.filter((g) => g.length).map(async (g) => {
    const r = await wikiApi('rs3', { action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: g.join('|'), redirects: '1' }, 6 * 3600e3).catch(() => null);
    for (const p of r?.query?.pages || []) { const w = p.revisions?.[0]?.slots?.main?.content; if (w) { const l = parseTables(w); out[p.title] = l; for (const d of r.query.redirects || []) if (d.to === p.title) out[d.from] = l; } }
  }));
  return out;
}
export const methodOk = (m) => m.profit > 0 && (m.status === 'ok' || m.status === 'stretch');

// judged = methodes met hun levels en quests; weak = Set met keys van bosses die je nog niet aankunt
export function addReal(judged, { tables, book, cash, taxPct, weak = new Set() }) {
  return judged.map((m) => {
    const b = bossOfMethod(m.name), hard = b && weak.has(b.key) ? b : null;
    const real = book && tables ? realProfit(tableFor(m, tables[m.title]), { price: (n) => book.byName?.[norm(n)] || null, cash, taxPct }) : null;
    return { ...m, real, hardBoss: hard };
  });
}
// Alleen voor RS3: op de OSRS-wiki rekent tick. al met gestructureerde gegevens
export function useRealMethods(judged, { on: want = true, book, cash = null, settings, weak }) {
  const on = want && curGame() === 'rs3';
  const titles = useMemo(() => (on ? [...new Set(judged.filter((m) => methodOk(m) && m.title).sort((a, b) => b.profit - a.profit).slice(0, 80).map((m) => m.title))] : []), [on, judged]);
  const t = useAsync(() => loadTables(titles), [titles.join('|')], { enabled: titles.length > 0 });
  const list = useMemo(() => (on ? addReal(judged, { tables: t.data, book, cash, taxPct: Number(settings?.rs3TaxPct ?? 2), weak }) : judged), [on, judged, t.data, book, cash, settings, weak]);
  return { list, loading: titles.length > 0 && !t.data && !t.error };
}
