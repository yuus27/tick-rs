// Vraag het aan tick.: een gesprek over je account en de game. Alles wordt hier op je eigen pc uitgerekend, er komt geen AI aan te pas.
import { curGame } from '../lib/games.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { iconFile } from '../../../server/shared/actionbars.js';
import { askWiki } from '../lib/mind/wikiio.js';
import { useMind } from '../lib/mind/useMind.js';
import { reducedMotion } from '../lib/motion.js';
import { wikiFile } from '../lib/theme.js';
import { href, navigate } from '../lib/router.js';
import { mapHref } from '../lib/map.js';
import { nl } from '../lib/format.js';
import { Empty, ErrorBox, SkillIcon } from '../components/ui.jsx';
import { loadGuide } from '../lib/questguide.js';
import { useAsync } from '../lib/api.js';
import { Tok, Notes, Chat } from '../components/v3/QuestBits.jsx';
import MindNet from '../components/v3/MindNet.jsx';

const hideImg = (e) => { e.currentTarget.style.visibility = 'hidden'; };
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
let talk = { who: null, log: [], ctx: null }; // blijft staan als je even naar een andere pagina gaat
const linkTo = (l) => (l.map ? mapHref(l.map) : l.q ? `${href('wiki')}?q=${encodeURIComponent(l.q)}` : !l.to[0] ? '#/' : href(...l.to));
function Pic({ k, mind }) {
  const [n, setN] = useState(0), t = k?.[0], v = k?.slice(2); useEffect(() => setN(0), [k]);
  if (t === 's') return <SkillIcon skill={v} size={36} />;
  if (t === 'b') return <img src={`/api/art/${curGame()}-boss-${v}`} alt="" onError={hideImg} />;
  if (t === 'q') { const im = mind?.K.Q.get(v)?.im; return im && !n ? <img className="q" src={wikiFile(curGame(), im)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setN(1)} /> : <i />; }
  if (t === 'i') { const f = [`${v} detail.png`, `${v}.png`]; return n < 2 ? <img src={wikiFile(curGame(), f[n])} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setN(n + 1)} /> : <i />; }
  if (t === 'a') return n < 1 ? <img className="ab" src={wikiFile(curGame(), iconFile(v))} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setN(1)} /> : <i />;
  if (t === 'f') return n < 1 ? <img src={wikiFile(curGame(), v)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setN(1)} /> : <i />;
  return <span />;
}
function Rows({ rows, mind, ask, full }) {
  const [all, setAll] = useState(false), cut = !full && rows.length > 7 && !rows.some((x) => x.key.startsWith('a:') && /^\d$/.test(x.tag)) && !(rows.length < 15 && rows[0].tag === 'quest') ? 5 : 99;
  return <><ol>{rows.slice(0, all ? 999 : cut).map((x, i) => <li key={i} className={`${x.end ? 'end' : ''} ${x.key ? '' : 'nk'}`}>{x.key && <Pic k={x.key} mind={mind} />}<button type="button" disabled={!x.ask && !x.map} onClick={() => (x.map ? navigate(mapHref(x.map)) : ask(x.ask))}><b>{x.t}</b><span>{x.s}</span></button>{x.tag && <em>{x.tag}</em>}</li>)}</ol>{!all && cut < rows.length && <button type="button" className="btn" onClick={() => setAll(true)}>Toon alle {rows.length}</button>}</>;
}
// De stappen van een quest, uit dezelfde quick guide als de quest helper
function Guide({ title }) {
  const g = useAsync(() => loadGuide(title), [title]), [all, setAll] = useState(false), d = g.data?.g.details, steps = g.data?.steps || [];
  if (g.loading) return <p className="sm">Stappen laden</p>;
  if (g.error || !steps.length) return <p className="sm">Van deze quest vind ik geen losse stappen. Open de quest voor de volledige guide.</p>;
  return <div className="mind-gd">
    {d.items.length > 0 && <p><b>Pak mee</b> {d.items.map((r, i) => <span key={i}><Tok t={r.tok} plain /></span>)}</p>}
    {d.start?.length > 0 && <p><b>Begin hier</b> <Tok t={d.start} /></p>}
    <ol className="st">{steps.slice(0, all ? 999 : 6).map((s, i) => <li key={s.id}><i>{i + 1}</i><div><Tok t={s.t} /><Notes list={s.notes} /><Chat list={s.chat} compact /></div></li>)}</ol>
    {!all && steps.length > 6 && <button type="button" className="btn" onClick={() => setAll(true)}>Toon alle {steps.length} stappen</button>}
  </div>;
}
// Wat de wiki erover zegt: het stuk dat bij je vraag past, met de bron erbij. De tekst is van de wiki en blijft dus Engels.
function WikiBit({ w, q, ask }) {
  const [n, setN] = useState(8);
  return <div className="mind-wk">
    <p className="src">RuneScape Wiki{w.sec ? <>, <b>{w.sec}</b></> : null}</p>
    {w.facts.length > 0 && <ul className="fx">{w.facts.map(([k, v]) => <li key={k}><b lang="en">{v}</b><span lang="en">{k}</span></li>)}</ul>}
    {w.p.map((p, i) => <p key={i} lang="en">{p}</p>)}
    {w.parts.map((x) => <div key={x.sec} className="pt" lang="en"><b>{x.sec}</b><p>{x.x}</p></div>)}
    {w.rows.length > 0 && <ul className={w.two ? 'two' : ''}>{w.rows.map((x, i) => <li key={i} lang="en">{x.s ? <b>{x.t}</b> : x.t}{x.s && <span>{x.s}</span>}</li>)}</ul>}
    {w.short.length > 0 && <p className="nt">{w.short.map(([s, l, h]) => `Hier staat ${s} ${l}, jij hebt ${h}.`).join(' ')}</p>}
    {w.enough && <p className="nt">Je levels zijn hoog genoeg voor wat hier staat.</p>}
    {w.about && <p className="ab" lang="en">{w.about}</p>}
    {w.secs.length > 0 && <div className="nx"><span>Lees ook</span>{w.secs.slice(0, n).map((s) => <button key={s} type="button" className="btn" lang="en" onClick={() => ask(`${w.title}: ${s}`, { page: w.title, want: s.toLowerCase(), q })}>{s}</button>)}{w.secs.length > n && <button type="button" className="btn" onClick={() => setN(99)}>Meer</button>}</div>}
  </div>;
}
// Vragen die beter kunnen: ze blijven op je eigen pc, en je kopieert de lijst in één keer
function Missed() {
  const { askmiss, update, toast } = useApp(), l = askmiss || [];
  if (!l.length) return null;
  const copy = async () => { try { await navigator.clipboard.writeText(l.map((x) => `${x.q}${x.a ? `\n  > ${x.a}` : ''}`).join('\n')); toast('Gekopieerd', 'ok'); } catch { toast('Kopiëren lukte niet', 'warn'); } };
  return <div className="mind-ms"><span>{l.length === 1 ? '1 vraag kan beter' : `${l.length} vragen kunnen beter`}</span><button type="button" className="btn" onClick={copy}>Kopieer de lijst</button><button type="button" className="btn" onClick={() => update('askmiss', [])}>Wis</button></div>;
}
function AddGoal({ x }) {
  const { goals, update, toast, player } = useApp(), has = (goals || []).some((g) => g.game === curGame() && !g.doneAt && g.type === x.type && (x.type === 'quest' ? g.title === x.title : g.skill === x.skill && g.level >= x.level));
  const add = () => { update('goals', (l) => [...(l || []), { id: Date.now().toString(36), type: x.type, game: curGame(), createdAt: Date.now(), ...(x.type === 'quest' ? { title: x.title } : { skill: x.skill, level: x.level, startXp: player.data?.skills?.find((s) => s.name === x.skill)?.xp ?? 0 }) }]); toast(`${x.type === 'quest' ? x.title : `${x.skill} ${x.level}`} staat bij je Goals`, 'ok'); };
  return <button type="button" className="btn primary" onClick={add} disabled={has}>{has ? 'Staat bij je goals' : 'Zet bij mijn goals'}</button>;
}
// Het antwoord verschijnt woord voor woord; wie minder beweging wil, ziet het meteen
function Words({ text, on, end }) {
  const w = useMemo(() => text.split(' '), [text]), [n, setN] = useState(on ? 0 : 9999), fin = useRef(end); fin.current = end;
  useEffect(() => { if (!on) return undefined; if (n >= w.length) { fin.current?.(); return undefined; } const t = setTimeout(() => setN((x) => x + 2), 24); return () => clearTimeout(t); }, [n, on, w]);
  return <>{on ? w.slice(0, n).join(' ') : text}</>;
}
const twoOf = (text) => { const t = String(text || ''), m = t.match(/^["“']?(.{6,}?)["”'?]*[,;]?\s+(?:en daarna|en dan|and then|en ook|en verder)[:,]?\s+["“']?((?:en |and )?(?:wie|wat|waar|hoe|hoeveel|hoelang|wanneer|welke|kan|moet|who|what|where|how|when|which|can|should)\b.{3,}?)["”']*$/i); return m ? [m[1], m[2]] : [t.replace(/^["“'](.*)["”']$/, '$1')]; };
function Turn({ x, mind, ask, fresh }) {
  const { askmiss, update } = useApp(), r = x.r, [step, setStep] = useState(fresh ? 0 : 99), bad = (askmiss || []).some((m) => m.q === x.q);
  useEffect(() => { if (!fresh) setStep(99); }, [fresh]); // een nieuwere vraag kwam ertussen: toon dit antwoord meteen helemaal
  const wrong = () => update('askmiss', (l) => (bad ? (l || []).filter((m) => m.q !== x.q) : [...(l || []), { q: x.q, a: r.t, at: Date.now() }].slice(-200)));
  if (!r) return <article><h3>{x.q}</h3><p className="busy">{x.wk ? 'Ik lees de wiki' : x.n ? `${nl(x.n)} volgordes doorgerekend` : 'Even denken'}</p></article>;
  return (
    <article><h3>{x.q}</h3><h2><Words text={r.t} on={fresh} end={() => setStep((s) => Math.max(s, 1))} /></h2>
      {r.p.map((p, i) => step > i && <p key={i} className="p"><Words text={p} on={fresh} end={() => setStep((s) => Math.max(s, i + 2))} /></p>)}
      {step > r.p.length && <div className="rest">
        {r.tries > 0 && <p className="sm">{nl(r.tries)} volgordes doorgerekend. Dit is de snelste die ik vond.</p>}
        {r.facts && <dl>{r.facts.map(([n, l, w]) => <div key={l}><dt>{nl(n)}</dt><dd><b>{l}</b>{w}</dd></div>)}</dl>}
        {r.add && <AddGoal x={r.add} />}
        {r.guide && <Guide title={r.guide} />}
        {r.rows.length > 0 && <Rows rows={r.rows} mind={mind} ask={ask} full={r.all} />}
        {r.wiki && <WikiBit w={r.wiki} q={x.q} ask={ask} />}
        {r.own && <div className="own"><b>{r.own.t}</b>{r.own.p.map((p, i) => <p key={i}>{p}</p>)}{r.own.link && !r.own.link.q && r.own.link.to[0] !== 'wiki' && <a href={linkTo(r.own.link)}>Open {r.own.link.label}</a>}</div>}
        <div className="nx">{r.link && <a className="btn primary" href={linkTo(r.link)}>{r.link.q || r.wiki ? r.link.label : `Open ${r.link.label}`}</a>}{r.next.map((n) => <button key={n} type="button" className="btn" onClick={() => ask(n)}>{n}</button>)}</div>
        <div className="ft">{!r.wiki && !r.nowiki && r.by !== 'miss' && <button type="button" onClick={() => ask(x.q, { wiki: true, page: r.page })}>Wat zegt de wiki?</button>}<button type="button" aria-pressed={bad} onClick={wrong}>{bad ? 'Bewaard in je lijst' : 'Dit klopt niet'}</button></div>
      </div>}
    </article>
  );
}
export default function Ask({ query }) {
  const { rsn } = useApp(), { mind, error } = useMind(), [log, setLog] = useState(() => (talk.who === rsn ? talk.log : [])), [q, setQ] = useState(''), [at, setAt] = useState(-1), [open, setOpen] = useState(false), [live, setLive] = useState(null), net = useRef(null), end = useRef(null), run = useRef(0), box = useRef(null);
  const sug = useMemo(() => (mind && open && q.trim().length > 1 ? mind.suggest(q, 6) : []), [mind, open, q]), spots = useMemo(() => { try { return mind ? mind.spot().slice(0, 4) : []; } catch { return []; } }, [mind]);
  useEffect(() => { if (talk.who !== rsn) { talk = { who: rsn, log: [], ctx: null }; setLog([]); } }, [rsn]);
  useEffect(() => { talk.log = log.filter((x) => x.r).slice(-20); }, [log]);
  const down = () => requestAnimationFrame(() => { const el = end.current?.lastElementChild, l = box.current, behavior = reducedMotion() ? 'auto' : 'smooth'; if (!el || !l) return; if (getComputedStyle(l).overflowY === 'auto') l.scrollTo({ top: l.scrollTop + el.getBoundingClientRect().top - l.getBoundingClientRect().top, behavior }); else el.scrollIntoView({ block: 'start', behavior }); });
  const ask = useCallback(async (text, opt = {}) => {
    if (!mind || !text?.trim()) return; const id = ++run.current, key = `${Date.now()}${id}`, put = (y) => setLog((l) => l.map((x) => (x.key === key ? { ...x, ...y } : x)));
    setQ(''); setOpen(false); setAt(-1); setLive(key); setLog((l) => [...l.filter((x) => x.r), { key, q: text }]); down();
    const wiki = async (o2 = {}) => { put({ wk: true }); try { return await askWiki(o2.q || text, { ...o2, lv: mind.K.me.lv }); } catch (e) { console.error('[wiki]', text, e); return { t: 'Ik kan nu niet bij de wiki', p: ['Kijk of je internet hebt en vraag het dan nog eens.'], rows: [], next: [text], net: [], fan: [], nowiki: true }; } };
    const show = (r) => { talk.ctx = r.ctx || (r.wiki ? { wiki: r.wiki.title } : talk.ctx); net.current?.show(r); put({ r }); down(); };
    // Gaat er iets mis bij één vraag, dan blijft de pagina staan en zeg ik dat eerlijk
    const oops = (e) => { console.error('[ask]', text, e); put({ r: { t: 'Bij deze vraag ging er iets mis', p: ['De rest werkt nog. Probeer het met andere woorden, of meld hem met de knop onderaan.'], rows: [], next: ['Wat moet ik nu doen?', 'Wat kun je?'], net: [], fan: [] } }); };
    const deep = opt.wiki || opt.page || / wiki /i.test(` ${text.replace(/[?!.,]/g, ' ')} `), was = talk.ctx?.wiki || null;
    if (deep) { const r = await wiki({ page: opt.page || null, want: opt.want || null, q: text.replace(/\b(?:volgens de|op de|in de|de|the) wiki\b|\bwiki\b/gi, ' ') }); if (id !== run.current) return; if (r) { show(r); return; } if (opt.wiki) { put({ r: { t: 'Daar vind ik niets over op de wiki', p: ['Probeer het met de Engelse naam, of een ander woord.'], rows: [], next: [], net: [], fan: [], nowiki: true, link: { to: ['wiki'], q: text, label: 'Zoek op de wiki' } } }); return; } }
    let o; try { o = mind.open(text, talk.ctx); } catch (e) { oops(e); return; }
    if (o.search && (o.search.first?.steps.length || 0) > 2) {
      const stop = performance.now() + (reducedMotion() ? 250 : 1400); let shown = 0;
      while (performance.now() < stop) { o.search.step(10); net.current?.think(o.search.cur?.steps.map((x) => (x.t === 'quest' ? `q:${x.n}` : `s:${x.s}`)) || []); if (performance.now() - shown > 90) { shown = performance.now(); put({ n: o.search.tries }); } await new Promise((r) => { setTimeout(r, 0); }); if (id !== run.current) return; }
    } else { o.search?.step(20); await wait(reducedMotion() ? 0 : 140); }
    if (id !== run.current) return; let r; try { r = mind.close(o); } catch (e) { oops(e); return; } 
    // Weet het brein het niet zelf, of vraag je door op een wiki-antwoord, dan leest hij de wiki
    const on = was && (!talk.ctx?.ent || r.miss) && !o.u.ents.some((e) => !e.guess) && /^(en|and|maar) | (die|dat|hem|deze|daar|er|it|that|them|there) /.test(`${o.u.t} `.replace(/^(?!en |and |maar )/, ' '));
    if (o.first && !r.miss && !on) { const mine = r, x = await wiki(); if (id !== run.current) return; if (x?.wiki && o.first === 'stray') r = x; else if (x?.wiki) r = { ...x, own: { t: mine.t, p: mine.p.slice(0, 2), link: mine.link }, ctx: mine.ctx && { ...mine.ctx, wiki: x.wiki.title }, next: mine.next, net: mine.net, fan: mine.fan }; }
    else if (r.miss || on) { const w = await wiki({ subject: on ? was : null }); if (id !== run.current) return; if (w) { r = w; if (w.wiki) mark.current(text, true); } else if (r.miss) mark.current(text); }
    show(r);
  }, [mind]);
  const { update } = useApp(), mark = useRef(null); mark.current = (t, ok) => update('askmiss', (l) => (ok ? ((l || []).some((m) => m.q === t && !m.a) ? l.filter((m) => m.q !== t || m.a) : l) : (l || []).some((m) => m.q === t) ? l : [...(l || []), { q: t, at: Date.now() }].slice(-200)));
  // Twee vragen in één zin ("wie is zaros, en daarna waar vind ik hem") beantwoord ik na elkaar
  const askAll = useCallback(async (text, opt) => { const l = opt ? [text] : twoOf(text); for (const q of l) { await ask(q, opt || {}); } }, [ask]);
  useEffect(() => () => { run.current++; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Vraag uit de zoekbalk of van je Overview
  const asked = useRef(null);
  useEffect(() => { if (mind && query.q && asked.current !== query.q) { asked.current = query.q; ask(query.q); navigate('#/ask'); } if (!query.q) asked.current = null; }, [mind, query.q, ask]);
  useEffect(() => { if (mind && !log.length) net.current?.show({ net: [], fan: spots.map((x) => x.key) }); }, [mind]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rsn) return <div className="page"><Empty icon="info" title="Koppel eerst je account">Dan weet tick. wat je kunt en kun je er alles over vragen.</Empty></div>;
  const send = (e) => { e.preventDefault(); askAll(at >= 0 ? sug[at] : q); };
  const key = (e) => { if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && sug.length) { e.preventDefault(); setAt((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + sug.length) % sug.length); } if (e.key === 'Escape') { setOpen(false); setAt(-1); } };
  const point = (n) => ask(n.t === 's' ? `Hoe train ik ${n.n}?` : n.t === 'b' ? `Kan ik ${n.n} aan?` : `Hoe kom ik bij ${n.n}?`);
  return (
    <div className="page mind">
      <div className="mind-l">
        <div className="mind-log" ref={box}>
          {error ? <ErrorBox error={error} /> : !mind ? <header><h1>Ik bekijk even je account</h1></header>
            : <header><h1>Dit valt me op</h1><Rows rows={spots.map((x) => ({ ...x, tag: '' }))} mind={mind} ask={ask} /><div className="nx">{['Wat moet ik nu doen?', 'Ik heb 30 minuten', 'Hoe verdien ik geld?', 'Welke bosses kan ik aan?', 'Hoe word ik sterker?', 'Wat kun je?'].map((x) => <button key={x} type="button" className="btn" onClick={() => ask(x)}>{x}</button>)}</div><Missed /></header>}
          <div ref={end} aria-live="polite">{log.map((x) => <Turn key={x.key} x={x} mind={mind} ask={ask} fresh={x.key === live && !reducedMotion()} />)}</div>
        </div>
        <form onSubmit={send}>
          {sug.length > 0 && <div className="mind-sug" role="listbox">{sug.map((x, i) => <button key={x} type="button" role="option" aria-selected={i === at} onMouseDown={(e) => { e.preventDefault(); ask(x); }}>{x}</button>)}</div>}
          <input value={at >= 0 ? sug[at] : q} onChange={(e) => { setQ(e.target.value); setAt(-1); setOpen(true); }} onKeyDown={key} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} disabled={!mind} placeholder="Vraag me iets over je account of de game" aria-label="Vraag iets aan tick." autoComplete="off" />
          <button type="submit" className="btn primary" disabled={!mind}>Vraag</button>
        </form>
      </div>
      <div className="mind-r">{mind && <MindNet ref={net} mind={mind} onPick={point} />}<p><span className="d">Gedaan</span><span className="r">Quest die nu kan</span><span>Nog dicht</span><span className="b">Boss</span></p></div>
    </div>
  );
}
