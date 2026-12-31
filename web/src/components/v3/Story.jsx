// Wrapped (RS3, nieuw ontwerp): je jaar als verhaal in hoofdstukken, met een poster aan het eind.
import { curGame } from '../../lib/games.js';
import { artUrl } from '../../lib/places.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useScene } from '../../lib/scene.js';
import { skillScene, worldSettings } from '../../lib/world.js';
import { mergeLog } from '../../lib/advlog.js';
import { readLog } from '../../lib/logbook.js';
import { story } from '../../lib/story.js';
import { wrappedYears } from '../../lib/wrapped.js';
import { drawPoster, FORMATS, xpText } from '../../lib/poster.js';
import { reducedMotion } from '../../lib/motion.js';
import { PageHead, Empty, CountUp } from '../ui.jsx';
import { nl, short } from '../../lib/format.js';
import { hideImg } from './TopNav.jsx';

const DUR = 9000;
const NAMES = { begin: 'Begin', xp: 'XP', skill: 'Je skill', day: 'Je topdag', clock: 'Wanneer je speelt', quests: 'Quests', bosses: 'Bosses', type: 'Jouw type speler', poster: 'Poster' };
const day = (t, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(t).toLocaleDateString('nl-NL', o);
const time = (t) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
const hh = (h) => `${String(h).padStart(2, '0')}:00`;
const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}` : l[0]);
const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());

function Climb({ pts, skill }) {
  const W = 1000, H = 300, a = pts[0], b = pts[pts.length - 1], X = (t) => 12 + ((t - a[0]) / Math.max(1, b[0] - a[0])) * (W - 70), Y = (l) => H - 40 - ((l - a[1]) / Math.max(1, b[1] - a[1])) * (H - 100);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
  // Begin, eind en hooguit twee punten ertussen die ver genoeg uit elkaar liggen
  const marks = [a];
  for (const p of pts.slice(1, -1)) if (marks.length < 3 && X(p[0]) - X(marks[marks.length - 1][0]) > 230 && X(b[0]) - X(p[0]) > 170) marks.push(p);
  marks.push(b);
  return (
    <svg className="wst-climb" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${skill} van level ${a[1]} naar ${b[1]}`}>
      <path d={`${d}V${H - 30}H12Z`} fill="var(--acc)" opacity=".15" /><path className="draw" d={d} pathLength="1" />
      {marks.map((p, i) => <g key={p[0]}><circle cx={X(p[0])} cy={Y(p[1])} r="8" fill="#fff" /><text x={X(p[0])} y={Y(p[1]) - 18} fontSize="32" fontWeight="800" textAnchor={i ? 'middle' : 'start'}>{p[1]}</text><text x={X(p[0])} y={H - 6} fontSize="20" textAnchor={i ? 'middle' : 'start'}>{day(p[0], { day: 'numeric', month: 'short' })}</text></g>)}
    </svg>
  );
}

function Clock({ c }) {
  const max = Math.max(...c.hours), at = (h, r) => { const a = (h / 24) * 2 * Math.PI - Math.PI / 2; return `${(300 + Math.cos(a) * r).toFixed(1)} ${(300 + Math.sin(a) * r).toFixed(1)}`; };
  const hot = (i) => (i - c.from + 24) % 24 < 4;
  return (
    <svg className="wst-clock" viewBox="0 0 600 600" role="img" aria-label={`Je speelt het meest tussen ${hh(c.from)} en ${hh(c.to)}`}>
      {c.hours.map((v, i) => { const r = 102 + (v / max) * 168; return <path key={i} style={{ '--i': i }} d={`M${at(i + 0.07, 100)}A100 100 0 0 1 ${at(i + 0.93, 100)}L${at(i + 0.93, r)}A${r} ${r} 0 0 0 ${at(i + 0.07, r)}Z`} fill={hot(i) && v ? 'var(--acc)' : '#fff'} opacity={!v ? 0.1 : hot(i) ? 1 : 0.5} />; })}
      {[['00:00', 300, 16], ['06:00', 566, 307], ['12:00', 300, 596], ['18:00', 34, 307]].map(([t, x, y]) => <text key={t} x={x} y={y} fontSize="21" fontWeight="700" textAnchor="middle">{t}</text>)}
      <text className="head" x="300" y="297" fontSize="56" fontWeight="700" textAnchor="middle">{Math.round(c.total)} uur</text><text x="300" y="326" fontSize="20" textAnchor="middle">RuneScape open</text>
    </svg>
  );
}

function Slices({ slices }) {
  return <div className="wst-slices">{slices.map((s, i) => { const sc = s.skill ? skillScene(s.skill) : null; return (
    <a key={s.skill || 'rest'} href={s.skill ? `#/skills/${encodeURIComponent(s.skill)}` : '#/skills'} className={s.part < 0.1 ? 'sm' : ''} style={{ '--f': Math.max(2.4, s.part * 100), '--i': i, background: sc?.ground }}>
      <img src={sc?.img || artUrl(curGame(), 'skills')} alt="" onError={hideImg} /><span>{s.skill || 'Al het andere'}<small>{short(s.xp)} XP</small></span></a>); })}</div>;
}

function Poster({ c, rsn, setScene, again, years, year, setYear }) {
  const { toast } = useApp();
  const [fmt, setFmt] = useState('staand'), [pl, setPl] = useState(c.places[0]?.skill), [name, setName] = useState(false), [busy, setBusy] = useState(false);
  const scene = c.places.find((p) => p.skill === pl)?.scene || c.scene, [, W, H] = FORMATS[fmt];
  useEffect(() => { setScene(scene); return () => setScene(null); }, [scene.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setBusy(true);
    try {
      const blob = await drawPoster({ ...c, name: name ? rsn : null }, scene, fmt), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `tick-wrapped-${c.year}-${fmt}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      toast('Poster opgeslagen', 'ok');
    } catch { toast('De poster kon niet worden gemaakt', 'warn'); } finally { setBusy(false); }
  };
  return (
    <div className="wst-post">
      <div className={`wst-poster ${fmt}`} style={{ aspectRatio: `${W}/${H}`, '--ground': scene.ground, '--acc': scene.accent }}>
        <img className="bg" src={scene.img} alt="" onError={hideImg} />{scene.fig && <img className="pf" key={scene.fig} src={scene.fig} alt="" onError={hideImg} />}
        <h3>{name && rsn ? `${rsn} in ${c.year}` : `Mijn ${c.year} in Gielinor`}</h3>
        <p className="x">{xpText(c.xp)}</p><p className="t">{c.type}</p>
        <dl>{c.facts.map(([v, l]) => <div key={l}><dd>{nl(v)}</dd><dt>{l}</dt></div>)}</dl>
      </div>
      <div className="wst-up">
        <h1 className="mid">Maak er jouw poster van</h1>
        <div className="wst-pick" role="group" aria-label="Formaat">{Object.entries(FORMATS).map(([k, [l]]) => <button key={k} type="button" aria-pressed={k === fmt} onClick={() => setFmt(k)}>{l}</button>)}</div>
        {c.places.length > 1 && <div className="wst-pick" role="group" aria-label="Plek">{c.places.map((p) => <button key={p.skill} type="button" aria-pressed={p.skill === pl} onClick={() => setPl(p.skill)}>{p.skill}</button>)}</div>}
        <div className="wst-pick"><button type="button" aria-pressed={name} onClick={() => setName(!name)}>Mijn naam erop</button></div>
        <div className="row wrap" style={{ gap: 10, marginTop: 20 }}><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Bezig…' : 'Bewaar als afbeelding'}</button><button type="button" className="btn" onClick={again}>Opnieuw bekijken</button></div>
        <p className="wst-small">Bijgehouden sinds {day(c.since, { day: 'numeric', month: 'long' })}, {curGame() === 'rs3' ? "uit je sessies en je Adventurer's Log" : 'uit je sessies'}.</p>
        {years.length > 1 && <div className="wst-pick" role="group" aria-label="Jaar">{years.map((y) => <button key={y} type="button" aria-pressed={y === year} onClick={() => setYear(y)}>{y}</button>)}</div>}
      </div>
    </div>
  );
}

function Chapter({ c }) {
  switch (c.id) {
    case 'begin': return <div className="wst-up"><p className="wst-year" style={{ backgroundImage: `url("${c.scene.img}")` }}>{c.year}</p><h1 className="mid">Jouw jaar in Gielinor</h1><p className="sub">{c.from ? `Op ${day(c.from.at, { day: 'numeric', month: 'long' })} haalde je total level ${nl(c.from.n)}. Nu sta je op ${nl(c.from.to)}.` : c.levels ? `Je ging ${nl(c.levels)} ${c.levels === 1 ? 'level' : 'levels'} omhoog in ${nl(c.sessions)} ${c.sessions === 1 ? 'sessie' : 'sessies'}.` : `${nl(c.sessions)} ${c.sessions === 1 ? 'sessie' : 'sessies'} bij elkaar.`}</p></div>;
    case 'xp': return <div><h1 className="big">+<CountUp value={c.xp} ms={1600} /> XP</h1><Slices slices={c.slices} /></div>;
    case 'skill': return !c.climb ? <div className="wst-up"><h1 className="big">{Math.round(c.part * 100)}%</h1><p className="mid">van je XP was {c.skill}</p><p className="sub">{nl(c.xp)} XP in één skill.</p></div> : <div className="wst-up"><h1 className="mid">{c.skill} werd jouw skill</h1><p className="sub">{xpText(c.xp).replace(/ XP$/, '')} XP, {Math.round(c.part * 100)}% van alles.</p><Climb pts={c.climb} skill={c.skill} /></div>;
    case 'day': return <div className="wst-up">{c.part >= 0.15 ? <><h1 className="big">1 dag</h1><p className="mid">was goed voor {Math.round(c.part * 100)}% van al je XP</p></> : <><h1 className="big">+{short(c.xp)}</h1><p className="mid">XP op je beste dag</p></>}<p className="sub">{cap(day(c.at))}. {c.ups.length ? `${and(c.ups.map((u) => `${u.skill} van ${u.from} naar ${u.to}`))}.` : `Goed voor ${nl(c.xp)} XP.`}</p></div>;
    case 'clock': return <div className="wst-two"><div className="wst-up"><h1 className="mid">{c.title}</h1><p className="sub">Tussen {hh(c.from)} en {hh(c.to)} speel je het vaakst.{c.late ? ` Je laatste level-up van de nacht viel om ${time(c.late.t)}: ${c.late.text}.` : ''}</p></div><Clock c={c} /></div>;
    case 'quests': return <><div className="wst-up"><h1 className="big"><CountUp value={c.names.length} ms={1200} /></h1><p className="mid">quests uitgespeeld</p><p className="sub">Van {c.names[0]} tot {c.names[c.names.length - 1]}.</p></div>{c.names.length > 5 && <div className="wst-credits" aria-hidden="true"><ul style={{ '--n': c.names.length }}>{[...c.names, ...c.names].map((q, i) => <li key={i}>{q}</li>)}</ul></div>}</>;
    case 'bosses': return <div><h1 className="mid wide">{c.n === 1 ? 'Je won van een boss' : `Je won ${nl(c.n)} keer van een boss`}</h1><div className="wst-trio">{c.list.map((b, i) => <a key={b.key} href={`#/bosses/${b.key}`} style={{ '--i': i }}><img src={`/api/art/${curGame()}-boss-${b.key}`} alt="" onError={hideImg} /><b>{nl(b.n)}×</b>{b.name}</a>)}</div>{c.more > 0 && <p className="sub">En nog {c.more} andere.</p>}</div>;
    case 'type': return <div className="wst-up"><p className="sub" style={{ marginTop: 0 }}>Jouw type speler</p><h1 className="type">{c.type}</h1><ul className="wst-why">{c.why.map((w) => <li key={w.t}><b>{w.v}</b>{w.t}</li>)}</ul></div>;
    default: return null;
  }
}

export default function Story() {
  const { rsn, sessions, advlog, player, settings } = useApp();
  const key = acctKey(curGame(), rsn);
  const hist = useMemo(() => (sessions?.history || []).filter((h) => h.game === curGame() && (!h.rsn || !rsn || h.rsn.toLowerCase() === rsn.toLowerCase())), [sessions, rsn]);
  const stored = advlog?.[key];
  const events = useMemo(() => readLog(mergeLog(stored, player.data?.activities) || stored), [stored, player.data]);
  const years = useMemo(() => wrappedYears(hist), [hist]);
  const [pick, setPick] = useState(null);
  const year = years.includes(pick) ? pick : years[0];
  const list = useMemo(() => (year ? story({ hist, events, year, total: player.data?.total?.level || null }) : null), [hist, events, year, player.data]);
  const [i, setI] = useState(0), [run, setRun] = useState(false), [ps, setPs] = useState(null);
  const n = list?.length || 0, at = Math.min(i, Math.max(0, n - 1)), c = list?.[at];
  const calm = !worldSettings(settings).motion || reducedMotion();
  useScene(ps || c?.scene || null);
  const go = useCallback((x) => setI(Math.max(0, Math.min(n - 1, x))), [n]);
  const last = at === n - 1;
  useEffect(() => { if (!run || last) return undefined; const t = setTimeout(() => go(at + 1), DUR); return () => clearTimeout(t); }, [run, at, last, go]);
  const st = useRef({}); st.current = { at, go };
  useEffect(() => {
    const f = (e) => { if (!/^Arrow(Left|Right)$/.test(e.key) || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || document.querySelector('[role="dialog"]')) return; st.current.go(st.current.at + (e.key === 'ArrowRight' ? 1 : -1)); };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, []);
  if (!c) return <div className="page"><PageHead title="Wrapped" sub={curGame() === 'rs3' ? "Je jaar in RuneScape, gemaakt van je sessies en je Adventurer's Log" : 'Je jaar in Old School, gemaakt van je sessies'} /><Empty icon="spark" title="Nog niets om te laten zien">Speel een sessie met tick. open, dan begint hier je verhaal.</Empty><div className="row" style={{ justifyContent: 'center' }}><a className="btn primary" href="#/sessions">Naar Sessions</a></div></div>;
  return (
    <div className="page wst">
      <div className="wst-segs">{list.map((x, j) => <button key={x.id} type="button" aria-label={NAMES[x.id]} aria-current={j === at ? 'step' : undefined} onClick={() => go(j)}><i className={j < at || (j === at && !run) ? 'full' : j === at ? 'now' : ''} key={`${j === at}${run}`} style={{ '--d': `${DUR}ms` }} /></button>)}</div>
      <section className={`wst-stage ${calm ? 'calm' : ''}`} key={c.id} data-chapter={c.id}>
        {['skill', 'day', 'type'].includes(c.id) && c.scene.fig && <img className="wst-fig" src={c.scene.fig} alt="" onError={hideImg} />}
        {last ? <Poster key={year} c={c} rsn={rsn} setScene={setPs} again={() => go(0)} years={years} year={year} setYear={(y) => { setPick(y); go(0); }} /> : <Chapter c={c} />}
      </section>
      <div className="wst-bar"><div className="row" style={{ gap: 10 }}>
        {at > 0 && <button type="button" className="btn" onClick={() => go(at - 1)}>Vorige</button>}
        {!last && <button type="button" className="btn primary" onClick={() => { if (!at && !calm) setRun(true); go(at + 1); }}>{at ? 'Volgende' : 'Begin'}</button>}
        {at > 0 && !last && <button type="button" className="btn" onClick={() => setRun(!run)}>{run ? 'Pauze' : 'Speel af'}</button>}</div>
        {!last && <button type="button" className="btn wst-end" onClick={() => go(n - 1)}>Naar je poster</button>}</div>
    </div>
  );
}
