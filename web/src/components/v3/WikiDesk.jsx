// Wiki (RS3, nieuw ontwerp): de pagina's die je nu nodig hebt liggen al klaar. Eén zoekveld voor al het andere.
import { curGame } from '../../lib/games.js';
import { artUrl } from '../../lib/places.js';
import { useBack } from '../../lib/scroll.js';
import { useMemo } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { useBossBoard } from '../../lib/usePrep.js';
import { useBosses } from '../../lib/useBosses.js';
import { useQuestPlan } from '../../lib/useQuestPlan.js';
import { useProgress, acctOf, busy } from '../../lib/questprog.js';
import { useFocus } from '../../lib/useFocus.js';
import { questStatus } from '../../lib/wiki.js';
import { loadGuide } from '../../lib/questguide.js';
import { bossName, onRoute } from '../../lib/bosses.js';
import { artOf } from '../../lib/trainnow.js';
import { useTrainNow } from './TrainPanel.jsx';
import { useScene } from '../../lib/scene.js';
import { skillScene, bossScene, questScene, placeScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href, navigate, wikiHref } from '../../lib/router.js';
import { Skel } from '../ui.jsx';
import { ItemImg } from './Mannequin.jsx';
import { hideImg } from './TopNav.jsx';
import { fallImg } from './GoalWall.jsx';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const links = (l, n = 6) => [...new Map((l || []).map((r) => (r.tok || []).find((t) => typeof t !== 'string')?.to).filter((t) => t && !/^(Quest points?|Combat|Tool belt|Inventory|Backpack)$/i.test(t) && !t.includes(':')).map((t) => [t.split(/[#/]/)[0].toLowerCase(), cap(t.split(/[#/]/)[0])])).values()].slice(0, n);

function Quest({ title, img }) {
  const g = useAsync(() => loadGuide(title), [title]), d = g.data?.g?.details;
  const pack = links(d?.items), extra = links(d?.recommended, 3).filter((x) => !pack.includes(x)), foes = links(d?.enemies, 3), start = links([{ tok: d?.start || [] }], 1);
  return <Tiles big={{ t: title, s: 'Je volgende quest', img, to: href('quests', title) }} wait={g.loading} list={[...pack.map((t) => ({ t, s: 'Meenemen', item: t })), ...foes.map((t) => ({ t, s: 'Hier vecht je tegen', item: t })), ...extra.map((t) => ({ t, s: 'Handig erbij', item: t })), ...start.map((t) => ({ t, s: 'Hier begin je', item: t }))]} />;
}
function Boss({ x }) {
  const b = x.b, s = bossScene(b.key);
  return <Tiles big={{ t: bossName(b), s: x.status === 'locked' ? 'Hier werk je naartoe' : 'Je volgende boss', img: s.img, fig: s.fig, to: wikiHref(b.page || b.n) }} list={[{ t: `${bossName(b)}, zo doe je het`, s: 'Strategie', img: s.img, to: wikiHref(`${b.page || b.n}/Strategies`) }, ...(b.where ? [{ t: cap(b.where), s: 'Hier vecht je', img: s.img, to: href('bosses', b.key) }] : []), ...x.quests.filter((q) => q.ok === false).slice(0, 2).map((q) => ({ t: q.q, s: 'Eerst deze quest', img: artUrl(curGame(), 'avontuur'), to: href('quests', q.q) })), ...x.skills.filter((k) => !k.ok).slice(0, 2).map((k) => ({ t: `${k.s} ${k.l}`, s: `Je hebt nu ${k.have}`, img: skillScene(k.s)?.img, to: href('skills', k.s) }))]} />;
}
function Skill({ skill, level, xp }) {
  const { now } = useTrainNow(skill, level, xp), sc = skillScene(skill);
  if (!now) return <Tiles big={{ t: skill, s: 'Wat je nu traint', img: sc?.img, to: wikiHref(skill) }} list={[]} />;
  const a = artOf(skill, now.m), n = now.next, na = n ? artOf(skill, n) : null;
  return <Tiles big={{ t: now.m.title, s: `Dit past bij ${skill} ${level}`, img: a.bg ? wikiFile(curGame(), a.bg) : sc?.img, pic: a.fig, to: a.page ? wikiHref(a.page) : href('skills', skill) }} list={[...now.bring.map(([t, why]) => ({ t, s: why, item: t })), ...(n ? [{ t: n.title, s: `Vanaf level ${now.to}`, img: na.bg ? wikiFile(curGame(), na.bg) : sc?.img, pic: na.fig, to: na.page ? wikiHref(na.page) : href('skills', skill) }] : []), { t: `${skill} training`, s: 'De hele gids', img: sc?.img, to: wikiHref(`Pay-to-play ${skill} training`) }, { t: skill, s: 'Alles over de skill', img: sc?.img, to: wikiHref(skill) }]} />;
}
function Tiles({ big, list, wait }) {
  const l = list.slice(0, 8), n = l.length, pad = n && n <= 4 ? 4 - n : n > 4 ? (4 - ((n - 4) % 4)) % 4 : 0;
  const pic = (t) => (t.item ? <span className="it"><ItemImg name={t.item} /></span> : <><img src={t.img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallImg} />{t.pic && <img className="fg" src={wikiFile(curGame(), t.pic)} alt="" referrerPolicy="no-referrer" onError={hideImg} />}{t.fig && <img className="fg" src={t.fig} alt="" onError={hideImg} />}</>);
  return <div className="wd-muur"><a className="gr" href={big.to}>{pic(big)}<span className="n">{big.t}<small>{big.s}</small></span></a>{wait && !n ? <><Skel h={220} /><Skel h={220} /></> : l.map((t, i) => <a key={t.t + t.s} className={pad && i === n - 1 ? `w${Math.min(3, pad + 1)}` : ''} href={t.to || wikiHref(t.t)}>{pic(t)}<span className="n">{t.t}<small>{t.s}</small></span></a>)}</div>;
}

export default function WikiDesk({ quick }) {
  const { player, questMap, history, rsn } = useApp();
  const { plan, data } = useQuestPlan(), bosses = useBosses(), { next: nextB } = useBossBoard(bosses), { skill } = useFocus(), { map } = useProgress(acctOf(rsn));
  const [q, setQ] = useBack('WikiDesk.q', ''), [tab, setTab] = useBack('WikiDesk.tab', null);
  const im = (n) => data.data?.quests?.find((x) => x.n === n)?.im || null;
  const going = busy(map, (t) => questStatus(questMap, t) === 'done')[0]?.t, quest = going || plan?.route[0]?.n || null;
  const boss = nextB?.x || null;
  const sk = skill || [...(player.data?.skills || [])].filter((s) => s.name !== 'Overall').sort((a, b) => (b.xp || 0) - (a.xp || 0))[0]?.name, me = (player.data?.skills || []).find((s) => s.name === sk);
  const tabs = [...(quest ? [['quest', going ? 'Je quest' : 'Je volgende quest']] : []), ...(boss ? [['boss', 'Je volgende boss']] : []), ...(sk && me ? [['skill', 'Wat je nu traint']] : [])], cur = tabs.some(([k]) => k === tab) ? tab : tabs[0]?.[0];
  const qImg = quest && im(quest) ? wikiFile(curGame(), im(quest)) : null;
  useScene(cur === 'quest' && qImg ? questScene(quest, qImg) : cur === 'boss' ? bossScene(boss.b.key) : cur === 'skill' ? skillScene(sk) : placeScene(curGame(), 'avontuur'));
  const recent = useMemo(() => (history || []).filter((h) => h.game === curGame()).slice(0, 10), [history]);
  const wait = !tabs.length && (player.loading || data.loading);
  return (
    <div className="page wd">
      <header className="nx-hd"><h1>{tabs.length ? "Je pagina's liggen al klaar" : 'Wat zoek je?'}</h1></header>
      <form className="wd-zoek" onSubmit={(e) => { e.preventDefault(); if (q.trim()) navigate(`${href('wiki')}?q=${encodeURIComponent(q.trim())}`); }}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek op de wiki" aria-label="Zoek op de wiki" /><button className="btn primary" type="submit">Zoek</button></form>
      {tabs.length > 0 && <div className="wst-pick" role="group" aria-label="Waarvoor">{tabs.map(([k, l]) => <button key={k} type="button" aria-pressed={k === cur} onClick={() => setTab(k)}>{l}</button>)}</div>}
      {wait ? <Skel h={420} /> : cur === 'quest' ? <Quest key={quest} title={quest} img={qImg || artUrl(curGame(), 'avontuur')} /> : cur === 'boss' ? <Boss x={boss} /> : cur === 'skill' ? <Skill skill={sk} level={me.level} xp={me.xp} /> : null}
      <div className="wd-rij">{recent.length > 0 && <section className="cp-sec"><h2>Laatst bekeken</h2><p>{recent.map((h) => <a key={h.title} href={h.kind === 'quest' ? href('quests', h.title) : wikiHref(h.title)}>{h.title}</a>)}</p></section>}
        <section className="cp-sec"><h2>Vaak gezocht</h2><p>{quick.map(([t]) => <a key={t} href={wikiHref(t)}>{t}</a>)}</p></section></div>
    </div>
  );
}
