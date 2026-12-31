// Quest route (RS3, nieuw ontwerp): zeg hoeveel tijd je hebt, en je ziet welke quests erin passen en wat dat oplevert.
import { curGame } from '../../lib/games.js';
import { artUrl } from '../../lib/places.js';
import { useBack } from '../../lib/scroll.js';
import { DEC } from '../../lib/lang.js';
import { useMemo } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useQuestPlan } from '../../lib/useQuestPlan.js';
import { questHours } from '../../lib/questroute.js';
import { useScene } from '../../lib/scene.js';
import { questScene, placeScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl } from '../../lib/format.js';
import { ErrorBox, Skel, SkillIcon } from '../ui.jsx';
import { fallImg } from './GoalWall.jsx';

const TIME = [['half', 'Half uur', 0.5], ['uur', 'Uurtje', 1.15], ['avond', 'Avond', 3.1], ['dag', 'Hele dag', 8]];
const MODES = [['slim', 'Beste voor jou'], ['zwak', 'Zwakste skills'], ['kort', 'Korte quests'], ['qp', 'Quest points']];
const span = (h) => (h < 0.95 ? `${Math.max(5, Math.round(h * 12) * 5)} minuten` : h < 1.25 ? 'een uur' : `${String(Math.round(h * 2) / 2).replace('.', DEC)} uur`);
const im = (q) => (q?.im ? wikiFile(curGame(), q.im) : artUrl(curGame(), 'avontuur'));

export default function RouteWall() {
  const { rsn, player, settings, update } = useApp();
  const time = TIME.find(([k]) => k === settings.questTime) || TIME[2], mode = settings.questRoute || 'slim';
  const set = (o) => { update('settings', (s) => ({ ...s, ...o })); setSel(null); };
  const [sel, setSel] = useBack('RouteWall.sel', null);
  const { plan, data } = useQuestPlan(mode, true, { hours: time[2], count: 14 }), { plan: whole } = useQuestPlan(mode, true, { count: 12 });
  const film = useMemo(() => (plan && whole ? [...plan.route.map((q) => ({ ...q, in: true })), ...whole.route.filter((q) => !plan.route.some((x) => x.n === q.n)).map((q) => ({ ...q, in: false }))].slice(0, Math.max(9, plan.route.length)) : []), [plan, whole]);
  const q = film.find((x) => x.n === sel) || film[0] || null;
  useScene((q && questScene(q.n, q.im ? wikiFile(curGame(), q.im) : null)) || placeScene(curGame(), 'avontuur'));

  if (!plan || !whole) {
    if (data.error) return <div className="page"><div className="card"><ErrorBox error={data.error} onRetry={data.reload} /></div></div>;
    if (data.loading || player.loading) return <div className="page rw" aria-busy="true"><Skel h={360} /><Skel h={230} /></div>;
    return <div className="page rw"><header className="nx-hd"><h1>{rsn ? 'Je quests zijn nog niet bekend' : 'Stel eerst je RSN in'}</h1><p>{rsn ? 'Vink op de pagina Quests af wat je hebt gedaan. Daarna maakt tick. je route.' : 'tick. heeft je levels en quests nodig om een route te maken.'}</p></header><div><a className="btn primary" href={rsn ? href('quests') : '#/settings'}>{rsn ? 'Naar Quests' : 'Naar Instellingen'}</a></div></div>;
  }
  if (!whole.route.length) return <div className="page rw"><header className="nx-hd"><h1>{whole.open ? 'Geen quest die nu kan' : 'Alle quests gedaan'}</h1><p>{whole.open ? `Voor je ${nl(whole.open)} open quests mis je nog levels of een eis. Op Quests zie je wat.` : 'Er is geen route meer nodig. Komt er een nieuwe quest bij, dan zie je hem hier.'}</p></header><div><a className="btn primary" href={href('quests')}>Naar Quests</a></div></div>;
  const up = q.jumps.filter((j) => j.to > j.from);
  return (
    <div className="page rw">
      <section className="rw-top">
        <div key={q.n}><h1 className={q.n.length > 24 ? 'lang' : ''}>{q.n}</h1>
          <p className="rw-up">{up.length ? up.slice(0, 4).map((j) => <span key={j.skill}><SkillIcon skill={j.skill} size={28} />{j.skill} {j.from} naar <b>{j.to}</b></span>) : q.jumps[0] ? <span><SkillIcon skill={q.jumps[0].skill} size={28} />{nl(q.jumps[0].xp)} {q.jumps[0].skill} XP</span> : q.ch?.length ? <span>{nl(q.ch[0][1])} XP in een skill naar keuze</span> : <span>{q.qp} quest point{q.qp === 1 ? '' : 's'}</span>}</p>
          {q.m?.length > 0 && <p className="rw-note">Controleer zelf nog: {q.m.join('; ')}.</p>}
          {!q.now && <p className="rw-note">Komt vrij door de quests hiervoor.</p>}
          <a className="btn primary" href={href('quests', q.n)}>Begin met deze quest</a></div>
        {plan.route.length > 0 ? <aside><b>{plan.levels ? `${nl(plan.levels)} ${plan.levels === 1 ? 'level' : 'levels'}` : `${nl(plan.qp[1] - plan.qp[0])} quest points`}</b><span>in ongeveer {span(plan.hours)}, met {plan.route.length} {plan.route.length === 1 ? 'quest' : 'quests'}</span>
          <ul>{plan.gains.slice(0, 6).map((g) => <li key={g.skill}><span>{g.skill}</span><span>{g.from} naar <b>{g.to}</b></span></li>)}{plan.gains.length > 6 && <li><span>En nog {plan.gains.length - 6} skills</span></li>}</ul></aside>
          : <aside><b>Net te kort</b><span>De kortste die je nu kunt doen duurt langer. Neem iets meer tijd.</span></aside>}
      </section>
      <div className="row wrap between" style={{ gap: 12 }}>
        <div className="wst-pick" role="group" aria-label="Hoeveel tijd heb je">{TIME.map(([k, l]) => <button key={k} type="button" aria-pressed={k === time[0]} onClick={() => set({ questTime: k })}>{l}</button>)}</div>
        <div className="wst-pick" role="group" aria-label="Wat gaat voor">{MODES.map(([k, l]) => <button key={k} type="button" aria-pressed={k === mode} onClick={() => set({ questRoute: k })}>{l}</button>)}</div>
      </div>
      <ol className="rw-film">{film.map((x) => <li key={x.n} className={x.in ? '' : 'uit'} style={{ '--m': questHours(x.len) > 1.3 ? 1.5 : 1 }}><button type="button" aria-pressed={x.n === q.n} onClick={() => setSel(x.n)}><img src={im(x)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallImg} /><span>{x.n}<small>{span(questHours(x.len))}</small></span></button></li>)}</ol>
      <p className="wst-small">{nl(whole.ready)} van je {nl(whole.open)} open quests kun je nu al doen. De tijden zijn een schatting op basis van de lengte die de wiki noemt.</p>
    </div>
  );
}
