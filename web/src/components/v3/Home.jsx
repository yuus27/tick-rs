import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useQuestPlan } from '../../lib/useQuestPlan.js';
import { useSession } from '../../lib/useSession.js';
import { lastDay } from '../../lib/focus.js';
import { useBosses } from '../../lib/useBosses.js';
import { useFocus } from '../../lib/useFocus.js';
import { useAsync } from '../../lib/api.js';
import { rs3Data } from '../../lib/rs3cost.js';
import { artUrl, fixedPlace } from '../../lib/places.js';
import { skillScene, bossScene, questScene, placeScene } from '../../lib/world.js';
import { quickJudge } from '../../lib/bossprep.js';
import { useScene } from '../../lib/scene.js';
import { timeline } from '../../lib/progress.js';
import { diff, snapshot } from '../../lib/session.js';
import { kindOf } from '../../lib/advlog.js';
import { ideas, tiles, updateFor, sinceVisit, sinceFmt, sinceLabel, justDone, dayKey, rememberTop } from '../../lib/home.js';
import { wikiFile } from '../../lib/theme.js';
import { SkillIcon, Bar, Skel, CountUp } from '../ui.jsx';
import { href, wikiHref } from '../../lib/router.js';
import { nl, short, greeting } from '../../lib/format.js';
import { hideImg } from './TopNav.jsx';

// Geen plaatje op de wiki: dan de plek van Adventure
const fallback = (e) => { const im = e.currentTarget; if (im.dataset.f) im.style.visibility = 'hidden'; else { im.dataset.f = '1'; im.src = artUrl('rs3', 'avontuur'); } };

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
  const { game, cfg, rsn, player, sessions, settings, goals, wealth, xphist, advlog, sinceAt, toast, questMap, journal, levels, gear } = useApp();
  const { active, start } = useSession();
  const { plan } = useQuestPlan('zwak', !!rsn);
  const { plan: ladder } = useBosses(!!rsn);
  const { skill: focus } = useFocus();
  const rs3 = game === 'rs3', owner = acctKey(game, rsn), key = `tick.home.${owner}`;
  const now = useMemo(() => Date.now(), [player.data, sessions]); // eslint-disable-line react-hooks/exhaustive-deps
  const hist = useMemo(() => (sessions?.history || []).filter((h) => h.game === game), [sessions, game]);
  const day = useMemo(() => lastDay(hist, now), [hist, now]);
  const news = useAsync(() => (rs3 ? rs3Data('updates') : Promise.resolve(null)), [rs3]);
  const list = useMemo(() => (rs3 ? news.data?.updates || [] : (updates.data || []).map((u) => ({ n: u.title.replace(/^Update:/, ''), t: Date.parse(u.date), text: '' }))), [rs3, news.data, updates.data]);
  // Zelfde oordeel als Boss prep, op levels, prayer en quests (je gear staat op de pagina van de boss)
  const prep = useAsync(() => rs3Data('prep'), [rs3], { enabled: rs3 && !!rsn });
  const judge = useMemo(() => (prep.data ? (x) => quickJudge(x, prep.data.bosses?.[x.b.key] || null, levels, gear?.rs3?.bossStyle) : null), [prep.data, levels, gear]);
  const mem = useMemo(() => load(key), [key]);
  const [skip, setSkip] = useState([]);
  useEffect(() => { setSkip(mem.skip?.d === dayKey() ? mem.skip.ids : []); }, [mem]);

  const all = useMemo(() => {
    if (!rsn || !skills.length) return [];
    const up = updateFor({ updates: list, since: sinceAt, goals: goals.filter((g) => g.game === game && !g.doneAt), items: wealth?.[owner]?.holdings || [], now });
    return ideas({ game, now, views, day, goalRows: allRows, bosses: ladder?.list, judge, quest: rs3 ? plan?.route[0] : null, wealth: wnow, flip: flips[0], update: up ? { ...up, path: rs3 ? href('patch') : wikiHref(up.n.startsWith('Update:') ? up.n : `Update:${up.n}`) } : null, history: mem.top, skip });
  }, [rsn, skills, list, sinceAt, goals, game, wealth, owner, now, views, day, allRows, ladder, judge, rs3, plan, wnow, flips, mem, skip]);
  const four = useMemo(() => tiles(all), [all]);

  // Wat er bovenaan staat: je gekozen tegel, een lopende of net afgelopen sessie, of het belangrijkste idee
  const [pick, setPick] = useState(null);
  useEffect(() => { setPick(null); }, [owner]);
  const done = !active && !pick ? justDone(hist, now) : null;
  const live = !!active && !pick;
  const lead = four.find((x) => x.id === pick) || four[0] || null;
  const settled = !rs3 || (!!(news.data || news.error) && !!(prep.data || prep.error));
  // Onthouden wat vandaag bovenaan stond, zodat er na een paar dagen iets anders komt
  useEffect(() => { if (lead && !pick && settled) { const m = load(key); save(key, { ...m, top: rememberTop(m.top, lead.id) }); } }, [lead?.id, settled]); // eslint-disable-line react-hooks/exhaustive-deps

  const gain = useMemo(() => (active && player.data ? diff(game, active.snap || {}, snapshot(game, player.data, questMap, journal), questMap, journal, settings) : null), [active, player.data, game, questMap, journal, settings]);
  const top = gain?.skills?.[0] || null;
  const v = views[live ? top?.skill || focus : null];

  // Beeld, kleur en figuur horen bij wat er bovenaan staat; een vaste plek uit Instellingen gaat voor
  const fixed = fixedPlace(settings);
  const scene = useMemo(() => {
    if (!rs3) return null;
    if (fixed) return skillScene(fixed);
    if (live) return skillScene(top?.skill || focus);
    if (done) return skillScene(done.skill || focus);
    const s = lead?.scene;
    if (!s) return null;
    return s.boss ? bossScene(s.boss) : s.skill ? skillScene(s.skill) : s.quest ? questScene(s.quest, s.im ? wikiFile('rs3', s.im) : null) : placeScene('rs3', s.place);
  }, [rs3, fixed, live, done, lead, top?.skill, focus]); // eslint-disable-line react-hooks/exhaustive-deps
  useScene(scene);
  const figure = rs3 ? scene?.fig : !lead?.scene?.skill || COMBAT.has(lead.scene.skill) ? artUrl(game, 'held') : null;

  const later = () => {
    const ids = [...skip, lead.id];
    setSkip(ids); setPick(null);
    save(key, { ...load(key), skip: { d: dayKey(), ids } });
    toast(`${lead.name} zie je vandaag niet meer op je Overview`, 'info');
  };
  const changes = useMemo(() => {
    if (!rsn || !sinceAt) return [];
    const h = wealth?.[owner];
    const tl = skills.length && skills.every((s) => s.name === 'Overall' || cfg.skills.includes(s.name)) ? timeline(xphist, game, rsn, skills, now) : null;
    return sinceVisit({ since: sinceAt, now, wealthHist: h?.hist, wnow, tl, goals: goals.filter((g) => g.game === game), updates: list, drops: rs3 ? (advlog?.[owner] || []).filter((e) => kindOf(e) === 'drop').map((e) => Date.parse(e.date)) : [], names: Object.fromEntries((h?.holdings || []).map((x) => [x.id, x.name])) });
  }, [rsn, sinceAt, wealth, owner, skills, xphist, game, now, wnow, goals, list, rs3, advlog, cfg]);

  const bar = live ? (v ? { prog: v.prog, a: `${v.name} ${v.shown}`, b: v.maxed ? 'Max' : String(v.shown + 1) } : null) : done ? null : lead?.prog != null ? lead : null;
  const imgOf = (x) => { const s = x.scene; return !rs3 ? (s.skill ? cfg.skillIcon(s.skill) : artUrl(game, s.place || 'vandaag')) : s.quest ? (s.im ? wikiFile('rs3', s.im) : artUrl('rs3', 'avontuur')) : s.boss ? bossScene(s.boss).img : s.skill ? skillScene(s.skill)?.img : artUrl('rs3', s.place); };
  const view = live ? 'live' : done ? 'done' : lead?.id || 'leeg';
  return (
    <div className="page v3-home">
      <section className="v3-hero">
        {figure && <img key={figure} className="v3-held" src={figure} alt="" onError={hideImg} />}
        <div className="v3-lead" key={view} data-view={live ? 'live' : done ? 'done' : 'idee'}>
          <p className="v3-kick">{greeting()}{!rsn ? ', welkom bij tick.' : live ? <>. Je speelt nu <Playing since={active.startedAt} /></> : done ? `. Net klaar, na ${done.dur}` : lead ? `. ${lead.kick}` : ''}</p>
          <h1>{!rsn ? 'Koppel je account en we kunnen op pad' : live ? (gain?.xp > 0 ? <>+<CountUp value={gain.xp} /> XP</> : 'Veel plezier!') : done ? (done.xp > 0 ? <>+<CountUp value={done.xp} /> XP</> : 'Quest gehaald!') : lead ? <a href={linkOf(lead)}>{lead.title}</a> : player.loading ? <Skel h={150} w="80%" /> : 'Waar ga je vandaag heen?'}</h1>
          {live ? <p className="v3-why">{top ? `${top.skill}${top.to > top.from ? ` ging van ${top.from} naar ${top.to}` : ` +${nl(top.xp)} XP`}.${v?.toNext ? ` Nog ${nl(v.toNext)} XP tot ${v.shown + 1}.` : ''} ` : ''}De hiscores werken je XP meestal pas bij als je uitlogt. Dan zie je het hier vanzelf.</p>
            : done ? <p className="v3-why">{done.why}</p> : lead && <p className="v3-why">{lead.why}</p>}
          <div className="row wrap" style={{ gap: 10 }}>
            {!rsn ? <a className="btn primary" href="#/settings">Vul je RSN in</a>
              : live ? <><a className="btn primary" href={href('sessions')}>Bekijk je sessie</a><a className="btn" href={href('play')}>Wat zal ik doen?</a></>
                : done ? <><a className="btn primary" href={href('sessions')}>Bekijk je sessie</a><button type="button" className="btn" onClick={() => setPick(four[0]?.id || null)}>Wat nu?</button></>
                  : lead ? <>{lead.session && !active ? <button type="button" className="btn primary" onClick={() => start()}>{lead.btn}</button> : <a className="btn primary" href={linkOf(lead)}>{lead.btn}</a>}<button type="button" className="btn" onClick={later}>Niet vandaag</button>{!lead.session && !active && <button type="button" className="btn" onClick={() => start()}>Start sessie</button>}</>
                    : <a className="btn" href={href('play')}>Wat zal ik doen?</a>}
          </div>
        </div>
      </section>
      {bar && <div className="v3-line" key={`${view}:bar`}><div role="progressbar" aria-label={`Van ${bar.a} naar ${bar.b}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(bar.prog * 100)}><i style={{ width: `${Math.max(0.5, bar.prog * 100)}%` }} /></div><span>{bar.a}</span><span>{bar.b}</span></div>}
      {notice}
      {four.length > 1 && <section className="col" style={{ gap: 14, position: 'relative', zIndex: 1 }}>
        <div className="row between wrap" style={{ gap: 10 }}><h2 className="h">Ook interessant nu</h2><a className="btn sm" href={href('play')}>Wat zal ik doen?</a></div>
        <div className="v3-ideas">{four.map((x) => <button key={x.id} type="button" className={lead === x && !live && !done ? 'on' : ''} aria-pressed={lead === x && !live && !done} onClick={() => setPick(x.id)}><img className={!rs3 && x.scene.skill ? 'ico' : ''} src={imgOf(x)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={rs3 ? fallback : hideImg} /><span><b>{x.name}</b><small>{x.sub}</small></span></button>)}</div>
      </section>}
      {changes.length > 0 && <section className="col" style={{ gap: 12 }}>
        <h2 className="h">Sinds je vorige bezoek, {sinceLabel(sinceAt, now)}</h2>
        <div className="v3-since">{changes.map((x) => <a key={x.id} href={href(x.to)}><b className={x.v < 0 ? 'min' : ''}><CountUp value={x.v} format={sinceFmt[x.fmt]} /></b><small>{x.text}</small></a>)}</div>
      </section>}
      {skills.length > 0 && <nav className="v3-levels" aria-label="Je levels">{cfg.skills.map((n) => views[n]).filter(Boolean).map((s) => <a key={s.name} href={href('skills', s.name)} title={`${s.name}${s.toNext != null ? `: nog ${nl(s.toNext)} XP` : ''}`}><SkillIcon skill={s.name} size={24} /><span className="sr-only">{s.name}</span><b className={s.realMaxed ? 'acc' : s.shown <= 1 ? 'dim' : ''}>{s.shown ?? '–'}</b></a>)}</nav>}
      <section className="v3-two">
        <div><h2 className="h">Your goals</h2>
          {goalRows.map((r) => <a key={r.g.id} href={r.to} className="v3-goal"><span>{r.label}</span><span>{Math.round(r.prog * 100)}%</span><Bar value={r.prog} /></a>)}
          {wnow && <a className="v3-goal" href={href('wealth')}><span>Wealth</span><span>{short(wnow.total, 1)} gp</span></a>}
          <a className="btn sm" href={href('goals')} style={{ alignSelf: 'flex-start' }}>{goalRows.length ? 'All goals' : 'Maak je eerste doel'}</a></div>
        <div><h2 className="h">Game updates</h2>
          {(updates.data || []).map((u) => <a key={u.title} className="v3-upd" href={wikiHref(u.title)}><span>{u.title.replace(/^Update:/, '')}</span><span className="muted">{new Date(u.date).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}</span></a>)}</div>
      </section>
    </div>
  );
}
