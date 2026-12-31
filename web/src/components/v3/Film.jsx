// Play now (RS3, nieuw ontwerp): je speeltijd als filmstrook. Hoe breder het beeld, hoe langer het duurt.
import { curGame } from '../../lib/games.js';
import { useMemo } from 'react';
import { useSession } from '../../lib/useSession.js';
import { useQuestPlan } from '../../lib/useQuestPlan.js';
import { useScene } from '../../lib/scene.js';
import { placeScene } from '../../lib/world.js';
import { blockScene, planTitle } from '../../lib/today.js';
import { wikiFile } from '../../lib/theme.js';
import { nl, short } from '../../lib/format.js';
import { Skel } from '../ui.jsx';
import { fallImg } from './GoalWall.jsx';
import { hideImg } from './TopNav.jsx';
const INT = { Low: 'Rustig, weinig klikken.', Moderate: 'Af en toe klikken.', High: 'Druk, je blijft erbij.' };

const hm = (t) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
// Eén zin per beeld: wat levert het op, en waarom nu
function lines(b) {
  if (b.kind === 'boss' && b.first) return ['Je volgende boss', b.reasons[0]];
  if (b.kind === 'boss') return [b.exp ? `Ongeveer ${nl(b.exp)} kills` : 'Kills en drops', `Je vorige reeks: ${nl(b.last)} ${b.last === 1 ? 'kill' : 'kills'}.`];
  if (b.kind === 'quest') { const u = b.ups || []; return [u.length ? u.slice(0, 2).map((x) => `${x.skill} ${x.from} naar ${x.to}`).join(', ') : b.qp ? `${b.qp} ${b.qp === 1 ? 'quest point' : 'quest points'}` : 'Quest', b.part ? 'Een lange quest, je komt een flink eind.' : b.reasons.find((r) => /route|vrij/i.test(r)) || '']; }
  if (b.gp) return [`+${short(b.gp)} gp`, b.intensity ? `${short(b.profit)} per uur volgens de wiki. ${INT[b.intensity] || ''}` : `${short(b.profit)} per uur volgens de wiki.`];
  if (b.kind === 'skill') return [b.method || b.sub || 'Trainen', b.reasons[0] || ''];
  return [b.sub, b.reasons[0] || ''];
}

export default function Film({ blocks, ready, done, setDone, time, setTime, times, mood, setMood, moods, swap, remove, again, gains, qp, gp, mapHref, children }) {
  const { active, start } = useSession();
  const { data } = useQuestPlan();
  const now = useMemo(() => Date.now(), [blocks.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const im = (t) => { const f = data.data?.quests?.find((x) => x.n === t)?.im; return f ? wikiFile(curGame(), f) : null; };
  const scenes = blocks.map((b) => blockScene(b, b.kind === 'quest' ? im(b.questTitle || b.title) : null));
  const at = blocks.findIndex((b) => !done[b.id]);
  useScene(scenes[Math.max(0, at)] || placeScene(curGame(), 'vandaag'));
  const total = blocks.reduce((a, b) => a + b.mins, 0), kills = blocks.find((b) => b.kind === 'boss' && b.exp);
  const res = [...(kills ? [[`${nl(kills.exp)}`, `keer ${kills.title}, ongeveer`]] : []), ...gains.slice(0, 4).map((g) => [`+${g.to - g.from}`, `${g.skill}${g.to - g.from === 1 ? ' level' : ' levels'}`]), ...(qp ? [[`+${qp}`, qp === 1 ? 'quest point' : 'quest points']] : []), ...(gp >= 1000 ? [[`+${short(gp)}`, 'gp volgens de wiki']] : [])];
  return (
    <div className="page fm">
      <header className="nx-hd"><h1>{ready ? planTitle(blocks.length, now) : 'Even kijken wat bij je past'}</h1></header>
      <div className="row wrap between" style={{ gap: 12 }}>
        <div className="wst-pick" role="group" aria-label="Hoeveel tijd heb je?">{times.map(([v, l]) => <button key={v} type="button" aria-pressed={time === v} onClick={() => setTime(v)}>{l}</button>)}</div>
        <div className="wst-pick" role="group" aria-label="Waar heb je zin in?">{moods.map(([k, l]) => <button key={k} type="button" aria-pressed={mood === k} onClick={() => setMood(k)}>{l}</button>)}</div>
      </div>
      {!ready ? <Skel h={380} /> : !blocks.length ? <p className="fm-none">Hier past nu niets bij. Kies een andere tijd, of voeg hieronder zelf iets toe.</p> : <>
        <div className="fm-strip">{blocks.map((b, i) => { const s = scenes[i], [a, c] = lines(b); return (
          <div key={b.id + i} className={done[b.id] ? 'done' : ''} style={{ '--m': b.mins, '--c': s.accent }}>
            <img src={s.img} alt="" referrerPolicy="no-referrer" onError={fallImg} />{b.kind === 'boss' && s.fig && <img className="fg" src={s.fig} alt="" onError={hideImg} />}
            <div className="tp"><span>{b.mins} min</span><span className="row">{b.alts > 0 && !b.comboOf && !b.extra && <button type="button" onClick={() => swap(b)}>Wissel</button>}<button type="button" onClick={() => remove(b)} aria-label={`${b.title} weglaten`}>Weg</button></span></div>
            <a href={b.to}><b>{b.title}</b></a><p><strong>{a}{a && !/[.!?]$/.test(a) ? '.' : ''}</strong> {c}{c && !/[.!?]$/.test(c) ? '.' : ''}</p>
            <label><input type="checkbox" checked={!!done[b.id]} onChange={() => setDone(b.id)} />Gedaan</label>
          </div>); })}</div>
        <div className="row between fm-clock"><span>{hm(now)} nu</span><span>{hm(now + total * 60e3)} klaar</span></div>
        {res.length > 0 && <div className="fm-res">{res.map(([v, l]) => <div key={l}><b>{v}</b>{l}</div>)}</div>}
        <div className="row wrap" style={{ gap: 10 }}>{!active ? <button type="button" className="btn primary" onClick={() => start()}>Start sessie</button> : <a className="btn primary" href="#/sessions">Naar je sessie</a>}<button type="button" className="btn" onClick={again}>Ander plan</button>{mapHref && <a className="btn" href={mapHref}>Toon route op de kaart</a>}</div>
      </>}
      {children}
    </div>
  );
}
