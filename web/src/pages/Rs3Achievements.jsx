// RS3 achievements: per categorie wat je al hebt, wat je nu kunt halen en wat je nog mist.
// Jagex geeft je voortgang niet door (alleen WikiSync, als je die gebruikt), dus je vinkt ze zelf af.
import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import AchRound from '../components/v3/AchRound.jsx';
import { isV3 } from '../lib/places.js';
import { useAsync } from '../lib/api.js';
import { href } from '../lib/router.js';
import { nl } from '../lib/format.js';
import { questStatus } from '../lib/wiki.js';
import { rs3Data } from '../lib/rs3cost.js';
import { judgeAch } from '../lib/rs3ach.js';
import { PageHead, SkelRows, ErrorBox, Bar, Icon, SkillIcon, Toggle } from '../components/ui.jsx';

const STATUS = { done: ['check', 'var(--up)'], ready: ['spark', 'var(--acc)'], locked: ['lock', 'var(--dim)'] };

export default function Rs3Achievements() {
  const { cfg, levels, questMap, rsn, rs3log, update, player, settings } = useApp();
  const data = useAsync(() => rs3Data('ach'), []);
  const key = acctKey('rs3', rsn);
  const mine = rs3log?.[key]?.ach || null;
  const synced = player.data?.achIds || null;
  const doneSet = useMemo(() => new Set([...(rs3log?.[key]?.achDone || [])]), [rs3log, key]);
  const toggle = (n) => update('rs3log', (all) => {
    const cur = new Set(all?.[key]?.achDone || []);
    if (cur.has(n)) cur.delete(n); else cur.add(n);
    return { ...(all || {}), [key]: { ...((all || {})[key] || {}), achDone: [...cur] } };
  });
  const [cat, setCat] = useState(null);
  const [q, setQ] = useState('');
  const [view, setView] = useState('ready');
  const [hideDone, setHideDone] = useState(true);

  const judged = useMemo(() => (data.data ? judgeAch(data.data.achievements, { levels: levels || {}, quest: (t) => questStatus(questMap, t), done: doneSet, syncedIds: synced }) : null), [data.data, levels, questMap, doneSet, synced]);
  const cats = useMemo(() => {
    if (!judged) return [];
    const m = new Map();
    for (const a of judged) {
      const c = m.get(a.c1) || { n: a.c1, total: 0, done: 0, rs: 0, rsDone: 0, ready: 0 };
      c.total++; c.rs += a.rs;
      if (a.status === 'done') { c.done++; c.rsDone += a.rs; } else if (a.status === 'ready') c.ready++;
      m.set(a.c1, c);
    }
    return [...m.values()].sort((a, b) => b.total - a.total);
  }, [judged]);
  const totals = useMemo(() => cats.reduce((t, c) => ({ total: t.total + c.total, done: t.done + c.done, rs: t.rs + c.rs, rsDone: t.rsDone + c.rsDone, ready: t.ready + c.ready }), { total: 0, done: 0, rs: 0, rsDone: 0, ready: 0 }), [cats]);
  const list = useMemo(() => {
    if (!judged) return [];
    const t = q.trim().toLowerCase();
    return judged.filter((a) => (!cat || a.c1 === cat) && (!t || `${a.n} ${a.d} ${a.c2}`.toLowerCase().includes(t)) && (view === 'all' || a.status === view) && (!hideDone || a.status !== 'done' || view === 'done'))
      .sort((a, b) => (a.status === 'ready' ? 0 : 1) - (b.status === 'ready' ? 0 : 1) || a.gap - b.gap || b.rs - a.rs)
      .slice(0, 120);
  }, [judged, cat, q, view, hideDone]);

  const full = judged && (
    <>
          <section className="card col" style={{ gap: 10 }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <button className={`chip ${!cat ? 'on' : ''}`} onClick={() => setCat(null)}>Alles</button>
              {cats.map((c) => <button key={c.n} className={`chip ${cat === c.n ? 'on' : ''}`} onClick={() => setCat(cat === c.n ? null : c.n)}>{c.n} <span className="n">{c.done}/{c.total}</span></button>)}
            </div>
            {cat && (() => { const c = cats.find((x) => x.n === cat); return c ? <div className="col" style={{ gap: 4 }}><Bar value={c.done / c.total} /><span className="small dim">{c.done} van {c.total} · {nl(c.rsDone)}/{nl(c.rs)} RuneScore · {c.ready} nu te halen</span></div> : null; })()}
            <div className="row between wrap" style={{ gap: 10 }}>
              <div className="seg" role="group" aria-label="Weergave">
                {[['ready', 'Nu te halen'], ['locked', 'Nog niet'], ['done', 'Behaald'], ['all', 'Alles']].map(([k, l]) => <button key={k} type="button" className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>)}
              </div>
              <input className="input" style={{ maxWidth: 260 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek een achievement…" aria-label="Zoek een achievement" />
              {view === 'all' && <span className="row" style={{ gap: 8 }}><span className="small">Hide completed</span><Toggle on={hideDone} onChange={setHideDone} label="Hide completed" /></span>}
            </div>
            <div className="col" style={{ gap: 4 }}>
              {list.map((a) => {
                const st = STATUS[a.status];
                return (
                  <div key={a.n} className="list-row" style={{ alignItems: 'flex-start', gap: 10, padding: '9px 6px', opacity: a.status === 'done' ? 0.6 : 1 }}>
                    <button type="button" className="btn sm icon ghost" onClick={() => toggle(a.n)} disabled={a.synced} aria-pressed={a.status === 'done'} aria-label={a.status === 'done' ? `${a.n}: niet behaald` : `${a.n}: behaald`} title={a.synced ? 'Behaald volgens WikiSync' : 'Afvinken'}>
                      <Icon name={st[0]} size={15} style={{ color: st[1] }} />
                    </button>
                    <div className="grow col" style={{ gap: 3, minWidth: 0 }}>
                      <span className="row wrap" style={{ gap: 8 }}><a href={href('wiki', a.p || a.n)} style={{ fontWeight: 600 }}>{a.n}</a><span className="small dim">{a.c1}{a.c2 ? ` · ${a.c2}` : ''}</span></span>
                      {a.d && <span className="small">{a.d}</span>}
                      {a.rq.length > 0 && (
                        <div className="row wrap" style={{ gap: 5 }}>
                          {a.rq.map((r, i) => r.t === 'o'
                            ? <span key={i} className={`tag ${a.status === 'done' ? '' : r.ok ? 'ok' : r.ok == null ? '' : 'no'}`}>één van: {r.alts.map((x) => (x.t === 's' ? `${x.l} ${x.n}` : x.n)).join(' / ')}</span>
                            : r.t === 's'
                            ? <span key={i} className={`tag ${a.status === 'done' ? '' : r.ok ? 'ok' : 'no'}`}><SkillIcon skill={r.n} size={12} /> {r.ok ? '' : `${r.have}/`}{r.l}</span>
                            : r.t === 'q' ? <a key={i} href={href('quests', r.n)} className={`tag ${a.status === 'done' ? '' : r.ok ? 'ok' : r.ok == null ? '' : 'no'}`}>{r.partial ? 'Gestart: ' : ''}{r.n}</a>
                              : <span key={i} className={`tag ${a.status === 'done' ? '' : r.ok ? 'ok' : 'no'}`}>{r.n}</span>)}
                        </div>
                      )}
                    </div>
                    <span className="mono small" title="RuneScore">{a.rs}</span>
                  </div>
                );
              })}
              {!list.length && <span className="small dim">Niets in deze weergave.</span>}
            </div>
          </section>
          <span className="small dim">{nl(totals.total)} achievements met hun eisen van de RuneScape Wiki. "Available now" = je hebt de skills en quests die de wiki noemt; sommige achievements hebben ook iets nodig wat niet in de eisen staat.</span>
    </>
  );
  if (isV3(settings) && judged) return <AchRound judged={judged} totals={totals} toggle={toggle} synced={!!synced}>{full}</AchRound>;

  return (
    <div className="page col" style={{ gap: 18 }}>
      <PageHead eyebrow={<><span>{cfg.label}</span><span className="dim">{synced ? 'voortgang via WikiSync + jouw vinkjes' : 'vink af wat je hebt'}</span></>} title="Achievements"
        sub="Per categorie wat je al hebt, wat je nu kunt halen en wat je nog mist" />
      {data.error ? <ErrorBox error={data.error} onRetry={data.reload} /> : !judged ? <SkelRows n={6} h={48} /> : (
        <>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            <div className="card stat col"><span className="lbl">Completed</span><span className="val num">{nl(totals.done)}</span><span className="small dim">van {nl(totals.total)}</span></div>
            <div className="card stat col"><span className="lbl">RuneScore</span><span className="val num">{nl(totals.rsDone)}</span><span className="small dim">van {nl(totals.rs)}</span></div>
            <div className="card stat col"><span className="lbl">Available now</span><span className="val num acc">{nl(totals.ready)}</span><span className="small dim">je voldoet aan alle eisen</span></div>
          </div>
          {!synced && !mine && doneSet.size === 0 && <span className="small dim">Jagex geeft je achievements niet door aan andere apps. Vink af wat je al hebt; tick. onthoudt het per account. Gebruik je WikiSync in de RS3-client, dan komt het vanzelf.</span>}
          {full}
        </>
      )}
    </div>
  );
}
