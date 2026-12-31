import AskBar from './AskBar.jsx';
import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useSession } from '../../lib/useSession.js';
import { lastDay } from '../../lib/focus.js';
import { useAch } from '../../lib/useAch.js';
import { capeGoals, mainGoal, nearKills } from '../../lib/cape.js';
import { bossName } from '../../lib/bosses.js';
import { useFocus } from '../../lib/useFocus.js';
import { useAsync } from '../../lib/api.js';
import { gameData } from '../../lib/rs3cost.js';
import { artUrl, fixedPlace } from '../../lib/places.js';
import { skillScene, bossScene, questScene, placeScene } from '../../lib/world.js';
import { useBrain, homeKey, loadHome } from '../../lib/useBrain.js';
import { useScene } from '../../lib/scene.js';
import { timeline } from '../../lib/progress.js';
import { diff, snapshot } from '../../lib/session.js';
import { ideas, tiles, updateFor, sinceVisit, sinceFmt, sinceLabel, justDone, dayKey, rememberTop } from '../../lib/home.js';
import { wikiFile } from '../../lib/theme.js';
import { SkillIcon, Bar, Skel, CountUp } from '../ui.jsx';
import { href, wikiHref } from '../../lib/router.js';
import { nl, short, greeting } from '../../lib/format.js';
import DayPlan from './DayPlan.jsx';
import { hideImg } from './TopNav.jsx';
import { readLog } from '../../lib/logbook.js';
import { mergeLog, kindOf } from '../../lib/advlog.js';
import { activityOf, activityScene, freshMoment, freshReport, proposeGoal, eveningOf, reportOf } from '../../lib/live.js';
import { skillMax, curGame } from '../../lib/games.js';
import { LiveHero, Moment, Report, Goals, Still, useSortedGoals } from './Live.jsx';
import { pic, swapImg } from '../../lib/pic.js';

// Geen plaatje op de wiki: dan de plek van Adventure
const fallback = (e) => { const im = e.currentTarget; if (im.dataset.f) im.style.visibility = 'hidden'; else { im.dataset.f = '1'; swapImg(im, artUrl(curGame(), 'avontuur')); } };

const COMBAT = new Set(['Attack', 'Strength', 'Defence', 'Constitution', 'Hitpoints', 'Ranged', 'Magic', 'Prayer', 'Necromancy', 'Slayer', 'Summoning']);
const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch { return {}; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* geen opslag */ } };
const linkOf = (x) => x.path || href(...x.to);

// Speeltijd die meeloopt zolang je sessie bezig is
function Playing({ since }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 20_000); return () => clearInterval(t); }, []);
  const m = Math.max(0, Math.floor((Date.now() - since) / 60e3));
  return <>{m >= 60 ? `${Math.floor(m / 60)} uur ${m % 60} min` : m === 1 ? '1 minuut' : `${m} minuten`}</>;
}

export default function Home({ goalRows, allRows, skills, views, wnow, flips, updates, notice }) {
  const { game, cfg, rsn, player, sessions, settings, goals, wealth, xphist, advlog, sinceAt, toast, questMap, journal, levels, gear, update } = useApp();
  const { active, start } = useSession();
  const [skip, setSkip] = useState(() => { const m = loadHome(homeKey(acctKey(game, rsn))).skip; return m?.d === dayKey() ? m.ids : []; });
  const B = useBrain(!!rsn, { skip }), { plan, questData, bosses, prep, board, brain } = B, ladder = bosses.plan;
  const { skill: focus } = useFocus();
  const { judged } = useAch(!!player.data?.achIds?.length);
  const far = useMemo(() => {
    if (!judged || !ladder) return {};
    const st = Object.values(questMap || {}), g = mainGoal(capeGoals(judged, { allQuests: st.length > 250 && st.every((s) => s === 'done') }));
    const kills = Object.fromEntries(ladder.list.map((x) => [x.b.key, x.kills || 0])), names = Object.fromEntries(ladder.list.map((x) => [x.b.key, bossName(x.b)]));
    return { cape: g?.kind === 'cape' ? { id: g.id, done: g.done, total: g.total, left: g.left.length, next: g.left.find((a) => a.status === 'ready')?.n || null } : null, near: nearKills(judged, kills).filter((x) => !x.hard && !x.solo).map((x) => ({ ...x, name: names[x.key] || x.key })) };
  }, [judged, ladder, questMap]);
  const rs3 = game === 'rs3', owner = acctKey(game, rsn), key = `tick.home.${owner}`;
  const now = useMemo(() => Date.now(), [player.data, sessions]); // eslint-disable-line react-hooks/exhaustive-deps
  const hist = useMemo(() => (sessions?.history || []).filter((h) => h.game === game), [sessions, game]);
  const day = useMemo(() => lastDay(hist, now), [hist, now]);
  const news = useAsync(() => gameData('updates', game), [game]);
  const list = useMemo(() => news.data?.updates || (updates.data || []).map((u) => ({ n: u.title.replace(/^Update:/, ''), t: Date.parse(u.date), text: '' })), [news.data, updates.data]);
  // Zelfde oordeel als de bossladder: levels, gear, prayer en quests
  const judge = useMemo(() => (prep.full ? (x) => prep.full(x).a : null), [prep.full]);
  const mem = useMemo(() => load(key), [key]);
  // Ook op de server: dan kiest een gekoppelde AI dezelfde volgorde als deze pagina
  const share = (home) => { if (rsn) update('rs3log', (l) => ({ ...(l || {}), [owner]: { ...(l?.[owner] || {}), home } })); };
  useEffect(() => { setSkip(mem.skip?.d === dayKey() ? mem.skip.ids : []); }, [mem]);

  const all = useMemo(() => {
    if (!rsn || !skills.length) return [];
    const up = updateFor({ updates: list, since: sinceAt, goals: goals.filter((g) => g.game === game && !g.doneAt), items: wealth?.[owner]?.holdings || [], now });
    return ideas({ game, now, views, day, goalRows: allRows, bosses: ladder?.list, judge, quest: null, wealth: wnow, flip: flips[0], update: up ? { ...up, path: rs3 ? href('patch') : wikiHref(up.n.startsWith('Update:') ? up.n : `Update:${up.n}`) } : null, history: mem.top, cape: far.cape, near: far.near, skip, brain });
  }, [rsn, skills, list, sinceAt, goals, game, wealth, owner, now, views, day, allRows, ladder, judge, rs3, wnow, flips, mem, skip, far, brain]);
  const four = useMemo(() => tiles(all), [all]);
  // Je quest en je boss staan al in het plan voor vandaag, dus hieronder iets anders
  const more = useMemo(() => (B.ready && (board || !rs3) ? tiles(all.filter((x) => !['quest', 'boss', 'skill', 'money'].some((k) => brain?.of(k)?.id === x.id))) : four), [all, four, rs3, board, brain, B.ready]);

  // Wat er bovenaan staat: je gekozen tegel, een lopende of net afgelopen sessie, of het belangrijkste idee
  const [pick, setPick] = useState(null);
  useEffect(() => { setPick(null); }, [owner]);
  // RS3: het scherm volgt wat je doet, en na afloop staat je verslag klaar
  const events = useMemo(() => readLog(mergeLog(advlog?.[owner], player.data?.activities) || advlog?.[owner] || []), [ advlog, owner, player.data]);
  const [clock, setClock] = useState(0), [seen, setSeen] = useState(null), [mode, setMode] = useState(null);
  useEffect(() => { const t = setInterval(() => setClock((x) => x + 1), 60_000); return () => clearInterval(t); }, []);
  const act = useMemo(() => (active ? activityOf({ events, active, focus }) : null), [active, events, focus, clock]); // eslint-disable-line react-hooks/exhaustive-deps
  const moment = useMemo(() => (active ? freshMoment({ events, active }) : null), [active, events, clock]); // eslint-disable-line react-hooks/exhaustive-deps
  const report = useMemo(() => {
    if (active || pick) return null;
    const r = freshReport(hist);
    return r && (seen || mem.report) !== r.last.id && reportOf(r.list, events) ? r : null;
  }, [active, pick, hist, events, seen, mem, clock]); // eslint-disable-line react-hooks/exhaustive-deps
  const questIm = (q) => questData.data?.quests?.find((x) => x.n === q)?.im || null;
  const live = !!active && !pick;
  const lead = all.find((x) => x.id === pick) || four[0] || null;
  const settled = !!(news.data || news.error) && (B.ready || !!player.error);
  // Onthouden wat vandaag bovenaan stond, zodat er na een paar dagen iets anders komt
  useEffect(() => { if (lead && !pick && settled) { const m = load(key); const next = { ...m, top: rememberTop(m.top, lead.id) }; save(key, next); share(next); } }, [lead?.id, settled]); // eslint-disable-line react-hooks/exhaustive-deps

  const gain = useMemo(() => (active && player.data ? diff(game, active.snap || {}, snapshot(game, player.data, questMap, journal), questMap, journal, settings) : null), [active, player.data, game, questMap, journal, settings]);
  const top = gain?.skills?.[0] || null;
  const v = views[live ? top?.skill || focus : null];

  // Beeld, kleur en figuur horen bij wat er bovenaan staat; een vaste plek uit Instellingen gaat voor
  const fixed = fixedPlace(settings);
  const scene = useMemo(() => {
    if (fixed) return skillScene(fixed);
    if (live) return activityScene(act, act?.kind === 'quest' && questIm(act.name) ? wikiFile(game, questIm(act.name)) : null);
    if (report) return reportOf(mode === 'one' ? [report.last] : report.list, events)?.beats[0]?.scene || null;
    const s = lead?.scene;
    if (!s) return null;
    return s.boss ? bossScene(s.boss) : s.skill ? skillScene(s.skill) : s.quest ? questScene(s.quest, s.im ? wikiFile(game, s.im) : null) : placeScene(game, s.place);
  }, [fixed, live, lead, act?.kind, act?.key, act?.name, report, mode, events, questData.data]); // eslint-disable-line react-hooks/exhaustive-deps
  useScene(scene);
  const figure = scene?.fig;

  const later = () => {
    const ids = [...skip, lead.id];
    setSkip(ids); setPick(null);
    const next = { ...load(key), skip: { d: dayKey(), ids } }; save(key, next); share(next);
    toast(`${lead.name} zie je vandaag niet meer op je Overview`, 'info');
  };
  const changes = useMemo(() => {
    if (!rsn || !sinceAt) return [];
    const h = wealth?.[owner];
    const tl = skills.length && skills.every((s) => s.name === 'Overall' || cfg.skills.includes(s.name)) ? timeline(xphist, game, rsn, skills, now) : null;
    return sinceVisit({ since: sinceAt, now, wealthHist: h?.hist, counts: h?.counts, wnow, tl, goals: goals.filter((g) => g.game === game), updates: list, drops: rs3 ? (advlog?.[owner] || []).filter((e) => kindOf(e) === 'drop').map((e) => Date.parse(e.date)) : [], names: Object.fromEntries((h?.holdings || []).map((x) => [x.id, x.name])) });
  }, [rsn, sinceAt, wealth, owner, skills, xphist, game, now, wnow, goals, list, rs3, advlog, cfg]);

  // Goals ordenen zichzelf op waar je mee bezig bent; ging je hard in een skill zonder goal, dan stelt tick. er een voor
  const sorted = useSortedGoals({ rows: allRows, hist, gain, plan, levels, now });
  const [noGoal, setNoGoal] = useState([]);
  useEffect(() => { setNoGoal(mem.noGoal || []); }, [mem]);
  const proposal = useMemo(() => {
    if (!rsn) return null;
    const last = eveningOf(hist), grew = gain?.skills?.some((s) => s.to - s.from >= 2) ? gain.skills : last.length && now - last.at(-1).end < 864e5 ? reportOf(last, [])?.skills || [] : [];
    const p = proposeGoal({ skills: grew, goals: goals.filter((g) => g.game === game), levels, skip: noGoal });
    return p && p.level <= skillMax(game, p.skill) ? { ...p, left: Math.max(0, p.target - (views[p.skill]?.xp || 0)) } : null;
  }, [rsn, hist, gain, goals, levels, noGoal, views, now]);
  const addGoal = () => { const p = proposal; update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'skill', game, skill: p.skill, level: p.level, startXp: views[p.skill]?.xp ?? 0, createdAt: Date.now() }]); toast(`${p.skill} ${p.level} staat bij je Goals`, 'ok'); };
  const skipGoal = () => { const l = [...noGoal, `${proposal.skill}:${proposal.level}`].slice(-20); setNoGoal(l); save(key, { ...load(key), noGoal: l }); };
  const closeReport = () => { setSeen(report.last.id); save(key, { ...load(key), report: report.last.id }); window.scrollTo({ top: 0 }); };
  const goalNow = sorted.active.find((r) => r.g.type === 'skill' && r.heat > 0);
  const next = !report ? null : proposal ? { title: `Verder met ${proposal.skill}?`, text: `Je ging van ${proposal.from} naar ${proposal.to}. Tot ${proposal.level} heb je nog ${short(proposal.left)} XP nodig.`, cta: `Zet ${proposal.skill} ${proposal.level} als goal`, run: addGoal }
    : goalNow ? { title: `${goalNow.sub || 'Bijna'} tot ${goalNow.label.replace(' → ', ' ')}`, text: `Je goal staat op ${Math.floor(goalNow.prog * 100)}%.`, cta: 'Bekijk de route', to: goalNow.to }
      : lead ? { title: lead.title, text: lead.why, cta: lead.btn, to: linkOf(lead) } : null;

  const bar = live || report ? null : lead?.prog != null ? lead : null;
  const imgOf = (x) => { const s = x.scene; return s.quest ? (s.im ? wikiFile(game, s.im) : artUrl(game, 'avontuur')) : s.boss ? bossScene(s.boss).img : s.skill ? skillScene(s.skill)?.img : artUrl(game, s.place); };
  const view = live ? 'live' : report ? 'verslag' : lead?.id || 'leeg';
  return (
    <div className="page v3-home">
      {live && act ? <><LiveHero act={act} gain={gain} views={views} bosses={bosses} focus={focus} playing={<Playing since={active.startedAt} />} /><Moment m={moment} live quests={questData.data?.quests} missing={plan?.missing} bosses={ladder?.list} /></>
        : report ? <Report r={report} questIm={questIm} events={events} value={(k) => bosses.value({ key: k, ...(ladder?.list.find((x) => x.b.key === k)?.b || {}) }).ev} mode={mode} setMode={setMode} close={closeReport} next={next} />
        : <section className="v3-hero">
        {figure && <img key={figure} className="v3-held" src={figure} alt="" onError={hideImg} />}
        <div className="v3-lead" key={view} data-view={live ? 'live' : 'idee'}>
          <p className="v3-kick">{greeting()}{!rsn ? ', welkom bij tick.' : live ? <>. Je speelt nu <Playing since={active.startedAt} /></> : lead ? `. ${lead.kick}` : ''}</p>
          <h1>{!rsn ? 'Koppel je account en we kunnen op pad' : live ? (gain?.xp > 0 ? <>+<CountUp value={gain.xp} /> XP</> : 'Veel plezier!') : lead ? <a href={linkOf(lead)}>{lead.title}</a> : player.loading ? <Skel h={150} w="80%" /> : 'Waar ga je vandaag heen?'}</h1>
          {live ? <p className="v3-why">{top ? `${top.skill}${top.to > top.from ? ` ging van ${top.from} naar ${top.to}` : ` +${nl(top.xp)} XP`}.${v?.toNext ? ` Nog ${nl(v.toNext)} XP tot ${v.shown + 1}.` : ''} ` : ''}De hiscores werken je XP meestal pas bij als je uitlogt. Dan zie je het hier vanzelf.</p>
            : lead && <p className="v3-why">{lead.why}</p>}
          <div className="row wrap" style={{ gap: 10 }}>
            {!rsn ? <a className="btn primary" href="#/settings">Vul je RSN in</a>
              : live ? <><a className="btn primary" href={href('sessions')}>Bekijk je sessie</a><a className="btn" href={href('play')}>Wat zal ik doen?</a></>
                : lead ? <>{lead.session && !active ? <button type="button" className="btn primary" onClick={() => start()}>{lead.btn}</button> : <a className="btn primary" href={linkOf(lead)}>{lead.btn}</a>}<button type="button" className="btn" onClick={later}>Niet vandaag</button>{!lead.session && !active && <button type="button" className="btn" onClick={() => start()}>Start sessie</button>}</>
                    : <a className="btn" href={href('play')}>Wat zal ik doen?</a>}
          </div>
        </div>
      </section>}
      {bar && <div className="v3-line" key={`${view}:bar`}><div role="progressbar" aria-label={`Van ${bar.a} naar ${bar.b}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(bar.prog * 100)}><i style={{ width: `${Math.max(0.5, bar.prog * 100)}%` }} /></div><span>{bar.a}</span><span>{bar.b}</span></div>}
      {notice}
      {rs3 && rsn && !live && !report && <AskBar />}
      {rsn && !live && !report && <DayPlan B={B} />}
      {more.length > 1 && <section className="col" style={{ gap: 14, position: 'relative', zIndex: 1 }}>
        <div className="row between wrap" style={{ gap: 10 }}><h2 className="h">Ook interessant nu</h2><a className="btn sm" href={href('play')}>Wat zal ik doen?</a></div>
        <div className="v3-ideas">{more.map((x) => <button key={x.id} type="button" className={lead === x && !live && !report ? 'on' : ''} aria-pressed={lead === x && !live && !report} onClick={() => setPick(x.id)}><img {...pic(imgOf(x))} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallback} /><span><b>{x.name}</b><small>{x.sub}</small></span></button>)}</div>
      </section>}
      {changes.length > 0 && <section className="col" style={{ gap: 12 }}>
        <h2 className="h">Sinds je vorige bezoek, {sinceLabel(sinceAt, now)}</h2>
        <div className="v3-since">{changes.map((x) => <a key={x.id} href={href(x.to)}><b className={x.v < 0 ? 'min' : ''}><CountUp value={x.v} format={sinceFmt[x.fmt]} /></b><small>{x.text}</small></a>)}</div>
      </section>}
      {skills.length > 0 && <nav className="v3-levels" aria-label="Je levels">{cfg.skills.map((n) => views[n]).filter(Boolean).map((s) => <a key={s.name} href={href('skills', s.name)} title={`${s.name}${s.toNext != null ? `: nog ${nl(s.toNext)} XP` : ''}`}><SkillIcon skill={s.name} size={24} /><span className="sr-only">{s.name}</span><b className={s.realMaxed ? 'acc' : s.shown <= 1 ? 'dim' : ''}>{s.shown ?? '–'}</b></a>)}</nav>}
      <section className="v3-two">
        <Goals sorted={sorted} proposal={proposal} addGoal={addGoal} skipGoal={skipGoal} wnow={wnow} />
        <div><Still list={sorted.active.length ? sorted.still : sorted.still.slice(3)} /><h2 className="h">Game updates</h2>
          {(updates.data || []).map((u) => <a key={u.title} className="v3-upd" href={wikiHref(u.title)}><span>{u.title.replace(/^Update:/, '')}</span><span className="muted">{new Date(u.date).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}</span></a>)}</div>
      </section>
    </div>
  );
}
