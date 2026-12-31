// Quests (RS3, nieuw ontwerp): je volgende quests als beelden, in de volgorde die jou het meest oplevert.
import { artUrl } from '../../lib/places.js';
import { useBack } from '../../lib/scroll.js';
import { useMemo } from 'react';
import { useQuestPlan } from '../../lib/useQuestPlan.js';
import { useBosses } from '../../lib/useBosses.js';
import { hallOf, questTime, questGain, questsForBoss, tileOf } from '../../lib/hall.js';
import { questHours, startState } from '../../lib/questroute.js';
import { levelFor } from '../../lib/xp.js';
import { skillMax, curGame } from '../../lib/games.js';
import { useApp } from '../../lib/store.jsx';
import { bossName } from '../../lib/bosses.js';
import { missText } from '../../lib/titles.js';
import { useScene } from '../../lib/scene.js';
import { questScene, placeScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl } from '../../lib/format.js';
import { questStatus } from '../../lib/wiki.js';
import { acctOf, busy, useProgress } from '../../lib/questprog.js';
import { fallImg } from './GoalWall.jsx';
import { pic } from '../../lib/pic.js';

export default function QuestWall({ plan, quests, done, total, list }) {
  const { player, rsn, questMap } = useApp();
  const { map } = useProgress(acctOf(rsn));
  const run = useMemo(() => busy(map, (t) => questStatus(questMap, t) === 'done')[0] || null, [map, questMap]);
  const { plan: short } = useQuestPlan('kort'), { plan: ladder } = useBosses();
  const [f, setF] = useBack('QuestWall.f', 'route');
  const boss = useMemo(() => (ladder ? [ladder.next && ladder.next.miss.length ? ladder.next : null, ...ladder.list.filter((x) => x.status === 'locked' && !x.immune), hallOf(ladder).next].filter(Boolean) : []), [ladder]);
  const st = useMemo(() => startState({ skills: player.data?.skills || [], qp: 0 }), [player.data]);
  // Sprong vanaf je levels van nu (de route rekent met quests die je ervoor doet)
  const withJump = (q) => (q.jumps ? q : { ...q, jumps: Object.entries(q.xp || {}).map(([s, x]) => ({ skill: s, xp: x, from: st.lv[s] ?? 1, to: Math.max(st.lv[s] ?? 1, levelFor((st.xp[s] || 0) + x, s, skillMax(curGame(), s))) })).sort((a, b) => (b.to - b.from) - (a.to - a.from) || b.xp - a.xp) });
  const target = useMemo(() => { for (const x of boss) { const l = questsForBoss(x, quests, plan.missing); if (l.length) return { x, l }; } return null; }, [boss, quests, plan]);
  const rows = f === 'kort' ? (short?.route || []).filter((q) => questHours(q.len) <= 0.6) : f === 'boss' && target ? target.l.slice(0, 11).map(withJump) : plan.route;
  const free = (q) => { const m = plan.missing[q.n]; return q.now ?? !!(m && !m.levels.length && !m.quests.length && !m.qp); };
  const head = rows[0];
  useScene((head && questScene(head.n, head.im ? wikiFile(curGame(), head.im) : null)) || placeScene(curGame(), 'avontuur'));
  return (
    <div className="page qw">
      <header className="nx-hd"><h1>{plan.open === 0 || done >= total ? 'Alle quests gedaan' : plan.ready ? `${nl(done)} gedaan, ${nl(plan.ready)} kun je nu spelen` : `${nl(done)} van de ${nl(total)} gedaan`}</h1></header>
      {run && <a className="qw-go" href={href('quests', run.t)}><img src={(() => { const im = quests.find((x) => x.n === run.t)?.im; return im ? wikiFile(curGame(), im) : artUrl(curGame(), 'avontuur'); })()} alt="" referrerPolicy="no-referrer" onError={fallImg} /><div><b>{run.t}</b><span>Verder waar je was, bij stap {Math.min(run.n, run.d.length + 1)} van {run.n}</span></div><i style={{ width: `${(run.d.length / run.n) * 100}%` }} /></a>}
      <div className="row wrap between" style={{ gap: 12 }}>
        {plan.open > 0 && <div className="wst-pick" role="group" aria-label="Welke quests">{[['route', 'Beste volgorde'], ['kort', 'Binnen een half uur'], ...(target ? [['boss', `Voor ${bossName(target.x.b)}`]] : [])].map(([k, l]) => <button key={k} type="button" aria-pressed={k === f} onClick={() => setF(k)}>{l}</button>)}</div>}
        <button type="button" className="btn" onClick={list}>Alle quests als lijst</button>
      </div>
      {rows.length ? <div className="qw-wall">{rows.map((q, i) => { const ok = free(q), miss = plan.missing[q.n]; return (
        <a key={q.n} href={href('quests', q.n)} className={`${tileOf(i, rows.length)} ${ok ? '' : 'lk'}`}><img {...pic(q.im ? wikiFile(curGame(), q.im) : artUrl(curGame(), 'avontuur'))} alt="" loading={i ? 'lazy' : undefined} referrerPolicy="no-referrer" onError={fallImg} />
          <em>{questGain(q)}</em><b>{q.n}</b><span>{ok ? `${questTime(q.len)}${q.m?.length && !i ? `. Controleer zelf: ${q.m[0]}` : ''}` : f === 'route' ? 'Komt vrij door de quests hiervoor' : miss ? missText({ ready: false, miss }) : 'Controleer zelf de eisen'}</span></a>); })}</div>
        : <p className="fm-none">{plan.open === 0 || done >= total ? 'Meer quests zijn er niet. Komt er een nieuwe bij, dan staat hij hier.' : f === 'kort' ? 'Je hebt nu geen korte quest openstaan.' : 'Voor je open quests mis je nog levels of een eerdere quest. Bekijk de lijst om te zien wat.'}</p>}
      {plan.open > 0 && <p className="wst-small">{f === 'route' ? 'Voorop staat wat jou nu het verst brengt: levels, je volgende boss en je goals.' : f === 'boss' ? `Quests die ${bossName(target.x.b)} eist, en quests met XP in wat je nog mist.` : 'De tijden zijn een schatting op basis van de wiki.'} <a href="#/questroute">Bekijk de hele route</a></p>}
    </div>
  );
}
