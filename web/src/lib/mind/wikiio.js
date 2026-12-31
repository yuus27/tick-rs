// Wat de wiki-lezer nodig heeft om bij de RuneScape Wiki te komen: titels opzoeken, zoeken en een pagina openen.
import { curGame } from '../games.js';
import { wikiApi } from '../api.js';
import { fullSearch } from '../wiki.js';
import { readWiki } from './read.js';

// Een haperende verbinding krijgt een tweede kans
const call = async (...a) => { try { return await wikiApi(...a); } catch { await new Promise((r) => { setTimeout(r, 500); }); return wikiApi(...a); } };
const pages = new Map(); // de laatste paar pagina's blijven klaarliggen, zodat doorvragen meteen antwoord geeft
export const wikiIo = (game = curGame()) => ({
  async titles(all) {
    // De server neemt maximaal 600 tekens aan
    const list = []; let size = 0; for (const x of all) { size += x.length + 1; if (size > 560) break; list.push(x); }
    const q = (await call(game, { action: 'query', titles: list.join('|'), redirects: '1' }))?.query || {}, to = (l) => Object.fromEntries((l || []).map((x) => [x.from, x.to])), n = to(q.normalized), r = to(q.redirects), ok = new Set((q.pages || []).filter((p) => !p.missing && !p.invalid).map((p) => p.title));
    return list.map((from) => { let t = n[from] || from; t = r[t] || t; return ok.has(t) ? { title: t, from } : null; }).filter(Boolean);
  },
  search: (s) => fullSearch(game, s, 8),
  async page(title) {
    const k = `${game}:${title}`;
    if (!pages.has(k)) { const r = await call(game, { action: 'parse', page: title, prop: 'text', redirects: '1', disableeditsection: '1', disabletoc: '1' }, 30 * 60e3); if (!r?.parse) throw new Error('geen pagina'); pages.set(k, { title: r.parse.title, html: typeof r.parse.text === 'string' ? r.parse.text : r.parse.text?.['*'] || '' }); if (pages.size > 24) pages.delete(pages.keys().next().value); }
    const p = pages.get(k); return { title: p.title, root: new DOMParser().parseFromString(p.html, 'text/html').body };
  },
});

// Het antwoord van de wiki in dezelfde vorm als een gewoon antwoord van tick. lv = jouw levels, om eisen naast te leggen
export async function askWiki(text, { subject = null, want = null, page = null, lv = null } = {}) {
  const x = await readWiki(text, wikiIo(), { subject, want, page }); if (!x) return null;
  const short = lv && Object.keys(lv).length ? x.need.filter(([s, l]) => (lv[s] || 1) < l) : [], full = x.need.length && !short.length && lv && Object.keys(lv).length;
  return {
    t: x.two ? x.two.join(' / ') : x.title, p: [], rows: [], net: [], fan: [], by: 'wiki', miss: false, link: { to: ['wiki', x.two?.[0] || x.title], label: 'Lees de hele pagina' }, next: [],
    wiki: { title: x.title, two: x.two || null, sec: x.sec, p: x.p, about: x.about, rows: x.rows, parts: x.parts || [], facts: x.facts, secs: x.secs, other: x.other, short: short.map(([s, l]) => [s, l, lv[s] || 1]), enough: !!full },
  };
}
