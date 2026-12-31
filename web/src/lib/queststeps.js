// Quest helper: maakt van een quick guide van de wiki losse stappen, met chatkeuzes, plekken en waarschuwingen.
// Werkt op de DOM (het resultaat van toDoc, of kale wiki-HTML) en levert gewone data op, zodat ook het kleine venster het kan lezen.

const clean = (s) => String(s || '').replace(/[\u00a0\s]+/g, ' ');
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const titleOf = (a) => a.getAttribute('data-title') || (/^\/w\/(?!File:|Category:|Template:|Special:)[^?#]+/.test(a.getAttribute('href') || '') ? decodeURIComponent(a.getAttribute('href').slice(3).split(/[?#]/)[0]).replace(/_/g, ' ') : null);
const WARN = /^(?:warning|beware|be careful|caution|do not|don't|make sure|be sure|ensure|important)\b/i;
const FIGHT = /\b(?:kill|defeat|slay)\b|\bfight\b(?! arena)/i;

// Coördinaten uit een kaart of kaartlink van de wiki (ook nadat toDoc er een eigen kaartje van maakte)
function pointOf(el) {
  let x = Number(el.getAttribute('data-lon') ?? NaN), y = Number(el.getAttribute('data-lat') ?? NaN), plane = Number(el.getAttribute('data-plane')) || 0, mapId = Number(el.getAttribute('data-mapid') ?? -1);
  if (!el.hasAttribute('data-lon')) {
    const q = new URLSearchParams((el.getAttribute('href') || '').split('?')[1] || '');
    x = Number(q.get('x') || NaN); y = Number(q.get('y') || NaN); plane = Number(q.get('p')) || 0; mapId = Number(q.get('m') ?? -1);
  }
  return x > 0 && y > 0 ? { x: Math.round(x), y: Math.round(y), plane, mapId } : null;
}
const MAPS = 'a.mw-kartographer-maplink, .mw-kartographer-map, a.tk-mapcard, a.tk-maplink';

// Chatkeuzes: elk blok is een rij knoppen die je na elkaar kiest
function chatOf(el) {
  const out = [];
  for (const c of el.querySelectorAll('.chat-options')) {
    for (const s of c.querySelectorAll('.chat-options-underline')) {
      const k = clean(s.textContent).trim(), t = clean(s.getAttribute('title')).trim();
      if (!k && !t) continue;
      out.push(k === '✓' || /^\[?accept quest\]?$/i.test(t) ? { k: 'Accept', t: '' } : { k, t: t === k ? '' : t });
    }
  }
  return out;
}

// Tekst met links als stukjes: ['Talk to ', { t: 'King', to: 'King Narnode Shareen' }, '.']
function tokens(el) {
  const out = [];
  const push = (t, to, b) => { if (!t) return; const last = out[out.length - 1]; if (!to && typeof last === 'string') out[out.length - 1] = last + t; else out.push(to ? { t, to } : t); };
  const walk = (n, to) => {
    if (n.nodeType === 3) return push(clean(n.nodeValue), to);
    if (n.nodeType !== 1) return undefined;
    if (n.tagName === 'BR') return push(' ', null);
    if (n.tagName === 'IMG') { const a = clean(n.getAttribute('alt')).replace(/\.(png|gif|jpg)$/i, '').trim(); return n.closest('.fairycode, .fairy-code, .keypress') && a ? push(a, to) : undefined; }
    const own = n.tagName === 'A' ? titleOf(n) : null;
    if (own && !n.textContent.trim() && n.querySelector('img') && !/^(?:Members|Quest|Chat)/.test(own)) return push(own, own);
    if (n.matches?.('.scp[data-skill]') && !new RegExp(n.getAttribute('data-skill'), 'i').test(n.textContent)) push(`${n.getAttribute('data-skill')} `, null);
    for (const c of n.childNodes) walk(c, own || to);
    return undefined;
  };
  for (const c of el.childNodes) walk(c, null);
  return tidy(out);
}
const txt = (tok) => tok.map((x) => (typeof x === 'string' ? x : x.t)).join('');
// Losse haakjes en spaties die overblijven als een icoon, kaart of chatblok eruit is
function tidy(tok) {
  let out = tok.map((x) => (typeof x === 'string' ? x.replace(/\(\s*[,;]?\s*\)/g, '').replace(/\[\s*\]/g, '').replace(/\s+([.,;:!?])/g, '$1').replace(/\s{2,}/g, ' ') : x)).filter((x) => (typeof x === 'string' ? x : x.t));
  if (typeof out[0] === 'string') out[0] = out[0].replace(/^[\s•*†–;,-]+(?:(?:and )?then\s+)?/, '');
  const n = out.length - 1;
  if (typeof out[n] === 'string') out[n] = out[n].replace(/[\s(,;†‡]+$/, '');
  out = out.filter((x) => (typeof x === 'string' ? x : x.t));
  // Icoon met dezelfde naam ernaast: één keer is genoeg
  out = out.filter((x, i) => !(typeof x !== 'string' && [out[i + 1], typeof out[i + 1] === 'string' && !out[i + 1].trim() ? out[i + 2] : null].some((y) => y && typeof y !== 'string' && y.to === x.to && x.t === x.to)));
  for (let i = 1; i < out.length; i++) if (typeof out[i] === 'string' && typeof out[i - 1] !== 'string') out[i] = out[i].replace(/^\s+([.,;:!?])/, '$1');
  return out;
}
function cut(tok, at) {
  const a = [], b = []; let n = 0;
  for (const x of tok) {
    const t = typeof x === 'string' ? x : x.t, mk = (s) => (typeof x === 'string' ? s : { ...x, t: s });
    if (n + t.length <= at) a.push(x); else if (n >= at) b.push(x); else { a.push(mk(t.slice(0, at - n))); b.push(mk(t.slice(at - n))); }
    n += t.length;
  }
  return [tidy(a), tidy(b)];
}
// De eerste zin is de stap zelf, de rest is uitleg. "St. " en "Dr. " zijn geen einde van een zin.
export function split(tok) {
  const s = txt(tok);
  for (const m of s.matchAll(/[.!?]["')\]]?\s+(?=["'(]?[A-Z0-9])/g)) {
    if (/\b(?:st|dr|mr|mrs|ms|no|vs|e\.g|i\.e|approx|lvl)$/i.test(s.slice(0, m.index)) || m.index < 8 || /(?:^|[\s.])[A-Z]$/.test(s.slice(0, m.index))) continue;
    if (/[([]/.test(s.slice(0, m.index).replace(/\([^()]*\)|\[[^[\]]*\]/g, ''))) continue; // midden in haakjes
    return cut(tok, m.index + m[0].length);
  }
  if (s.length > 130) { const m = [...s.matchAll(/(?:;|, then|, and then| - | – )\s*/g)].find((x) => x.index > 30 && x.index < 110); if (m) return cut(tok, m.index); }
  return [tok, []];
}
const upper = (tok) => { const o = tok.slice(), f = o[0]; if (typeof f === 'string') o[0] = f.charAt(0).toUpperCase() + f.slice(1); else if (f) o[0] = { ...f, t: f.t.charAt(0).toUpperCase() + f.t.slice(1) }; return o; };
const noDot = (tok) => { const o = tok.slice(), n = o.length - 1; if (typeof o[n] === 'string') o[n] = o[n].replace(/[.;,:]\s*$/, ''); return o.filter((x) => (typeof x === 'string' ? x : x.t)); };
const isWarn = (tok) => WARN.test(txt(tok).trim());

function readLi(li, depth = 0) {
  const own = li.cloneNode(true);
  own.querySelectorAll('ul, ol, dl, table, figure').forEach((n) => n.remove());
  const chat = chatOf(own), at = [...own.querySelectorAll(MAPS)].map(pointOf).filter(Boolean);
  own.querySelectorAll(`.chat-options, .js-tooltip-wrapper, .js-tooltip-click, .hidden, ${MAPS}`).forEach((n) => { if (n.matches(MAPS) && !/map|location/i.test(n.textContent) && n.textContent.trim()) return; n.remove(); });
  const tok = tokens(own), subs = [];
  for (const u of li.children) if (/^(UL|OL|DL)$/.test(u.tagName)) for (const c of u.children) if (/^(LI|DD)$/.test(c.tagName) && depth < 3) { const r = readLi(c, depth + 1); if (r.tok.length || r.chat.length) subs.push(r); }
  return { tok, chat, at, subs };
}
const flat = (r, d = 0) => r.subs.flatMap((s) => [{ tok: upper(s.tok), chat: s.chat, d, warn: isWarn(s.tok) }, ...flat(s, d + 1)]);
const linksOf = (tok) => tok.filter((x) => typeof x !== 'string').map((x) => x.to);

// De tabel bovenaan: benodigdheden, aanraders en vijanden als losse regels
function detailsOf(doc) {
  const out = { start: [], items: [], recommended: [], enemies: [] };
  for (const tr of doc.querySelectorAll('table.questdetails tr')) {
    const th = clean(tr.querySelector('th')?.textContent).trim(), td = tr.querySelector('td');
    if (!td) continue;
    const key = /^start/i.test(th) ? 'start' : /^recommended/i.test(th) ? 'recommended' : /items/i.test(th) ? 'items' : /^(?:enem|combat)/i.test(th) ? 'enemies' : null;
    if (!key) continue;
    if (key === 'start') { const r = readLi(td); out.start = r.tok; out.startAt = r.at[0] || [...td.querySelectorAll(MAPS)].map(pointOf).find(Boolean) || null; continue; }
    const lis = [...td.querySelectorAll('li')].filter((x) => !x.parentElement.closest('li'));
    for (const el of lis.length ? lis : [td]) { const r = readLi(el); if (txt(r.tok).trim().length > 1) out[key].push({ tok: upper(r.tok), subs: flat(r).map((x) => x.tok) }); }
  }
  for (const k of ['items', 'recommended', 'enemies']) if (out[k].length === 1 && /^(?:none|no items?)\b.{0,20}$/i.test(txt(out[k][0].tok).trim())) out[k] = [];
  return out;
}
function listUnder(doc, re) {
  const h = [...doc.querySelectorAll('h2')].find((x) => re.test(clean(x.textContent).replace(/\[edit.*$/i, '').trim()));
  const out = [], seen = new Set();
  for (let n = (h?.closest('.mw-heading') || h)?.nextElementSibling; n && !n.matches('h2, h3, .mw-heading') ; n = n.nextElementSibling) {
    if (!n.querySelector('li') && /\bmusic\b/i.test(n.textContent)) break;
    for (const li of [...(n.matches('ul') ? n.children : n.querySelectorAll('ul > li'))].filter((x) => x.tagName === 'LI' && !x.parentElement.closest('li'))) { const r = readLi(li); const k = txt(r.tok).trim().toLowerCase().replace(/^the /, ''); if (k && !seen.has(k)) { seen.add(k); out.push({ tok: r.tok, subs: flat(r).map((x) => x.tok) }); } }
  }
  return out;
}

export function readSteps(root) {
  const doc = root.cloneNode(true);
  doc.querySelectorAll('.floornumber-us, .floornumber-help, sup.reference, .mw-editsection, .leagues-global-flag, .league-region, style, script, .navbox').forEach((n) => n.remove());
  const sections = [], seen = {};
  let sec = null;
  const open = (name) => { sec = { name, need: [], text: [], maps: [], steps: [] }; sections.push(sec); };
  // Een paar oude quests hebben geen checklist maar gewone opsommingen: dan zijn dat de stappen
  const LIST = doc.querySelector('.checklist li') && [...doc.querySelectorAll('.checklist')].some((c) => !c.closest('table')) ? '.checklist' : 'ul, ol';
  for (const n of doc.querySelectorAll(`h2, h3, h4, ${LIST}, .seealso, p, ${MAPS}`)) {
    if (n.parentElement?.closest(LIST) || n.closest('table.questdetails') || (n.matches('p, .seealso') && n.closest('table'))) continue;
    if (/^H\d$/.test(n.tagName)) { const t = clean(n.textContent).replace(/\[edit.*$/i, '').trim(); open(t); continue; }
    if (!sec) open('');
    if (n.matches('.seealso')) {
      const m = clean(n.textContent).trim().match(/^(needed|recommended|items? needed|optional)\s*:?\s*(.*)$/i);
      if (m && m[2]) { const c = n.cloneNode(true); c.querySelector('b')?.remove(); const tok = tokens(c); if (typeof tok[0] === 'string') tok[0] = tok[0].replace(/^\s*:\s*/, ''); const rec = /^(rec|opt)/i.test(m[1]), full = txt(tok), at = full.search(/\b(?:recommended|optional)\s*:/i);
        const parts = at > 0 ? [[rec, cut(tok, at)[0]], [true, cut(tok, full.indexOf(':', at) + 1)[1]]] : [[rec, tidy(tok)]];
        for (const [r, k] of parts) { const v = noDot(k); if (txt(v).trim()) sec.need.push({ rec: r, tok: v }); } }
      continue;
    }
    if (n.matches(MAPS)) { const p = pointOf(n); if (p) sec.maps.push(p); continue; }
    if (LIST !== '.checklist' && n.matches(LIST) && (/^(?:overview|rewards?|required|achievements?|notes|references|gallery|trivia|replay|music|dialogue|update history|transcript)/i.test(sec.name) || !sec.name || n.closest('table, .reflist, .toc'))) continue;
    if (n.tagName === 'P') { if (n.closest('.seealso')) continue; const r = readLi(n); if (txt(r.tok).length > 3) sec.text.push(r.tok); continue; }
    for (const li of n.querySelectorAll('li')) {
      if (li.parentElement.closest('li')) continue;
      const r = readLi(li), all = txt(r.tok).trim();
      if (!all && !r.chat.length) continue;
      if (/^(?:congratulations[,!]?\s*)?(?:mini)?quest (?:is )?completed?\b/i.test(all)) continue;
      const [head, rest] = split(r.tok), notes = [];
      // De uitleg per zin, zodat een waarschuwing eruit springt
      for (let left = rest; left.length;) { const [a, b] = split(left); if (a.length) notes.push({ tok: upper(a), chat: [], d: 0, warn: isWarn(a) }); if (b.length === left.length) break; left = b; }
      notes.push(...flat(r));
      const key = `${sec.name}|${all}`, nr = (seen[key] = (seen[key] || 0) + 1);
      sec.steps.push({ id: hash(key) + (nr > 1 ? `-${nr}` : ''), t: noDot(upper(head)), notes, chat: r.chat, at: r.at, warn: isWarn(head), fight: FIGHT.test(txt(head)), links: [...new Set([...linksOf(r.tok), ...notes.flatMap((x) => linksOf(x.tok))])], main: linksOf(head) });
    }
  }
  const out = sections.filter((s) => s.steps.length);
  const parts = [...new Set([...doc.querySelectorAll('a')].map(titleOf).filter((t) => t && /: /.test(t)).map((t) => t.replace(/\/.*$/, '')))];
  let i = 0; for (const s of out) for (const st of s.steps) st.i = i++;
  return { sections: out, total: i, parts, details: detailsOf(doc), rewards: listUnder(doc, /^rewards?$/i), opens: listUnder(doc, /^required for/i) };
}
export const stepText = (tok) => txt(tok || []);
export const allSteps = (g) => (g?.sections || []).flatMap((s, n) => s.steps.map((x) => ({ ...x, sec: n, part: s.name })));
