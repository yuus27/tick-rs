// Progress zonder metingen (RS3): wat je op je laatste speeldag deed en hoe ver je in totaal bent. Komt uit je Adventurer's Log.
import { curGame } from '../../lib/games.js';
import { artUrl } from '../../lib/places.js';
import { countsAsQuest } from '../../lib/questroute.js';
import { useMemo } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { gameData } from '../../lib/rs3cost.js';
import { useBosses } from '../../lib/useBosses.js';
import { mergeLog } from '../../lib/advlog.js';
import { readLog } from '../../lib/logbook.js';
import { lastDay } from '../../lib/lastday.js';
import { questStatus } from '../../lib/wiki.js';
import { useScene } from '../../lib/scene.js';
import { skillScene, bossScene, questScene, placeScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl } from '../../lib/format.js';
import { fallImg } from './GoalWall.jsx';
import { hideImg } from './TopNav.jsx';
import { ItemImg } from './Mannequin.jsx';

export default function DayWall({ bare = false }) {
  const { player, advlog, rsn, questMap } = useApp();
  const quests = useAsync(() => gameData('quests'), []), { plan } = useBosses(), key = acctKey(curGame(), rsn);
  const d = useMemo(() => lastDay(readLog(mergeLog(advlog?.[key], player.data?.activities) || advlog?.[key] || [])), [advlog, key, player.data]);
  const im = (n) => quests.data?.quests?.find((q) => q.n === n)?.im || null, q0 = d?.quests.find((n) => im(n));
  useScene(bare ? null : q0 ? questScene(q0, wikiFile(curGame(), im(q0))) : d?.kills[0]?.boss ? bossScene(d.kills[0].boss) : d?.ups[0] ? skillScene(d.ups[0][0]) : placeScene(curGame(), 'vandaag'));
  const tiles = d ? [...d.quests.map((n) => ({ k: `q${n}`, t: n, s: 'Quest uitgespeeld', img: im(n) ? wikiFile(curGame(), im(n)) : artUrl(curGame(), 'avontuur'), to: href('quests', n) })), ...d.kills.filter((x) => x.boss).slice(0, 4).map((x) => ({ k: `b${x.name}`, t: x.name, s: x.n > 1 ? `${x.n} keer verslagen` : 'Verslagen', img: bossScene(x.boss).img, fig: `/api/art/${curGame()}-boss-${x.boss}`, to: href('bosses', x.boss) })), ...d.drops.slice(0, 4).map((n) => ({ k: `d${n}`, t: n, s: 'Als drop gekregen', item: n, to: href('wiki', n) }))].slice(0, 9) : [];
  const sk = player.data?.skills || [], qs = quests.data?.quests || [], done = questMap && Object.keys(questMap).length ? qs.filter(countsAsQuest).filter((q) => questStatus(questMap, q.n) === 'done').length : null;
  const now = d && new Date(d.t).toDateString() === new Date().toDateString(), day = d && new Date(d.t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' }), good = tiles.length + (d?.ups.length || 0) >= 4;
  const best = [...sk].filter((s) => s.name !== 'Overall').sort((a, b) => (b.xp || 0) - (a.xp || 0)).slice(0, 5);
  return (
    <div className={bare ? 'dw' : 'page dw'}>
      <header className="nx-hd">{bare ? <h2>{day} {good ? 'was een goede dag' : 'speelde je voor het laatst'}</h2> : <h1>{!d ? 'Zo ver ben je al' : now ? (good ? 'Vandaag is een goede dag' : 'Dit deed je vandaag') : `${day} ${good ? 'was een goede dag' : 'speelde je voor het laatst'}`}</h1>}{!bare && <p>{d ? "Je hoeft hier niks voor bij te houden. tick. leest het uit je Adventurer's Log." : 'Speel een sessie met tick. open. Daarna zie je hier wat je per dag, week en maand deed.'}</p>}</header>
      {tiles.length > 0 && <ul className={`dw-muur n${Math.min(tiles.length, 9)}`}>{tiles.map((t) => <li key={t.k}><a href={t.to}>{t.item ? <span className="it"><ItemImg name={t.item} /></span> : <img src={t.img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallImg} />}{t.fig && <img className="fg" src={t.fig} alt="" onError={hideImg} />}<span className="n">{t.t}<small>{t.s}</small></span></a></li>)}</ul>}
      {d?.ups.length > 0 && <section className="cp-sec"><h2>{d.ups.length === 1 ? 'Eén skill omhoog' : `${d.ups.length} skills omhoog`}</h2><ul className="dw-ups">{d.ups.map(([s, l]) => <li key={s}><a href={href('skills', s)}><b>{l}</b>{s}</a></li>)}</ul></section>}
      {!bare && sk.length > 0 && <section className="cp-sec"><h2>Zo ver ben je in totaal</h2><div className="dw-staat">{done != null && <div><b>{nl(done)}</b><span>quests gedaan</span></div>}{player.data.questPoints > 0 && <div><b>{nl(player.data.questPoints)}</b><span>quest points</span></div>}{plan?.done > 0 && <div><b>{nl(plan.done)}</b><span>van de {plan.list.length} bosses</span></div>}{player.data.total?.level > 0 && <div><b>{nl(player.data.total.level)}</b><span>total level</span></div>}</div>
        <ul className="dw-ups best">{best.map((s) => <li key={s.name}><a href={href('skills', s.name)}><b>{s.level}</b>{s.name}</a></li>)}</ul></section>}
      {!bare && <div className="row wrap" style={{ gap: 10, marginTop: 26 }}><a className="btn primary" href="#/goals">Kies iets om te doen</a><a className="btn" href="#/sessions">Sessions</a></div>}
    </div>
  );
}
