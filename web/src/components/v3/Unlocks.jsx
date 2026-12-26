// Unlocks (RS3, nieuw ontwerp): schuif een level omhoog en zie wat er vrijkomt. Eronder je stappenplan (de vroegere Pathway).
import { useBack } from '../../lib/scroll.js';
import { useEffect, useMemo } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { useQuestPlan } from '../../lib/useQuestPlan.js';
import { useBosses } from '../../lib/useBosses.js';
import { loadMethods } from '../../lib/intel.js';
import { useJudgedMethods } from '../../lib/mmg.js';
import { unlockTracks, unlockTitle } from '../../lib/unlocks.js';
import { blockScene } from '../../lib/today.js';
import { useScene } from '../../lib/scene.js';
import { skillScene, bossScene, placeScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href, wikiHref } from '../../lib/router.js';
import { xpFor } from '../../lib/xp.js';
import { skillMax } from '../../lib/games.js';
import { nl, short } from '../../lib/format.js';
import Pathway, { StepRow, StepHtml, Chips } from '../../pages/Pathway.jsx';
import { ErrorBox, Skel, Toggle } from '../ui.jsx';
import { fallImg } from './GoalWall.jsx';
import { hideImg } from './TopNav.jsx';
import { pic } from '../../lib/pic.js';

const imgOf = (x) => (x.type === 'quest' ? (x.im ? wikiFile('rs3', x.im) : '/api/art/rs3-avontuur') : x.type === 'boss' ? bossScene(x.key).img : blockScene({ kind: 'money', title: x.title, category: x.category }).img);
const linkOf = (x) => (x.type === 'quest' ? href('quests', x.title) : x.type === 'boss' ? href('bosses', x.key) : x.page ? wikiHref(x.page) : '#/money');

function Track({ track, level, setLevel }) {
  const end = Math.min(skillMax('rs3', track.skill), Math.max(track.list[track.list.length - 1].level + 2, track.cur + 5));
  // Loopt een skill heel lang door, dan tonen we wat er het eerst komt
  const list = track.list.slice(0, 16), top = Math.min(end, track.list.length > 16 ? list[15].level + 1 : end);
  const n = track.list.filter((x) => x.level > (list[list.length - 1]?.level ?? 0)).length;
  return (<>
    <input className="un-range" type="range" aria-label={`Tot welk level ${track.skill}?`} aria-valuetext={unlockTitle(track, level)} min={track.cur} max={top} value={Math.min(level, top)} style={{ '--v': `${((Math.min(level, top) - track.cur) / Math.max(1, top - track.cur)) * 100}%` }} onChange={(e) => setLevel(Number(e.target.value))} />
    <div className="un-row">{list.map((x) => <a key={x.type + x.title} href={linkOf(x)} className={x.level <= level ? 'ok' : ''}><img {...pic(imgOf(x))} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallImg} />{x.type === 'boss' && <img className="fg" {...pic(bossScene(x.key).fig)} alt="" loading="lazy" onError={hideImg} />}<i>{x.level}</i><b>{x.title}</b>{x.type !== 'quest' && <span>{x.type === 'boss' ? 'Boss' : `${short(x.profit)} per uur`}</span>}</a>)}</div>
    {n > 0 && <p className="wst-small">Hierna komen er nog {n}.</p>}
  </>);
}

function Route({ p, skill, level }) {
  const [all, setAll] = useBack('Unlocks.all', false);
  if (p.error) return <section className="un-route"><ErrorBox error={p.error} /></section>;
  if (!p.j) return <section className="un-route"><Skel h={220} /></section>;
  if (!p.j.total) return null;
  const s = p.next, need = s?.lMiss?.[0];
  const also = (x) => x.lMiss?.length > 0 && x.lMiss.every((m) => m.skill === skill && m.level <= level) && !x.qMiss?.length;
  return (
    <section className="un-route" aria-label="Stappenplan">
      <div className="un-two">
        <div>{s ? <><strong>Je stappenplan, stap {s.n} van {p.j.total}</strong><h2>{s.text.length > 110 ? `${s.text.slice(0, 110)}…` : s.text}</h2>
          {need && <p>{need.skill === skill ? 'Dezelfde skill die je hierboven bekijkt.' : `Je mist nog ${need.skill} ${need.level}. Je hebt ${need.cur}.`}</p>}{(!need || s.lMiss.length > 1 || s.qMiss?.length > 0) && <Chips s={s} />}
          {(s.text.length > 110 || s.notes) && <details className="nx-more"><summary>Lees de hele stap</summary><StepHtml html={s.html} />{s.notes && <StepHtml html={s.notes} small />}</details>}
          <div className="row wrap" style={{ gap: 10, marginTop: 14 }}><button type="button" className="btn primary" onClick={() => p.mark(s, true)}>Gedaan</button><button type="button" className="btn" onClick={() => p.mark(s, 'skip')}>Niet nodig voor mij</button></div></> : <h2>Je bent door de hele route heen</h2>}
          <div className="un-bar" role="img" aria-label={`${p.j.doneish} van ${p.j.total} stappen gedaan`}><i style={{ width: `${(p.j.doneish / p.j.total) * 100}%` }} /></div><span>{nl(p.j.doneish)} van {nl(p.j.total)} gedaan</span></div>
        {p.after.length > 0 && <div><h2 className="h">Daarna</h2><ul>{p.after.map((x) => <li key={x.id}><b>{x.n}</b><span>{x.text.length > 90 ? `${x.text.slice(0, 90)}…` : x.text}{also(x) && <em> Dit haal je ook met {skill} {level}.</em>}</span></li>)}</ul></div>}
      </div>
      {p.missed.length > 0 && <details className="nx-more"><summary>Eerder overgeslagen: {p.missed.length} {p.missed.length === 1 ? 'stap' : 'stappen'}</summary><div className="col">{p.missed.slice(0, 20).map((x) => <StepRow key={x.id} s={x} onMark={p.mark} />)}</div></details>}
      <details className="nx-more" onToggle={(e) => setAll(e.currentTarget.open)}><summary>De hele route</summary>{all && <div className="col" style={{ gap: 14, paddingTop: 12 }}>
        <div className="row between wrap" style={{ gap: 12 }}><span>Verberg stappen die je op de GE kunt kopen</span><Toggle on={p.hideGE} onChange={p.setHideGE} label="GE-stappen overslaan" /></div>{p.whole}</div>}</details>
      <p className="wst-small">Bron: {p.guide.title} van de RuneScape Wiki.{p.iron ? '' : ' Die route is geschreven voor ironmen. Zie hem dus als hulp, niet als plicht.'}</p>
    </section>
  );
}

export default function Unlocks() {
  const { game, cfg, levels, questMap, player, rsn, update, goals, toast, settings } = useApp();
  const { plan, data } = useQuestPlan('zwak'), { plan: ladder } = useBosses();
  const money = useAsync(() => loadMethods(game, cfg), [game]);
  const J = useJudgedMethods(game, money.data?.methods, levels, questMap, { limit: 30 });
  const xp = useMemo(() => Object.fromEntries((player.data?.skills || []).map((s) => [s.name, s.xp])), [player.data]);
  const tracks = useMemo(() => (player.data ? unlockTracks({ quests: data.data?.quests || [], missing: plan?.missing || {}, bosses: ladder?.list || [], methods: J.judged, levels, xp }) : []), [player.data, data.data, plan, ladder, J.judged, levels, xp]);
  const [sel, setSel] = useBack('Unlocks.sel', null), [lv, setLv] = useBack('Unlocks.lv', null), [more, setMore] = useBack('Unlocks.more', false);
  const t = tracks.find((x) => x.skill === sel) || tracks[0] || null;
  // Tot je zelf kiest, houden we de eerste keuze vast: anders springt hij als de money-methodes binnenkomen
  useEffect(() => { if (!sel && tracks.length && plan) setSel(tracks[0].skill); }, [tracks, plan, sel]);
  const level = t ? lv ?? t.start : 1, iron = settings.acct?.rs3?.iron ?? player.data?.ironman ?? false;
  useScene(t ? skillScene(t.skill) : placeScene('rs3', 'vandaag'));
  const nx = t?.list.find((x) => x.level > level), inGoals = t && (goals || []).some((g) => g.type === 'skill' && g.game === 'rs3' && g.skill === t.skill && g.level === level && !g.doneAt);
  const addGoal = () => { update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'skill', game: 'rs3', skill: t.skill, level, startXp: xp[t.skill] ?? 0, createdAt: Date.now() }]); toast(`Goal: ${t.skill} ${level}`, 'ok'); };
  const wait = player.loading || data.loading || (!plan && !!player.data && !data.error && data.data == null);
  const open = (plan?.route || []).filter((q) => q.now).slice(0, 8);
  const full = !!plan && plan.open === 0 && !data.error;
  const shown = more ? tracks : tracks.slice(0, 9).concat(tracks.slice(9).filter((x) => x === t));
  const main = !rsn ? <header className="nx-hd"><h1>Wat wil je vrijspelen?</h1><p>Vul eerst je RSN in, dan ziet tick. wat er bij jouw levels vrijkomt.</p><a className="btn primary" href="#/settings">Naar Instellingen</a></header>
    : !t ? (wait || J.loading ? <Skel h={460} /> : <section className="un-main"><header className="nx-hd"><h1>{full ? 'Je hebt alles vrijgespeeld' : 'Geen level houdt je nog tegen'}</h1><p>{full ? 'Alle quests gedaan, en geen enkele skill houdt nog iets dicht. Komt er een update met iets nieuws, dan zie je het hier.' : data.error ? 'De questlijst laadde niet. Probeer het straks opnieuw.' : 'Wat nu nog dicht zit, wacht op een andere quest of op meer dan één skill.'}</p></header>{open.length > 0 && <div className="un-row">{open.map((q) => <a key={q.n} href={href('quests', q.n)} className="ok"><img {...pic(q.im ? wikiFile('rs3', q.im) : '/api/art/rs3-avontuur')} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallImg} /><b>{q.n}</b></a>)}</div>}<div>{full ? <a className="btn primary" href="#/diaries">Wat er nog kan: achievements</a> : <a className="btn primary" href="#/quests">{plan?.ready > 0 ? `Alle ${plan.ready} quests die je nu kunt spelen` : 'Naar je quests'}</a>}</div></section>)
      : <section className="un-main">
        <header className="nx-hd"><h1>{unlockTitle(t, level)}</h1><p>{level <= t.cur ? 'Schuif naar rechts en zie wat er vrijkomt.' : <>Nog {nl(Math.max(0, xpFor(level, t.skill) - t.have))} XP.{nx ? ` De volgende komt bij level ${nx.level}: ${nx.title}.` : ''}</>}</p></header>
        <Track key={t.skill} track={t} level={level} setLevel={setLv} />
        <div className="wst-pick un-sk" role="group" aria-label="Skill">{shown.map((x) => <button key={x.skill} type="button" aria-pressed={x === t} aria-label={`${x.skill}, ${x.list.length} unlocks`} onClick={() => { setSel(x.skill); setLv(null); }}>{x.skill}<em>{x.list.length}</em></button>)}{tracks.length > 9 && <button type="button" onClick={() => setMore(!more)}>{more ? 'Minder' : 'Alle skills'}</button>}</div>
        <div className="row wrap" style={{ gap: 10 }}><button type="button" className="btn primary" disabled={level <= t.cur || inGoals} onClick={addGoal}>{inGoals ? 'Staat bij je Goals' : level <= t.cur ? 'Kies een level' : `Zet ${t.skill} ${level} als goal`}</button><a className="btn" href={href('skills', t.skill)}>Zo train je het</a>{plan?.ready > 0 && <a className="btn" href="#/quests">{plan.ready} quests kun je nu al spelen</a>}</div>
        <p className="wst-small">Alleen wat op deze ene skill wacht: quests waarvoor je de rest al hebt, bosses en money-methodes.</p>
      </section>;
  const route = <Pathway render={(p) => <Route p={p} skill={t?.skill} level={level} />} />;
  return <div className="page un">{iron ? <>{route}{main}</> : <>{main}{!full && route}</>}</div>;
}
