// Sessions (RS3, nieuw ontwerp): elke sessie een naam, een plek en een tijdlijn, en daaronder wanneer je speelde.
import { curGame } from '../../lib/games.js';
import { useBack } from '../../lib/scroll.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useSession } from '../../lib/useSession.js';
import { useFocus } from '../../lib/useFocus.js';
import { useScene } from '../../lib/scene.js';
import { skillScene } from '../../lib/world.js';
import { mergeLog } from '../../lib/advlog.js';
import { snapshot, diff } from '../../lib/session.js';
import { readLog, eventsIn, sessionTitle, sessionScene, levelsOf, placeEvents, playDays, records } from '../../lib/logbook.js';
import { reducedMotion } from '../../lib/motion.js';
import { Empty, Gp } from '../ui.jsx';
import { nl, short } from '../../lib/format.js';
import { hideImg } from './TopNav.jsx';

const time = (t) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
const date = (t, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(t).toLocaleDateString('nl-NL', o);
const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
const dur = (ms) => { const m = Math.max(0, Math.round(ms / 60e3)), h = Math.floor(m / 60); return m < 60 ? (m === 1 ? '1 minuut' : `${m} minuten`) : `${h} uur${m % 60 ? ` en ${m % 60} min` : ''}`; };
const FILTERS = [['alles', 'Alles', () => true], ['boss', 'Met boss', (x) => x.ev.some((e) => e.k === 'kill')], ['quest', 'Met quest', (x) => x.s.quests?.length > 0 || x.ev.some((e) => e.k === 'quest')], ['levels', '10+ levels', (x) => levelsOf(x.s) >= 10]];

function Timeline({ s, ev }) {
  const box = useRef(null), [w, setW] = useState(0);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width))); ro.observe(box.current); return () => ro.disconnect(); }, []);
  const p = useMemo(() => (w ? placeEvents(s, ev, w) : { items: [], rows: 0 }), [s, ev, w]);
  return (
    <div className="lb-line" ref={box} style={{ height: ev.length ? 60 + 32 * Math.max(1, p.rows) : 78 }}><div className="rail" />
      {p.items.map((e) => <div key={`${e.t}${e.text}`} className={`ev ${e.right ? 'rt' : ''} ${e.k !== 'level' ? 'star' : ''}`} style={{ ...(e.right ? { right: w - e.x } : { left: e.x }), height: 50 + e.lane * 32 }}>{e.text}<small>{time(e.t)}</small></div>)}
      {!ev.length && <p>{curGame() === 'rs3' ? "Geen level-ups, quests of kills in je Adventurer's Log." : 'Geen level-ups of quests in deze sessie.'}</p>}</div>
  );
}

function Gains({ skills }) {
  const l = (skills || []).filter((x) => x.to > x.from || x.xp >= 500).slice(0, 6);
  if (!l.length) return null;
  return <ul className="lb-gains">{l.map((x) => <li key={x.skill}><a href={`#/skills/${encodeURIComponent(x.skill)}`}><img src={skillScene(x.skill)?.img} alt="" loading="lazy" onError={hideImg} /><b>{x.skill} {x.to}</b><span>{x.to > x.from ? `was ${x.from}` : ''}{x.to > x.from && x.xp ? ', ' : ''}{x.xp ? `+${short(x.xp)} XP` : ''}</span></a></li>)}</ul>;
}

export default function Logbook() {
  const { rsn, player, questMap, journal, sessions, advlog, settings, update, toast } = useApp();
  const { active, start, stop, refresh } = useSession();
  const { skill: focus } = useFocus();
  const stored = advlog?.[acctKey(curGame(), rsn)];
  const events = useMemo(() => readLog(mergeLog(stored, player.data?.activities) || stored), [stored, player.data]);
  const list = useMemo(() => (sessions?.history || []).filter((h) => h.game === curGame() && (!h.rsn || !rsn || h.rsn.toLowerCase() === rsn.toLowerCase())).sort((a, b) => b.start - a.start).map((s) => { const ev = eventsIn(s, events); return { s, ev, title: sessionTitle(s, ev), scene: sessionScene(s, ev) }; }), [sessions, events, rsn]);
  const byId = useMemo(() => new Map(list.map((x) => [x.s.id, x])), [list]);
  const [pick, setPick] = useBack('Logbook.pick', null), [filter, setFilter] = useBack('Logbook.filter', 'alles'), [days, setDays] = useBack('Logbook.days', 12), [sure, setSure] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return undefined; setNow(Date.now()); const t = setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 1000); return () => clearInterval(t); }, [!!active]); // eslint-disable-line react-hooks/exhaustive-deps
  // Loopt er een sessie, dan staat die bovenaan tot je zelf een oude kiest
  const live = active && !pick;
  const cur = live ? null : byId.get(pick) || list[0] || null, i = cur ? list.indexOf(cur) : -1;
  const gain = useMemo(() => (active && player.data ? diff(curGame(), active.snap, snapshot(curGame(), player.data, questMap, journal), questMap, journal, settings) : null), [active, player.data, questMap, journal, settings]);
  const liveSkill = gain?.skills?.find((x) => x.xp > 0)?.skill || focus;
  const scene = live ? skillScene(liveSkill) : cur?.scene || null;
  useScene(scene);
  const board = useMemo(() => playDays(list.map((x) => x.s)), [list]);
  const recs = useMemo(() => records(list.map((x) => x.s)), [list]);
  const avg = useMemo(() => { const l = list.filter((x) => x.s.xp > 0); return l.length > 2 ? l.reduce((a, x) => a + x.s.xp, 0) / l.length : 0; }, [list]);
  const show = (id) => { setPick(id); setSure(null); window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); };
  const step = useRef(null); step.current = (d) => { const x = live ? (d > 0 ? list[0] : null) : list[i + d]; if (x) { setPick(x.s.id); setSure(null); } };
  useEffect(() => {
    const f = (e) => { if (!/^Arrow(Left|Right)$/.test(e.key) || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || document.querySelector('[role="dialog"]')) return; step.current(e.key === 'ArrowLeft' ? 1 : -1); };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, []);
  const remove = () => { const id = cur.s.id; if (sure !== id) { setSure(id); return; } update('sessions', (s) => ({ ...s, history: (s.history || []).filter((h) => h.id !== id) })); setPick(null); setSure(null); toast('Sessie verwijderd', 'ok'); };
  const end = () => { const r = stop(); if (r) { setPick(r.entry.id); setSure(null); } };
  const button = active ? <button type="button" className="btn primary" onClick={end}>Stop sessie</button> : <button type="button" className="btn primary" disabled={!rsn} onClick={() => { if (start()) setPick(null); }}>Start sessie</button>;
  const f = FILTERS.find(([k]) => k === filter)[2];
  const s = cur?.s, lv = s ? levelsOf(s) : 0, times = s && avg ? s.xp / avg : 0;
  const el = active ? Math.max(0, now - active.startedAt) : 0, sec = Math.floor(el / 1000), hr = Math.floor(sec / 3600);

  return (
    <div className="page lb">
      <section className="lb-hero" data-session={live ? 'live' : s?.id || ''}>
        {scene?.fig && <img key={scene.fig} className="lb-fig" src={scene.fig} alt="" onError={hideImg} />}
        {live ? <>
          <p><span className="dot live" /> Sessie loopt sinds {time(active.startedAt)}</p>
          <h1 className="lb-time">{hr ? `${hr}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}` : Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</h1>
          <p>{gain?.xp ? `+${nl(gain.xp)} XP${gain.levels ? ` en ${gain.levels} ${gain.levels === 1 ? 'level' : 'levels'}` : ''} tot nu toe.` : 'Je XP verschijnt hier zodra je uitlogt; eerder geven de hiscores hem niet door.'}</p>
        </> : s ? <>
          <p>{cap(date(s.start))}, {time(s.start)} tot {time(s.end)}</p>
          <h1>{cur.title}</h1>
          <p>{s.xp ? `${nl(s.xp)} XP${lv ? ` en ${lv} ${lv === 1 ? 'level' : 'levels'}` : ''} in ${dur(s.end - s.start)}.${times >= 1.5 ? ` Dat is ${times.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} keer zoveel als gemiddeld.` : ''}` : `${dur(s.end - s.start)} gespeeld${s.quests?.length ? `, met ${s.quests.join(' en ')}` : ', zonder gemeten XP'}.`}{s.flips > 0 && <> GE profit: <Gp value={s.gp} sign size={18} />.</>}</p>
        </> : <><h1>Je logboek begint hier</h1><p>{window.tick?.games ? 'tick. start vanzelf een sessie als je RuneScape opent, en meet wat je eraan overhoudt.' : 'Start een sessie als je gaat spelen. tick. meet wat je eraan overhoudt.'}</p></>}
        <div className="row wrap" style={{ gap: 10 }}>{rsn ? button : <a className="btn primary" href="#/settings">Vul je RSN in</a>}
          {active && live && <button type="button" className="btn" onClick={refresh}>Ververs</button>}
          {active && !live && <button type="button" className="btn" onClick={() => show(null)}>Naar je lopende sessie</button>}
          {list.length > 0 && <button type="button" className="btn" disabled={!live && i >= list.length - 1} onClick={() => step.current(1)}>{live ? 'Vorige sessie' : 'Eerdere sessie'}</button>}
          {!live && i > 0 && <button type="button" className="btn" onClick={() => step.current(-1)}>Nieuwere sessie</button>}
          {s && <button type="button" className="btn ghost" onClick={remove}>{sure === s.id ? 'Echt verwijderen?' : 'Verwijder'}</button>}</div>
      </section>
      {live ? <Gains skills={gain?.skills} /> : cur && <><Timeline s={cur.s} ev={cur.ev} /><Gains skills={cur.s.skills} /></>}
      {!list.length && !active && <Empty icon="clock" title="Nog geen sessies">Na je eerste sessie zie je hier wanneer je speelde en wat je haalde.</Empty>}
      {board.length > 0 && <section className="col" style={{ gap: 14 }}>
        <div className="row between wrap" style={{ gap: 12 }}><h2 className="h">Wanneer je speelde</h2><div className="wst-pick" role="group" aria-label="Filter">{FILTERS.map(([k, l]) => <button key={k} type="button" aria-pressed={k === filter} onClick={() => setFilter(k)}>{l}</button>)}</div></div>
        <div className="lb-board"><div className="d h"><span /><div>{['00:00', '06:00', '12:00', '18:00', '24:00'].map((t) => <span key={t}>{t}</span>)}</div></div>
          {board.slice(0, days).map((d) => <div key={d.at} className="d"><span>{date(d.at, { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '')}</span><div className="t">{d.blocks.map((b) => { const x = byId.get(b.s.id); return <button key={b.s.id} type="button" className={f(x) ? '' : 'off'} aria-pressed={cur?.s.id === b.s.id} aria-label={`${date(b.s.start)}: ${x.title}`} title={x.title} style={{ left: `${b.left}%`, width: `${b.width}%`, '--c': x.scene.accent }} onClick={() => show(b.s.id)}><img src={x.scene.img} alt="" loading="lazy" onError={hideImg} /></button>; })}</div></div>)}</div>
        {board.length > days && <button type="button" className="btn" style={{ alignSelf: 'center' }} onClick={() => setDays(days + 14)}>Toon eerdere dagen</button>}
      </section>}
      {list.length > 1 && <section className="lb-recs" aria-label="Je records">{recs.map((r) => <button key={r.id} type="button" onClick={() => show(r.s.id)}>{r.label}<b>{r.id === 'long' ? `${Math.floor(r.v / 36e5) || 1} uur` : r.id === 'rate' ? `${short(r.v)} per uur` : r.id === 'xp' ? short(r.v) : nl(r.v)}</b><small>{byId.get(r.s.id)?.title}<br />{date(r.s.start, { day: 'numeric', month: 'long' })}</small></button>)}</section>}
    </div>
  );
}
