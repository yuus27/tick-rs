// Quest helper (RS3, nieuw ontwerp): voorbereiden, stap voor stap, de hele quest op één pagina, en de volledige guide.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { useScene } from '../../lib/scene.js';
import { questScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl } from '../../lib/format.js';
import { toDoc, questStatus } from '../../lib/wiki.js';
import { levelFor } from '../../lib/xp.js';
import { skillMax, curGame } from '../../lib/games.js';
import { mapHref } from '../../lib/map.js';
import { wayTo } from '../../lib/mapplaces.js';
import { useTravel } from '../../lib/useTravel.js';
import { questTime } from '../../lib/hall.js';
import { readSteps, stepText } from '../../lib/queststeps.js';
import { loadGuide, pagesOf, loadInfo, enrich, isPortrait } from '../../lib/questguide.js';
import { acctOf, useQuestProg } from '../../lib/questprog.js';
import { useAch } from '../../lib/useAch.js';
import { nearbyAch, openedBy } from '../../lib/cape.js';
import { townAt } from '../../lib/areas.js';
import AchSlip from './AchSlip.jsx';
import { openMini } from '../../lib/questmini.js';
import { AskButton } from '../AskClaude.jsx';
import WikiContent from '../WikiContent.jsx';
import ClueMap from '../ClueMap.jsx';
import { ErrorBox, Skel, SkillIcon } from '../ui.jsx';
import { fallImg } from './GoalWall.jsx';
import { Tok, Chat, Notes, Pic, size } from './QuestBits.jsx';

const STYLE = { melee: 'melee', magic: 'magic', ranged: 'ranged', necromancy: 'necromancy', necrotic: 'necromancy' };
const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}` : l[0] || '');
function foeText(m) {
  if (!m) return null;
  const at = [...new Set((m.at || []).map((x) => STYLE[x]).filter(Boolean))], weak = m.weak || [];
  return [at.length && at.length < 3 && `Valt aan met ${and(at)}`, m.hit && `hoogste klap ${nl(m.hit)}`, weak.length && weak.length <= 3 && `zwak voor ${and(weak)}`].filter(Boolean).join(', ');
}
const lv = (m) => (m?.lv?.length ? (m.lv.length > 1 ? `level ${m.lv[0]} tot ${m.lv.at(-1)}` : `level ${m.lv[0]}`) : null);

export default function QuestHelper({ q, title }) {
  const { rsn, player, questMap } = useApp();
  const { view, page, row, myStatus } = q;
  const name = view?.title || title;
  const guide = useAsync(() => loadGuide(name), [name], { enabled: !!view });
  const gd = guide.data;
  const pages = useMemo(() => (gd ? pagesOf(gd) : []), [gd]);
  const info = useAsync(() => loadInfo(pages), [pages], { enabled: pages.length > 0 });
  const steps = useMemo(() => (gd ? enrich(gd.steps, info.data || {}, gd.g) : []), [gd, info.data]);
  // Zonder quick guide: spullen en beloning uit de gewone questpagina
  const meta = useMemo(() => gd?.g || (view && page.data ? readSteps(toDoc(curGame(), page.data.p.text)) : null), [gd, view, page.data]);
  const prog = useQuestProg(acctOf(rsn), name);
  const { done, set, v } = prog;
  const total = steps.length;

  const [mode, setModeRaw] = useState(null);
  const auto = !prog.ready || !gd ? 'start' : myStatus === 'done' && !(v?.d?.length && v.d.length < total) ? 'start' : v?.view && total ? v.view : done.size && total ? 'stap' : 'start';
  const m = mode || auto;
  const setMode = useCallback((x) => { setModeRaw(x); if ((x === 'stap' || x === 'alles') && v) set({ view: x }); window.scrollTo({ top: 0 }); }, [set, v]);

  const at = useMemo(() => { const i = steps.findIndex((s) => s.id === v?.c); if (i >= 0) return i; const o = steps.findIndex((s) => !done.has(s.id)); return o < 0 ? Math.max(0, total - 1) : o; }, [steps, v?.c, done, total]);
  const s = steps[at];
  const go = useCallback((i) => { const x = steps[Math.max(0, Math.min(total - 1, i))]; if (x) set({ c: x.id, n: total }); }, [steps, total, set]);
  const finish = useCallback(() => {
    const x = steps[at]; if (!x) return;
    const nextI = at + 1;
    set((o) => ({ d: [...new Set([...(o.d || []), x.id])], n: total, c: steps[nextI]?.id || x.id, view: 'stap' }));
    if (nextI >= total) { setModeRaw('einde'); window.scrollTo({ top: 0 }); }
  }, [steps, at, total, set]);
  const toggle = (x) => set((o) => { const d = new Set(o.d || []); const was = d.has(x.id); if (was) d.delete(x.id); else d.add(x.id); const open = steps.find((y) => !d.has(y.id)); return { d: [...d], n: total, c: was ? x.id : open?.id || x.id }; });
  const upTo = (i) => set((o) => ({ d: [...new Set([...(o.d || []), ...steps.slice(0, i).map((x) => x.id)])], n: total, c: steps[i]?.id || o.c }));
  const begin = (i = at) => { document.activeElement?.blur?.(); set({ n: total, c: steps[i]?.id, view: 'stap' }); setModeRaw('stap'); window.scrollTo({ top: 0 }); };
  const again = () => { document.activeElement?.blur?.(); set({ d: [], p: [], c: steps[0]?.id, n: total, view: 'stap' }); setModeRaw('stap'); window.scrollTo({ top: 0 }); };

  // Enter = klaar, pijltjes = bladeren
  useEffect(() => {
    if (m !== 'stap' || !total) return undefined;
    const f = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [role=dialog], .leaflet-container')) return;
      if (e.key === 'ArrowLeft') go(at - 1);
      else if (e.key === 'ArrowRight') go(at + 1);
      else if (e.key === 'Enter' && !e.target.closest?.('a, button')) finish();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [m, at, total, go, finish]);

  // De achtergrond gaat mee naar de plek van de stap
  const spot = useMemo(() => { if (m !== 'stap') return null; for (let i = at; i >= 0 && i > at - 12; i--) { const x = steps[i]?.w; if (x?.k === 'loc' && x.w >= 900 && x.w > x.h * 1.3 && !/map|icon/i.test(x.im)) return x; } return null; }, [m, at, steps]);
  useScene(spot ? questScene(spot.n, wikiFile(curGame(), spot.im)) : row?.im ? questScene(name, wikiFile(curGame(), row.im)) : null);

  if (page.error) return <div className="page"><div className="card"><ErrorBox error={page.error} onRetry={page.reload} /></div></div>;
  const tabs = [['start', 'Voorbereiden'], ...(total ? [['stap', 'Stap voor stap'], ['alles', 'Hele quest']] : []), ['guide', 'Volledige guide']];
  return (
    <div className={`page qh qh-${m}`}>
      <header className="qh-top">
        {m === 'start' ? <a href={href('quests')} className="qh-name">Quests</a> : <button type="button" className="qh-name" onClick={() => setMode('start')}>{view?.display || title}</button>}
        <div className="wst-pick" role="group" aria-label="Hoe wil je de quest zien">{tabs.map(([k, l]) => <button key={k} type="button" aria-pressed={k === m} onClick={() => (k === 'stap' ? begin() : setMode(k))}>{l}</button>)}</div>
        {total > 0 && <button type="button" className="btn qh-mini" title="Blijft boven je game staan" onClick={() => { if (!v?.c) set({ n: total, c: steps[at].id }); openMini(name); }}>Klein venster</button>}
      </header>
      {!view ? <div className="col" style={{ gap: 16 }} aria-busy="true"><Skel h={90} w="60%" /><Skel h={240} /></div>
        : m === 'guide' ? <section className="card qh-guide"><WikiContent html={view.html} /><div style={{ clear: 'both' }} /></section>
          : m === 'stap' && s ? <Step {...{ s, at, steps, total, done, gd, go, finish, upTo, info }} seen={myStatus === 'done' && done.size < total} end={() => setModeRaw('einde')} />
            : m === 'alles' && total ? <All {...{ steps, gd, done, toggle, upTo, at, begin }} />
              : m === 'einde' ? <End {...{ q, name, gd, again, meta, setMode }} />
                : <Start {...{ q, name, gd, meta, info: info.data || {}, steps, total, done, at, begin, again, prog, player, questMap, guide, setMode }} />}
    </div>
  );
}

// ---------- voorbereiden ----------
function Start({ q, name, gd, meta, info, steps, total, done, at, begin, again, prog, player, questMap, guide, setMode }) {
  const { view, row, gone, skills, prereqs, prereqMet, knownQuest, needQp, myQp, qpOk, hasLevels, myStatus, inGoals, addGoal, ask, manualQuests, setQuest, toast } = q;
  const fights = new Set(steps.filter((s) => s.fight && s.foe).map((s) => s.foe.n)).size, isDone = myStatus === 'done';
  const d = meta?.details || { items: [], recommended: [], enemies: [] };
  const xpOf = Object.fromEntries((player.data?.skills || []).map((x) => [x.name, x]));
  const gains = Object.entries(row?.xp || {}).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([sk, xp]) => { const c = xpOf[sk], from = c?.level; return { sk, xp, from, to: c ? Math.max(from, levelFor((c.xp || 0) + xp, sk, skillMax(curGame(), sk))) : null }; });
  const other = (meta?.rewards || []).filter((r) => { const t = stepText(r.tok); return !/experience|quest points?\b|\bxp\b|kudos|treasure hunter|\bmusic\b/i.test(t) && t.length > 6; }).slice(0, 6);
  const part = gd?.g.parts.filter((p) => p.startsWith(`${name}: `)) || [], loose = part.length > 0 && total < 4;
  const enemies = d.enemies.map((e) => ({ e, x: e.tok.filter((t) => typeof t !== 'string').map((t) => info[t.to.charAt(0).toUpperCase() + t.to.slice(1)]).find((x) => x?.im) || null })).slice(0, 8);
  const pack = (i) => prog.set((o) => { const p = new Set(o.p || []); if (p.has(i)) p.delete(i); else p.add(i); return { p: [...p] }; });
  const busyNow = done.size > 0 && done.size < total;
  const bad = skills.filter((s) => s.ok === false).length + prereqs.filter((t) => knownQuest(t) && !prereqMet(t)).length + (qpOk === false ? 1 : 0);
  return (
    <>
      <div className="qh-hero"><h1>{view.display}</h1>
        <p>{gone ? 'Deze quest is uit de game gehaald. Je kunt hem niet meer doen, en hij telt nergens voor mee.' : [isDone && 'Deze quest heb je gedaan.', loose ? 'Deze quest bestaat uit losse delen, elk met eigen stappen.' : total ? `${total === 1 ? '1 stap' : `${total} stappen`}${fights ? `, met ${fights === 1 ? 'één gevecht' : `${fights} gevechten`}` : ', zonder gevecht'}.` : guide.loading ? 'De stappen worden opgehaald.' : 'Voor deze quest heeft de wiki geen losse stappen. De volledige guide staat hieronder klaar.', row?.len && questTime(row.len) && `${questTime(row.len)}.`].filter(Boolean).join(' ')}</p>
        <div className="row wrap" style={{ gap: 10 }}>
          {loose ? null : total > 0 ? <button type="button" className="btn primary" onClick={() => (isDone && !busyNow ? again() : begin())}>{busyNow ? `Verder met stap ${at + 1} van ${total}` : isDone ? 'Speel hem nog eens' : 'Begin met stap 1'}</button> : !guide.loading && <button type="button" className="btn primary" onClick={() => setMode('guide')}>Open de volledige guide</button>}
          {!isDone && !gone && <button type="button" className="btn" onClick={addGoal} disabled={inGoals}>{inGoals ? 'Staat bij je goals' : 'Zet bij mijn goals'}</button>}
          {manualQuests && !gone && <button type="button" className="btn" onClick={() => { setQuest(name, isDone ? null : 'done'); toast(isDone ? 'Weer op open gezet' : `${name} staat op gedaan`, 'ok'); }}>{isDone ? 'Zet weer op open' : 'Deze heb ik al gedaan'}</button>}
          <AskButton ask={ask} label="Vraag AI" />
        </div>
      </div>
      {guide.error && <div className="card"><ErrorBox error={guide.error} onRetry={guide.reload} /></div>}
      {part.length > 0 && <section className="qh-parts"><h2>De delen</h2><ul>{part.map((p) => { const st = questStatus(questMap, p); return <li key={p}><a href={href('quests', p)}><b>{p.replace(`${name}: `, '')}</b><span>{st === 'done' ? 'Gedaan' : st === 'started' ? 'Bezig' : 'Nog open'}</span></a></li>; })}</ul></section>}
      {!gone && <div className="qh-cols">
        <section><h2>{bad ? `Je mist nog ${bad === 1 ? 'iets' : `${bad} dingen`}` : hasLevels ? 'Je kunt beginnen' : 'Wat je nodig hebt'}</h2><ul>
          {skills.map((s) => <li key={s.skill} className={s.ok === false ? 'no' : s.ok ? 'ok' : ''}><SkillIcon skill={s.skill} size={24} /><span><a href={href('skills', s.skill)}>{s.skill} {s.level}</a>{s.mine != null && <small>{s.ok ? `Jij hebt ${s.mine}` : `Jij hebt ${s.mine}, nog ${s.level - s.mine} level${s.level - s.mine === 1 ? '' : 's'}${s.boostable ? '. Boosten mag' : ''}`}</small>}</span></li>)}
          {prereqs.map((t) => { const k = knownQuest(t), ok = prereqMet(t); return <li key={t} className={k ? (ok ? 'ok' : 'no') : ''}><i aria-hidden="true">{k ? (ok ? '✓' : '✕') : '?'}</i><span><a href={href('quests', t)}>{t}</a><small>{ok ? 'Gedaan' : k === 'started' ? 'Mee bezig' : k ? 'Nog te doen' : 'Controleer zelf'}</small></span></li>; })}
          {needQp > 0 && <li className={qpOk === false ? 'no' : qpOk ? 'ok' : ''}><i aria-hidden="true">{qpOk === false ? '✕' : qpOk ? '✓' : '?'}</i><span>{needQp} quest points<small>{myQp != null ? `Jij hebt ${myQp}` : ''}</small></span></li>}
          {!skills.length && !prereqs.length && !needQp && <li><span>Geen level of andere quest nodig</span></li>}
          {d.start?.length > 0 && <li><i aria-hidden="true">⚑</i><span><Tok t={d.start} /><small>Hier begin je{d.startAt && <>. <a href={mapHref({ ...d.startAt, zoom: 2, label: name })}>Toon op de kaart</a></>}</small></span></li>}
        </ul></section>
        <section><h2>Pak mee</h2><ul className="qh-pack">
          {d.items.map((r, i) => <li key={i}><button type="button" aria-pressed={prog.pack.has(i)} onClick={() => pack(i)}><i aria-hidden="true">✓</i><span><Tok t={r.tok} plain />{r.subs.slice(0, 3).map((x, j) => <small key={j}><Tok t={x} plain /></small>)}</span></button></li>)}
          {!d.items.length && <li><span>{meta ? 'Je hebt geen items nodig' : 'Even laden'}</span></li>}
        </ul>
          {d.recommended.length > 0 && <details className="nx-more"><summary>Ook handig ({d.recommended.length})</summary><ul>{d.recommended.map((r, i) => <li key={i}><span><Tok t={r.tok} />{r.subs.slice(0, 3).map((x, j) => <small key={j}><Tok t={x} /></small>)}</span></li>)}</ul></details>}</section>
        <section><h2>{isDone ? 'Dit leverde het op' : 'Dit levert het op'}</h2><ul>
          {gains.map((g) => <li key={g.sk}><SkillIcon skill={g.sk} size={24} /><span>{nl(g.xp)} {g.sk} XP{!isDone && g.to > g.from && <small>Je gaat van {g.from} naar {g.to}</small>}</span></li>)}
          {(row?.ch || []).map(([k, xp], i) => <li key={`c${i}`}><i aria-hidden="true">★</i><span>{nl(xp)} XP{k === 'combat' ? ' in een combat skill naar keuze' : ' in een skill naar keuze'}</span></li>)}
          {row?.qp > 0 && <li><i aria-hidden="true">!</i><span>{row.qp} quest point{row.qp === 1 ? '' : 's'}</span></li>}
          {other.map((r, i) => <li key={i}><span><Tok t={r.tok} /></span></li>)}
        </ul></section>
      </div>}
      {!gone && enemies.length > 0 && <section className="qh-foes"><h2>{enemies.length === 1 ? 'Dit gevecht komt eraan' : 'Deze vijanden kom je tegen'}</h2><ul className={enemies.length === 1 ? 'one' : ''}>{enemies.map(({ e, x }, i) => <li key={i}><Pic x={x} /><b><Tok t={e.tok} plain /></b>{foeText(x?.m) && <span>{foeText(x.m)}</span>}</li>)}</ul></section>}
      {!gone && gd?.g.opens?.length > 0 && <Opens gd={gd} questMap={questMap} />}
    </>
  );
}
function Opens({ gd, questMap, big }) {
  const l = [...new Map(gd.g.opens.flatMap((o) => o.tok.filter((x) => typeof x !== 'string').slice(0, 1)).map((x) => x.to.split('/')[0]).map((n) => [n, { to: n }])).values()].slice(0, 14);
  return l.length ? <section className="qh-opens"><h2>{big ? 'Hier heb je hem voor nodig' : 'Nodig voor'}</h2><p>{l.map((x) => { const d = questStatus(questMap, x.to) === 'done'; return <a key={x.to} href={questStatus(questMap, x.to) ? href('quests', x.to) : href('wiki', x.to)} className={d ? 'ok' : ''}>{x.to}{d ? ' ✓' : ''}</a>; })}</p></section> : null;
}

// ---------- balk met de delen ----------
function Parts({ gd, steps, done, at, go }) {
  return (
    <nav className="qh-ch" aria-label="Delen van de quest">{gd.g.sections.map((c, i) => { const l = steps.filter((x) => x.sec === i), n = l.filter((x) => done.has(x.id)).length; return (
      <button key={i} type="button" style={{ '--n': Math.max(2, l.length), '--p': `${(n / l.length) * 100}%` }} aria-current={steps[at]?.sec === i ? 'step' : undefined} title={`${c.name || 'De quest'}: ${n} van ${l.length} klaar`} onClick={() => go((l.find((x) => !done.has(x.id)) || l[0]).i)}><i />{c.name || 'De quest'}</button>); })}</nav>
  );
}

// ---------- één stap ----------
function Near({ p }) {
  const { judged, toggle } = useAch(), [hide, setHide] = useState([]);
  const town = useMemo(() => townAt(p), [p]), list = useMemo(() => nearbyAch(judged, town), [judged, town]);
  if (!town || !judged || hide.includes(town)) return null;
  return <AchSlip key={town} title={`Je bent nu vlak bij ${town}`} sub="Deze achievements kun je meteen meepakken." list={list} toggle={toggle} onHide={() => setHide((h) => [...h, town])} />;
}
function Step({ s, at, steps, total, done, gd, go, finish, upTo, seen, end }) {
  const { teleports, ctx } = useTravel();
  const sec = gd.g.sections[s.sec], prev = steps[at - 1], next = steps[at + 1];
  const p = s.p, moved = p && (!prev?.p || Math.max(Math.abs(prev.p.x - p.x), Math.abs(prev.p.y - p.y)) > 60);
  const way = useMemo(() => (moved && s.sure !== 'laatst' ? wayTo(p, teleports, ctx) : null), [p, moved, s.sure, teleports, ctx]);
  const open = steps.slice(0, at).filter((x) => !done.has(x.id)).length;
  const first = sec.steps[0]?.i === s.i;
  const fig = s.foe || s.w, tall = isPortrait(fig), pts = useMemo(() => (p ? [{ x: p.x, y: p.y, color: 'var(--acc)', strong: true, label: s.place || undefined, show: !!s.place }] : []), [p, s.place]);
  const top = useRef(null);
  useEffect(() => { if (top.current && top.current.getBoundingClientRect().top < 0) window.scrollTo({ top: 0 }); }, [at]);
  return (
    <div ref={top}>
      <Parts {...{ gd, steps, done, at, go }} />
      {seen && <div className="qh-warn ok"><span>tick. ziet dat je deze quest hebt gehaald.</span><button type="button" className="btn sm" onClick={end}>Rond af</button></div>}
      <main className={`qh-step ${fig || p ? '' : 'solo'}`} aria-live="polite">
        <div className="qh-l"><div className="qh-tx" key={s.id}>
          <p className="qh-k">Stap {at + 1} van {total}{done.has(s.id) ? ', klaar' : ''}{open > 0 && !done.has(s.id) && <> <button type="button" onClick={() => upTo(at)}>Vink de {open === 1 ? '1 stap' : `${open} stappen`} hiervoor af</button></>}</p>
          <h1 className={size(s.t)}><Tok t={s.t} plain /></h1>
          {first && sec.need.map((n, i) => <p key={i} className="qh-need"><b>{n.rec ? 'Handig in dit deel' : 'Nodig in dit deel'}</b> <Tok t={n.tok} /></p>)}
          {first && sec.text.slice(0, 2).map((t, i) => <div key={i} className="qh-n"><Tok t={t} /></div>)}
          <Notes list={s.notes} />
          <Chat list={s.chat} />
          {s.foe && <div className="qh-foe"><b>{s.foe.n.replace(/ \(.*\)$/, '')}{lv(s.foe.m) ? `, ${lv(s.foe.m)}` : ''}</b>{foeText(s.foe.m) && <span>{foeText(s.foe.m)}</span>}</div>}
          {s.items.length > 0 && <div className="qh-it">{s.items.map((x) => <a key={x.n} href={href('wiki', x.n)}><Pic x={x} />{x.n}</a>)}</div>}
        </div>{p && s.sure !== 'laatst' && !seen && <Near p={p} />}</div>
        <div className="qh-rt" key={`r${fig?.im || ''}${p ? `${p.x},${p.y}` : ''}`}>
          {fig && (tall ? <Pic x={fig} className="fig" alt={fig.n} /> : !p || fig.k !== 'loc' ? <Pic x={fig} className="shot" alt={fig.n} /> : null)}
          {p && <div className="qh-map"><div><ClueMap bare game={curGame()} points={pts} mapId={p.mapId ?? -1} plane={p.mapId > 0 ? p.plane || 0 : 0} fitKey={`${p.x},${p.y}`} /></div>
            <p>{s.sure === 'op' ? s.place || 'Hier moet je zijn' : s.sure === 'bij' ? `In de buurt van ${s.place.replace(/^(Bij|At) /, '')}` : `Laatst bekende plek${s.place ? `: ${s.place}` : ''}`}{s.sure === 'op' && p.plane > 0 && [-1, 0, 28].includes(p.mapId ?? -1) ? `, verdieping ${p.plane}` : ''}{way && way.dist <= 400 && <small>{way.t.kind === 'lodestone' ? `${way.t.name.replace(/ lodestone$/i, '')} lodestone` : way.t.name}{way.dist > 5 ? `, dan ${way.dist} tegels naar het ${way.dir}` : ''}</small>} <a href={mapHref({ ...p, zoom: 2, label: s.place || undefined })}>Grote kaart</a></p></div>}
        </div>
      </main>
      <footer className="qh-ft"><div>
        <button type="button" className="btn" onClick={() => go(at - 1)} disabled={!at}>Terug</button>
        <p>{next ? <><b>Hierna</b> <Tok t={next.t} plain /></> : 'Dit is de laatste stap'}</p>
        {done.has(s.id) && next ? <button type="button" className="btn primary" onClick={() => go(at + 1)}>Volgende</button> : <button type="button" className="btn primary" onClick={finish}>{next ? 'Klaar' : 'Quest klaar'}</button>}
      </div></footer>
    </div>
  );
}

// ---------- de hele quest op één pagina ----------
function All({ steps, gd, done, toggle, upTo, at, begin }) {
  const [gap, setGap] = useState(null);
  const here = useRef(null);
  useEffect(() => { if (done.size) here.current?.scrollIntoView({ block: 'center' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tick = (s) => { const n = steps.slice(0, s.i).filter((x) => !done.has(x.id)).length; setGap(!done.has(s.id) && n ? { i: s.i, n } : null); toggle(s); };
  const jump = (i) => document.getElementById(`deel-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <div className="qh-all">
      <nav aria-label="Delen van de quest"><b>{done.size ? `${steps.filter((x) => done.has(x.id)).length} van ${steps.length} klaar` : `${steps.length} stappen`}</b>
        {gd.g.sections.map((c, i) => { const n = c.steps.filter((x) => done.has(x.id)).length; return <button key={i} type="button" className={n === c.steps.length ? 'ok' : ''} onClick={() => jump(i)}>{c.name || 'De quest'}<small>{n === c.steps.length ? '✓' : `${n}/${c.steps.length}`}</small></button>; })}</nav>
      <div>{gd.g.sections.map((c, i) => (
        <section key={i} id={`deel-${i}`}><h2>{c.name || 'De quest'}</h2>
          {c.need.map((n, j) => <p key={j} className="qh-need"><b>{n.rec ? 'Handig' : 'Nodig'}</b> <Tok t={n.tok} /></p>)}
          {c.text.slice(0, 3).map((t, j) => <div key={j} className="qh-n"><Tok t={t} /></div>)}
          <ol>{steps.filter((x) => x.sec === i).map((s) => (
            <li key={s.id} ref={s.i === at ? here : undefined} className={`${done.has(s.id) ? 'done' : ''} ${s.i === at ? 'nu' : ''}`}>
              <button type="button" className="ck" aria-pressed={done.has(s.id)} aria-label={`Stap ${s.i + 1} klaar`} onClick={() => tick(s)}>{done.has(s.id) ? '✓' : s.i + 1}</button>
              <div><button type="button" className="t" title="Open deze stap" onClick={() => begin(s.i)}><Tok t={s.t} plain /></button>
                <Notes list={s.notes} /><Chat list={s.chat} compact />
                {gap?.i === s.i && <p className="qh-gap">Heb je de {gap.n === 1 ? '1 stap' : `${gap.n} stappen`} hiervoor ook gedaan? <button type="button" className="btn sm" onClick={() => { upTo(s.i + 1); setGap(null); }}>Ja, vink ze af</button></p>}</div>
            </li>))}</ol>
        </section>))}</div>
    </div>
  );
}

// ---------- klaar ----------
function End({ q, name, gd, again, setMode }) {
  const { questMap } = useApp();
  const { myStatus, row, manualQuests, setQuest, next } = q;
  const { judged, toggle } = useAch(true, name), fresh = useMemo(() => openedBy(judged, name), [judged, name]);
  return (
    <div className="qh-end"><h1>Quest complete!</h1>
      <p>{name}{row?.qp ? ` leverde je ${row.qp} quest point${row.qp === 1 ? '' : 's'} op` : ' zit erop'}. {myStatus === 'done' ? 'Hij staat op gedaan.' : manualQuests ? 'Zet hem hier op gedaan, dan rekent tick. ermee verder.' : 'tick. ziet binnen een paar minuten vanzelf dat hij klaar is.'}</p>
      <div className="row wrap" style={{ gap: 10 }}>{manualQuests && myStatus !== 'done' && <button type="button" className="btn primary" onClick={() => setQuest(name, 'done')}>Zet op gedaan</button>}
        <a className={`btn ${manualQuests && myStatus !== 'done' ? '' : 'primary'}`} href={href('quests')}>Kies je volgende quest</a>{next && <a className="btn" href={href('quests', next)}>Volgende in de route: {next}</a>}
        <button type="button" className="btn" onClick={() => setMode('alles')}>Bekijk de stappen</button><button type="button" className="btn" onClick={again}>Begin opnieuw</button></div>
      {fresh.length > 0 && <AchSlip key={name} title="Hierdoor vrijgekomen" sub="Voor deze achievements had je deze quest nodig." list={fresh} toggle={toggle} />}
      <Opens gd={gd} questMap={questMap} big />
    </div>
  );
}
