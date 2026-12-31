// Progress (RS3, nieuw ontwerp): eerst de conclusie, dan je dagen, dan waar je tijd in ging. De rest staat achter "Meer cijfers".
import { curGame } from '../../lib/games.js';
import { useMemo } from 'react';
import { useScene } from '../../lib/scene.js';
import { skillScene, bossScene, placeScene } from '../../lib/world.js';
import { readLog } from '../../lib/logbook.js';
import { verdict, upsIn, killsIn } from '../../lib/today.js';
import { short } from '../../lib/format.js';
import { hideImg } from './TopNav.jsx';

export default function Period({ c, rec, kind, setKind, hist, log, note, actions, children }) {
  const events = useMemo(() => readLog(log), [log]);
  const from = c.P.curEdges[0], to = c.P.curEdges[c.P.curEdges.length - 1];
  const kills = useMemo(() => killsIn(events, from, to), [events, from, to]);
  const ups = useMemo(() => upsIn(hist.filter((h) => h.skills), events, from, to), [hist, events, from, to]);
  const v = verdict(c, rec, { ups, kills });
  const top = c.perSkill.filter((r) => r.cur > 0), boss = kills?.n >= 5 ? bossScene(kills.key) : null;
  const scene = boss || skillScene(top[0]?.skill) || placeScene(curGame(), 'vandaag');
  useScene(scene);
  const n = c.curB.length, mx = Math.max(1, ...c.curB.map((x) => x || 0), ...c.prevB.map((x) => x || 0)), h = (x) => `${(x || 0) > 0 ? Math.max(1.2, (x / mx) * 84) : 0}%`;
  return (
    <div className="page pd">
      {scene.fig && <img key={scene.fig} className="pd-fig" src={scene.fig} alt="" onError={hideImg} />}
      <header className="nx-hd"><div className="wst-pick" role="group" aria-label="Periode">{[['day', 'Dag'], ['week', 'Week'], ['month', 'Maand']].map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div>
        {note && <p className="pd-note">{note}</p>}<h1>{v.head}</h1><p>{v.text}</p>{actions}</header>
      {(c.cur > 0 || c.prevB.some((x) => x > 0)) && <section aria-label={c.P.barsTitle}><div className={`pd-bars ${n > 14 ? 'many' : ''}`}>{c.curB.map((x, i) => { const y = c.prevB[i]; return <div key={i} title={`${c.P.labels[i] ?? ''}: ${x == null ? 'nog niet' : short(x)}${y != null ? `, ervoor ${short(y)}` : ''}`} style={{ '--mx': h(Math.max(x || 0, y || 0)) }}><i style={{ height: h(y) }} /><i style={{ height: h(x), animationDelay: `${i * 40}ms` }} />{n <= 14 && x > 0 && <span>{short(x)}</span>}</div>; })}</div>
        <div className="pd-ax">{c.P.labels.slice(0, n).map((l, i) => <span key={i}>{l}</span>)}</div>
        <p className="wst-small">XP per {kind === 'day' ? 'deel van de dag' : kind === 'week' ? 'dag' : 'deel van de maand'}. De lichte balken zijn {c.P.vsShort}.</p></section>}
      {top.length > 0 && <section className="col" style={{ gap: 14 }}><h2 className="h">Hier ging je tijd in zitten</h2><ul className="lb-gains">{top.slice(0, 4).map((r) => { const u = ups[r.skill]; return <li key={r.skill}><a href={`#/skills/${encodeURIComponent(r.skill)}`}><img src={skillScene(r.skill)?.img} alt="" loading="lazy" onError={hideImg} /><b>{r.skill}{u && u[1] > u[0] ? ` ${u[0]} → ${u[1]}` : ''}</b><span>+{short(r.cur)} XP</span></a></li>; })}</ul></section>}
      <details className="nx-more"><summary>Meer cijfers</summary><div className="col rsp" style={{ gap: 20, paddingTop: 14 }}>{children}</div></details>
    </div>
  );
}
