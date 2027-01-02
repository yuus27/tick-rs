// Alle quests in één lijst: wat kun je nu, wat bijna, wat later, en wat levert het op.
import { useMemo } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { useBack } from '../../lib/scroll.js';
import { opensOf } from '../../lib/questroute.js';
import { questPlanFor } from '../../lib/rs3plans.js';
import { GROUPS, SORTS, filterRows, questRows } from '../../lib/questlist.js';
import { questList, optimalRoute, questStatus } from '../../lib/wiki.js';
import { questTime, doneWith } from '../../lib/hall.js';
import { bossName } from '../../lib/bosses.js';
import { wikiFile } from '../../lib/theme.js';
import { pic } from '../../lib/pic.js';
import { artUrl } from '../../lib/places.js';
import { href } from '../../lib/router.js';
import { nl, normTitle } from '../../lib/format.js';
import { Icon, SkillIcon } from '../ui.jsx';
import { fallImg } from './GoalWall.jsx';

const INFO = {
  now: ['Nu te doen', 'Je hebt alle levels en eerdere quests.', 'var(--acc)'],
  near: ['Nog één stap', 'Hooguit 5 levels tekort, of één quest die je nu al kunt doen.', '#ffcf70'],
  late: ['Later', 'Hiervoor mis je nog meer.', '#8d94a3'],
  done: ['Gedaan', '', 'var(--up)'],
};
const SORT = [['best', 'Beste voor jou'], ['wiki', 'Optimal route van de wiki'], ['kort', 'Kortste eerst'], ['qp', 'Meeste quest points'], ['opent', 'Opent de meeste quests'], ['naam', 'Op naam']];
const TIMES = [['', 'Elke lengte'], ['0.35', 'Tot 20 minuten'], ['0.9', 'Tot een uur'], ['1.75', 'Tot 2 uur']];
const DIFF = ['Novice', 'Intermediate', 'Experienced', 'Master', 'Grandmaster', 'Special'];
const NONE = { g: '', skill: '', q: '', hours: '', df: '', mem: '' };
const amount = (x) => (x >= 1e4 ? `${Math.round(x / 1e3)}K` : nl(x));
const free = (q) => (q.ch || []).reduce((a, [, x]) => a + x, 0);
const title = (n) => n.replace(' (miniquest)', '').replace('/', ': ');

function Xp({ q, skill }) {
  const l = Object.entries(q.xp || {}).sort((a, b) => (b[0] === skill) - (a[0] === skill) || b[1] - a[1]), ch = free(q);
  if (!l.length && !ch) return <span className="ql-xp"><span className="m">Geen XP</span></span>;
  return <span className="ql-xp">{l.slice(0, 3).map(([s, x]) => <span key={s} title={s}><SkillIcon skill={s} size={20} />{amount(x)}</span>)}{l.length > 3 && <span>+{l.length - 3}</span>}{ch > 0 && <span>{amount(ch)} naar keuze</span>}</span>;
}

function State({ r, known }) {
  const { q, miss: m } = r;
  if (r.g === 'done') return <span className="ql-st ok"><span>Gedaan</span></span>;
  if (!known) return <span className="ql-st" />;
  if (r.s === 'started' && r.g === 'now') return <span className="ql-st ok"><span>Je bent bezig</span></span>;
  if (r.g === 'now') return q.m?.length ? <span className="ql-st m"><span className="w">Controleer zelf: {q.m[0]}</span></span>
    : <span className="ql-st ok">{r.jumps.length ? r.jumps.slice(0, 2).map(([s, a, b]) => <span key={s}>{s} {a} naar {b}</span>) : <span>Je kunt beginnen</span>}</span>;
  if (!m) return <span className="ql-st m"><span className="w">Controleer zelf de eisen</span></span>;
  return (
    <span className="ql-st">{m.levels.slice(0, 3).map(([s, need, have]) => <span key={s} title={s}><SkillIcon skill={s} size={20} />{have} naar {need}</span>)}
      {m.levels.length > 3 && <span>+{m.levels.length - 3}</span>}
      {m.quests.length === 1 && <span className="w">Eerst {title(m.quests[0])}</span>}{m.quests.length > 1 && <span>Eerst {m.quests.length} quests</span>}
      {m.qp > 0 && <span>{m.qp} quest points</span>}</span>
  );
}

function Detail({ r, rows, levels, known, go, manual, mark, before }) {
  const { q, miss: m } = r, lv = Object.entries(q.lv || {}), need = new Set(m?.quests || []);
  const next = r.next.map((n) => rows.get(n)).filter((x) => x && x.g !== 'done');
  const link = (n) => (rows.has(n) ? <button type="button" onClick={() => go(n)}>{title(n)}</button> : title(n));
  return (
    <div className="ql-open">
      <div><h3>Wat je nodig hebt</h3><ul>
        {lv.map(([s, l]) => { const have = levels[s] ?? 1, ok = !known || have >= l; return <li key={s} className={ok ? (known ? 'ok' : '') : 'no'}><SkillIcon skill={s} size={20} /><span>{s} {l}</span>{!ok && <span>jij hebt {have}</span>}</li>; })}
        {(q.q || []).map(({ n }) => <li key={n} className={!known ? '' : need.has(n) ? 'no' : 'ok'}>{link(n)}{need.has(n) && rows.get(n)?.g === 'now' && <span>kun je nu doen</span>}</li>)}
        {q.rqp > 0 && <li className={!known ? '' : m?.qp ? 'no' : 'ok'}>{q.rqp} quest points</li>}
        {(q.m || []).map((t) => <li key={t}>Controleer zelf: {t}</li>)}
        {!lv.length && !q.q?.length && !q.rqp && !q.m?.length && <li>{q.nr ? 'Controleer zelf de eisen' : 'Niets, je kunt zo beginnen'}</li>}</ul></div>
      <div><h3>Wat je krijgt</h3><ul>
        {q.qp > 0 && <li>{q.qp} {q.qp === 1 ? 'quest point' : 'quest points'}</li>}
        {Object.entries(q.xp || {}).map(([s, x]) => <li key={s}><SkillIcon skill={s} size={20} /><span>{nl(x)} {s} XP</span></li>)}
        {free(q) > 0 && <li>{nl(free(q))} XP naar keuze</li>}</ul></div>
      <div><h3>Wat het opent</h3><ul>
        {(r.on || []).slice(0, 3).map((b) => <li key={b.n}>Boss: {bossName(b)}</li>)}
        {next.slice(0, 5).map((x) => <li key={x.q.n}>{link(x.q.n)}</li>)}{next.length > 5 && <li>en nog {next.length - 5}</li>}
        {!next.length && !r.on?.length && <li>Geen andere quests</li>}</ul></div>
      <div className="ql-acts"><a className="btn primary" href={href('quests', q.n)}>{r.g === 'done' ? 'Bekijk de quest' : 'Open de quest helper'}</a>
        {manual && (r.g === 'done' ? <button type="button" className="btn" onClick={() => mark([q.n], null)}>Toch niet gedaan</button>
          : <><button type="button" className="btn" onClick={() => mark([q.n], 'done')}>Zet op gedaan</button>{before.length > 0 && <button type="button" className="btn" onClick={() => mark([q.n, ...before], 'done')}>{before.length === 1 ? 'Gedaan, met de quest ervoor' : `Gedaan, met de ${before.length} quests ervoor`}</button>}</>)}</div>
    </div>
  );
}

export default function QuestBook({ quests, back, tools, panel }) {
  const { game, player, questMap, manualQuests, goals, setQuest, setQuestsBulk, cfg } = useApp();
  const [f, setF] = useBack('QuestBook.f', NONE), [sort, setSort] = useBack('QuestBook.sort', 'best');
  const [open, setOpen] = useBack('QuestBook.open', ''), [more, setMore] = useBack('QuestBook.more', {});
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const skills = player.data?.skills, known = !!skills?.length;
  const wikiList = useAsync(() => questList(game), [game]);
  const names = useMemo(() => quests.map((q) => q.n), [quests]);
  const route = useAsync(() => optimalRoute(game, names), [game, names], { enabled: sort === 'wiki' });
  const base = useMemo(() => {
    const cache = new Map(), statusOf = (n) => { if (!cache.has(n)) cache.set(n, questStatus(questMap || {}, n)); return cache.get(n); };
    const plan = known ? questPlanFor({ player: player.data, questMap: questMap || {}, quests, count: 999, goals: goals || [] }) : null;
    const op = opensOf(quests, statusOf);
    return questRows({ quests, plan, statusOf, skills, game }).map((r) => ({ ...r, opens: op.get(r.q.n)?.opens || 0, on: (op.get(r.q.n)?.on || []).slice(0, op.get(r.q.n)?.direct || 0) }));
  }, [quests, questMap, player.data, known, goals, game]);
  const rows = useMemo(() => {
    const w = new Map((wikiList.data || []).map((x) => [normTitle(x.title), x])), o = new Map((route.data || []).map((t, i) => [normTitle(t), i]));
    return base.map((r) => { const k = normTitle(r.q.n), x = w.get(k); return { ...r, mem: x?.members ?? null, series: x?.series || '', wiki: o.get(k) }; });
  }, [base, wikiList.data, route.data]);
  const byName = useMemo(() => new Map(rows.map((r) => [r.q.n, r])), [rows]);
  const levels = useMemo(() => Object.fromEntries((skills || []).map((s) => [s.name, s.level])), [skills]);
  const shown = useMemo(() => filterRows(rows, { ...f, hours: +f.hours || 99 }).sort(SORTS[sort] || SORTS.best), [rows, f, sort]);
  const gain = useMemo(() => cfg.skills.filter((s) => quests.some((q) => !q.se && q.xp?.[s])), [quests, cfg]);
  const hasDf = useMemo(() => DIFF.filter((d) => quests.some((q) => q.df === d)), [quests]), hasMem = rows.some((r) => r.mem === false);
  const now = rows.filter((r) => r.g === 'now').length, done = rows.filter((r) => r.g === 'done').length;
  const on = Object.keys(NONE).some((k) => f[k]), groups = known ? GROUPS : ['late', 'done'];
  const label = (g) => (!known && g === 'late' ? 'Nog te doen' : INFO[g][0]);
  const vis = f.g ? shown.filter((r) => r.g === f.g) : shown;
  const go = (n) => { setF(NONE); setOpen(n); setTimeout(() => document.getElementById(`ql-${normTitle(n)}`)?.scrollIntoView({ block: 'center' }), 60); };
  const mark = (l, v) => (l.length === 1 ? setQuest(l[0], v) : setQuestsBulk(l, v));
  return (
    <div className="page ql">
      <header className="nx-hd ql-hd"><h1>{done === rows.length ? 'Alle quests gedaan' : known && now ? (now === 1 ? '1 quest kun je nu doen' : `${nl(now)} quests kun je nu doen`) : `${nl(done)} van de ${nl(rows.length)} gedaan`}</h1>
        <div className="row wrap" style={{ gap: 8 }}>{tools}{back && <button type="button" className="btn" onClick={back}>Terug naar de beelden</button>}</div></header>
      {panel}
      <div className="ql-bar" role="group" aria-label="Status">{groups.map((g) => { const n = shown.filter((r) => r.g === g).length; return (
        <button key={g} type="button" aria-pressed={f.g === g} onClick={() => set('g', f.g === g ? '' : g)} style={{ flexGrow: Math.max(n, 1), '--c': INFO[g][2] }}><i /><b>{nl(n)}</b><span>{label(g)}</span></button>); })}</div>
      <div className="ql-ctl">
        <input className="input" type="search" value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Zoek een quest of serie" aria-label="Zoek een quest of serie" />
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Volgorde">{SORT.filter(([k]) => known || k !== 'best').concat(known ? [] : [['best', 'Kies een volgorde']]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select className="input" value={f.hours} onChange={(e) => set('hours', e.target.value)} aria-label="Lengte">{TIMES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        {hasDf.length > 0 && <select className="input" value={f.df} onChange={(e) => set('df', e.target.value)} aria-label="Moeilijkheid"><option value="">Elke moeilijkheid</option>{hasDf.map((d) => <option key={d}>{d}</option>)}</select>}
        {hasMem && <select className="input" value={f.mem} onChange={(e) => set('mem', e.target.value)} aria-label="F2P of members"><option value="">F2P en members</option><option value="f2p">F2P</option><option value="p2p">Members</option></select>}
      </div>
      <div className="ql-sk" role="group" aria-label="Geeft XP in"><span>Geeft XP in</span>{gain.map((s) => <button key={s} type="button" aria-pressed={f.skill === s} aria-label={s} title={s} onClick={() => set('skill', f.skill === s ? '' : s)}><SkillIcon skill={s} size={25} /></button>)}</div>
      {on && <p className="ql-say" role="status"><span>{nl(vis.length)} {vis.length === 1 ? 'quest' : 'quests'}</span>{f.skill && <span>Met {f.skill} XP</span>}<button type="button" onClick={() => setF(NONE)}>Filters wissen</button></p>}
      {sort === 'wiki' && route.error && <p className="ql-say">De optimal route van de wiki is nu niet te laden. Je ziet de beste volgorde voor jou.</p>}
      {groups.map((g) => {
        const l = vis.filter((r) => r.g === g); if (!l.length) return null;
        const n = Math.max(more[g] || (on ? 40 : g === 'now' || !known ? 12 : 6), l.findIndex((r) => r.q.n === open) + 1);
        return (
          <section key={g} className={`ql-sec ${g}`}><h2>{label(g)}</h2>{known && INFO[g][1] && <p>{INFO[g][1]}</p>}
            {l.slice(0, n).map((r) => { const { q } = r, is = open === q.n; return (
              <article key={q.n} id={`ql-${normTitle(q.n)}`} className={is ? 'on' : ''}>
                {manualQuests && <button type="button" className="ql-tick" aria-pressed={g === 'done'} aria-label={g === 'done' ? `${q.n} op open zetten` : `${q.n} op gedaan zetten`} onClick={() => mark([q.n], g === 'done' ? null : 'done')}>{g === 'done' && <Icon name="check" size={15} stroke={3} />}</button>}
                <button type="button" className="ql-row" aria-expanded={is} onClick={() => setOpen(is ? '' : q.n)}>
                  <img {...pic(q.im ? wikiFile(game, q.im) : artUrl(game, 'avontuur'), '132px')} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallImg} />
                  <span className="ql-n"><b>{title(q.n)}</b><small>{/miniquest/.test(q.n) && <span>Miniquest</span>}{q.df && <span>{q.df}</span>}<span>{questTime(q.len)}</span>{q.qp > 0 && <span>{q.qp} QP</span>}{r.opens > 0 && <span>opent {r.opens}</span>}</small></span>
                  <Xp q={q} skill={f.skill} /><State r={r} known={known} />
                </button>
                {is && <Detail r={r} rows={byName} levels={levels} known={known} go={go} manual={manualQuests} mark={mark} before={manualQuests && g !== 'done' ? doneWith(q.n, quests).filter((x) => x !== q.n && byName.get(x)?.g !== 'done') : []} />}
              </article>); })}
            {l.length > n && <button type="button" className="btn ql-more" onClick={() => setMore((o) => ({ ...o, [g]: n + 40 }))}>Toon nog {l.length - n}</button>}
          </section>);
      })}
      {!vis.length && <p className="fm-none">Geen quest gevonden. Wis een filter om weer meer te zien.</p>}
    </div>
  );
}
