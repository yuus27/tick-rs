// Je startscherm beweegt met je mee (RS3): wat je nu doet, wat een level opent, het verslag na afloop en goals die zichzelf ordenen.
import { curGame } from '../../lib/games.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useAsync, getJSON } from '../../lib/api.js';
import { usePrep } from '../../lib/usePrep.js';
import { parseUnlock } from '../../lib/rs3slayer.js';
import { RS3_BOSSES, bossName } from '../../lib/bosses.js';
import { stripOf, levelBand, luckOf, reportOf, sortGoals, durText } from '../../lib/live.js';
import { bossScene, skillScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { goalLabel } from '../../lib/xptrack.js';
import { drawPoster } from '../../lib/poster.js';
import { href } from '../../lib/router.js';
import { nl, short } from '../../lib/format.js';
import { fallImg } from './GoalWall.jsx';
import { ItemImg } from './Mannequin.jsx';
import { hideImg } from './TopNav.jsx';

const day = (t) => new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
const hm = (t) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });

// Welke Slayer tasks komen er op welk level bij? Van drie masters samen, zodat laag en hoog erin zit.
const loadTasks = async () => {
  const l = await Promise.all(['Chaeldar', 'Kuradal', 'Laniakea'].map((m) => getJSON(`/api/rs3/slayer/${m}`, 6 * 3600e3).catch(() => null)));
  const by = new Map();
  for (const t of l.flatMap((x) => x?.tasks || [])) { const s = parseUnlock(t.u).skills.Slayer; if (s) by.set(t.n, Math.min(s, by.get(t.n) || 999)); }
  return [...by].map(([n, lvl]) => ({ n, l: lvl }));
};

function Strip({ s }) {
  if (!s) return null;
  return (
    <div className="lv-strip"><div className="cells" role="img" aria-label={`${s.skill} ${s.to}${s.up ? `, ${s.up} ${s.up === 1 ? 'level' : 'levels'} erbij` : ''}`}>
      {s.cells.map((l) => <span key={l} className={l <= s.to ? 'ok' : l === s.to + 1 ? 'nu' : ''} style={l === s.to + 1 ? { '--p': `${Math.round((s.prog || 0) * 100)}%` } : undefined}>{l}</span>)}</div>
      <p><b>{s.skill}</b>{s.up ? ` ${s.from} naar ${s.to}` : ` ${s.to}`}{s.toNext ? `, nog ${nl(s.toNext)} XP tot ${s.to + 1}` : ''}</p></div>
  );
}

// ---------- terwijl je speelt ----------
export function LiveHero({ act, gain, views, playing, bosses, focus }) {
  const strip = stripOf(act, gain, views), n = act.n || 0, was = useRef(n), [hit, setHit] = useState(false);
  const prep = usePrep(bosses, { gear: false }), x = act.key ? bosses.plan?.list.find((y) => y.b.key === act.key) : null;
  const luck = useMemo(() => (act.kind === 'boss' && x && prep.ready ? luckOf(prep.collection(x)?.items, x.logged) : null), [act.kind, x, prep.ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (n > was.current) { setHit(true); const t = setTimeout(() => setHit(false), 600); was.current = n; return () => clearTimeout(t); } was.current = n; return undefined; }, [n]);
  const row = act.kind === 'skill' ? gain?.skills?.find((r) => r.skill === act.name) : null, v = views[act.name];
  let title, text;
  if (act.kind === 'boss') {
    title = <><span className={`lv-n ${hit ? 'pop' : ''}`}>{nl(n)}×</span> {act.name}</>;
    text = `${x?.kills > n ? `${x.least ? 'Minstens ' : ''}${nl(x.kills)} in totaal. ` : ''}${luck ? (luck.chance > 0.05 ? `Na zoveel kills heeft ${Math.round(luck.chance * 100)} van de 100 spelers ${luck.name}. Jij nog niet.` : `De kans op ${luck.name} is 1 op ${nl(luck.one)} per kill.`) : 'Elke kill uit je log telt tick. hier bij op.'}`;
  } else if (act.kind === 'drop') { title = `Een drop van ${act.name}`; text = 'tick. heeft hem in je boss collection gezet.'; }
  else if (act.kind === 'quest') { title = `${act.name} uitgespeeld`; text = 'Quest gehaald. Je quest route is al bijgewerkt.'; }
  else if (act.kind === 'skill') { title = row?.to > row?.from ? `${act.name} van ${row.from} naar ${row.to}` : `Je traint ${act.name}`; text = `${row?.xp > 0 ? `+${nl(row.xp)} XP deze sessie. ` : ''}${v?.toNext && !strip ? `Nog ${nl(v.toNext)} XP tot ${v.shown + 1}.` : ''}`; }
  else { title = focus ? `Verder met ${focus}` : 'Veel plezier!'; text = 'Zodra je XP of kills binnenkomen, past dit scherm zich aan. Jagex werkt die met wat vertraging bij.'; }
  const fig = act.key ? bossScene(act.key).fig : skillScene(act.name)?.fig;
  return (
    <section className="v3-hero lv">
      {fig && <img key={fig} className={`v3-held ${hit ? 'hit' : ''}`} src={fig} alt="" onError={hideImg} />}
      <div className="v3-lead" key={`${act.kind}:${act.key || act.name}`} data-view="live" data-act={act.kind}>
        <p className="v3-kick">Je speelt nu {playing}{gain?.xp > 0 ? `, +${nl(gain.xp)} XP` : ''}</p>
        <h1 aria-live="polite">{title}</h1>
        {text && <p className="v3-why">{text}</p>}
        <Strip s={strip} />
        <div className="row wrap" style={{ gap: 10 }}><a className="btn primary" href={href('sessions')}>Bekijk je sessie</a>{act.key ? <a className="btn" href={href('bosses', act.key)}>Boss prep</a> : act.kind === 'quest' ? <a className="btn" href={href('quests')}>Volgende quest</a> : act.name ? <a className="btn" href={href('skills', act.name)}>Bekijk training</a> : null}</div>
      </div>
    </section>
  );
}

// Nieuw level of drop: schuift open en gaat na een half uur vanzelf weg
export function Moment({ m, quests, missing, bosses, live }) {
  const slayer = m?.kind === 'level' && m.name === 'Slayer';
  const tasks = useAsync(loadTasks, [slayer], { enabled: slayer });
  const [off, setOff] = useState(null);
  const id = m ? `${m.kind}:${m.name}:${m.n || m.t}` : null;
  const band = useMemo(() => (m?.kind === 'level' ? levelBand(m.name, m.n, { quests, missing: missing || {}, bosses: bosses || [], tasks: tasks.data || [] }) : null), [id, quests, missing, bosses, tasks.data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m || off === id || (slayer && tasks.loading)) return null;
  const from = m.from && RS3_BOSSES.find((b) => b.key === m.from);
  const scene = m.kind === 'drop' ? (from ? bossScene(from.key) : skillScene('Slayer')) : band.type === 'boss' ? bossScene(band.key) : skillScene(m.name);
  const src = band?.type === 'quest' && band.im ? wikiFile(curGame(), band.im) : scene?.img;
  const to = m.kind === 'drop' ? href('wiki', m.name) : band.type === 'quest' ? href('quests', band.key) : band.type === 'boss' ? href('bosses', band.key) : band.type === 'gear' ? href('gear') : href('skills', m.name);
  return (
    <section className="lv-band" key={id} data-kind={m.kind} aria-live="polite">
      <img className="bg" src={src} alt="" referrerPolicy="no-referrer" onError={fallImg} />
      {m.kind === 'drop' ? <span className="it"><ItemImg name={m.name} /></span> : <strong>{m.n}</strong>}
      <div><span>{m.kind === 'drop' ? `Drop om ${hm(m.t)}` : m.name}</span><a href={to}><b>{m.kind === 'drop' ? m.name : band.title}</b></a>
        <p>{m.kind === 'drop' ? `${from ? `Van ${bossName(from)}. ` : ''}${m.times > 1 ? `Je ${m.times}e in je log.` : 'Je eerste in je log.'}` : `${band.text}${band.more ? ` En nog ${band.more} ${band.more === 1 ? 'ding' : 'dingen'}.` : ''}`}</p></div>
      <button type="button" className="btn sm" onClick={() => setOff(id)} aria-label={live ? 'Melding sluiten' : 'Sluiten'}>Sluit</button>
    </section>
  );
}

// ---------- het verslag ----------
export function Report({ r, questIm, value, events, mode, setMode, close, next }) {
  const { toast } = useApp();
  const qi = (q) => { const f = questIm(q); return f ? wikiFile(curGame(), f) : null; };
  const one = useMemo(() => reportOf([r.last], events, { value, questImg: qi }), [r.last, events, value]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = useMemo(() => (r.list.length > 1 ? reportOf(r.list, events, { value, questImg: qi }) : null), [r.list, events, value]); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = (mode !== 'one' && all) || one || all;
  const save = async () => {
    const top = cur.beats[0], facts = [[cur.levels, cur.levels === 1 ? 'level' : 'levels'], [cur.bosses.reduce((a, b) => a + b.n, 0), 'boss kills'], [cur.quests.length, cur.quests.length === 1 ? 'quest' : 'quests'], [cur.drops.length, cur.drops.length === 1 ? 'drop' : 'drops']].filter(([v]) => v > 0);
    try {
      const blob = await drawPoster({ head: `${new Date(cur.start).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}, ${durText(cur.played)} gespeeld`, xp: cur.xp, type: cur.many ? cur.beats.slice(0, 2).map((b) => b.title).join(', ') : cur.title, facts }, top.scene, 'liggend');
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `tick-verslag-${new Date(cur.start).toLocaleDateString('sv-SE')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch { toast('Het plaatje kon niet worden gemaakt', 'warn'); }
  };
  if (!cur) return null;
  return (
    <section className="lv-rep" data-view="verslag">
      <header className="nx-hd"><h1>{cur.title}</h1><p>{cur.many ? `${r.list.length} sessies, van ${hm(cur.start)} tot ${hm(cur.end)}, samen ${durText(cur.played)}` : `Je speelde van ${hm(cur.start)} tot ${hm(cur.end)}`}{cur.xp ? `. +${nl(cur.xp)} XP` : ''}{cur.levels && !cur.many ? `, ${cur.levels} ${cur.levels === 1 ? 'level' : 'levels'} erbij` : ''}.</p></header>
      {one && all && <div className="wst-pick" role="group" aria-label="Welk verslag?">{[['one', 'Laatste sessie'], ['all', all.title.split(':')[0]]].map(([k, l]) => <button key={k} type="button" aria-pressed={(cur === all ? 'all' : 'one') === k} onClick={() => setMode(k)}>{l}</button>)}</div>}
      <ul className="lv-film" key={cur.id}>{cur.beats.map((b, i) => <li key={`${b.kind}${b.title}`} style={{ '--m': b.w, '--i': i, '--c': b.scene?.accent }}><a href={href(...b.to)}>
        <img className="bg" src={b.scene?.img} alt="" referrerPolicy="no-referrer" onError={fallImg} />{b.fig && b.scene?.fig && <img className="fg" src={b.scene.fig} alt="" onError={hideImg} />}{b.item && <span className="it"><ItemImg name={b.item} /></span>}
        <b>{b.title}</b><span>{b.text}</span></a></li>)}</ul>
      <div className="lv-next"><div>{next ? <><b>{next.title}</b><span>{next.text}</span></> : <><b>Klaar voor nu</b><span>Dit verslag blijft staan tot je weer gaat spelen.</span></>}</div>
        <div className="row wrap" style={{ gap: 10 }}>{next?.cta && (next.run ? <button type="button" className="btn primary" onClick={next.run}>{next.cta}</button> : <a className="btn primary" href={next.to}>{next.cta}</a>)}<button type="button" className="btn" onClick={save}>Bewaar als plaatje</button><button type="button" className="btn" onClick={close}>Wat nu?</button></div></div>
    </section>
  );
}

// ---------- goals ----------
const ROW = 86;
export function useSortedGoals({ rows, hist, gain, plan, levels, now }) {
  return useMemo(() => sortGoals(rows, { hist, live: gain, miss: (t) => plan?.missing?.[t] || null, levels: levels || {}, now }), [rows.map((r) => `${r.g.id}${r.prog}`).join(), hist, gain, plan, levels, now]); // eslint-disable-line react-hooks/exhaustive-deps
}
export function Goals({ sorted, proposal, addGoal, skipGoal, wnow }) {
  const list = (sorted.active.length ? sorted.active : sorted.still.slice(0, 3)).slice(0, proposal ? 4 : 5), n = list.length + (proposal ? 1 : 0);
  // Vaste volgorde in de DOM, zodat een goal echt omhoog schuift in plaats van te verspringen
  const dom = [...list].sort((a, b) => String(a.g.id).localeCompare(String(b.g.id)));
  return (
    <div className="lv-goals"><h2 className="h">Je goals</h2>
      <ul style={{ height: n * ROW }}>
        {dom.map((r) => <li key={r.g.id} className={r.live ? 'nu' : ''} style={{ top: (list.indexOf(r) + (proposal ? 1 : 0)) * ROW, '--w': `${r.ready ? 100 : Math.max(0, r.prog * 100)}%` }}><a href={r.to}><i /><span><b>{r.label.replace(' → ', ' ')}</b><small>{r.ready ? 'Je kunt beginnen' : [r.need.length ? `Nog ${r.need.join(' en ')}` : r.sub, r.live && 'Hier werk je nu aan'].filter(Boolean).join('. ') || 'Open'}</small></span><em>{r.ready ? 'Klaar' : r.g.type === 'quest' && !r.prog ? '' : `${Math.floor(r.prog * 100)}%`}</em></a></li>)}
        {proposal && <li className="nw" style={{ top: 0, '--w': '0%' }}><div><span><b>{goalLabel(proposal).replace(' → ', ' ')}?</b><small>Je ging van {proposal.from} naar {proposal.to}{proposal.left ? `. Nog ${short(proposal.left)} XP` : ''}</small></span><span className="row" style={{ gap: 8 }}><button type="button" className="btn primary sm" onClick={addGoal}>Zet als goal</button><button type="button" className="btn sm" onClick={skipGoal}>Nee</button></span></div></li>}
      </ul>
      {!n && <p className="muted" style={{ margin: 0 }}>Nog geen goals. Ga je ergens hard in, dan stelt tick. er zelf een voor.</p>}
      <div className="row wrap" style={{ gap: 10 }}><a className="btn sm" href={href('goals')}>{sorted.active.length + sorted.still.length ? 'Alle goals' : 'Maak je eerste goal'}</a>{wnow && <a className="btn sm" href={href('wealth')}>Wealth {short(wnow.total, 1)}</a>}</div>
    </div>
  );
}
export function Still({ list }) {
  if (!list.length) return null;
  return <div className="lv-still"><h2 className="h">Ligt even stil</h2><ul>{list.slice(0, 5).map((r) => <li key={r.g.id}><a href={r.to}><span>{r.label.replace(' → ', ' ')}</span><span className="muted">{r.ready ? 'kun je starten' : `sinds ${day(r.at)}`}</span></a></li>)}</ul></div>;
}
