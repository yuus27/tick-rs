// Achievement diaries (OSRS, nieuw ontwerp): de beloning die het dichtst bij is, wat je nu kunt doen en hoe ver je per regio bent.
import { useMemo, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { useBack } from '../../lib/scroll.js';
import { loadAllDiaries, judgeDiaries, TIERS } from '../../lib/diaries.js';
import { questList, playerQuestPoints } from '../../lib/wiki.js';
import { osrsCombat } from '../../lib/xp.js';
import { useScene } from '../../lib/scene.js';
import { placeScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { ErrorBox, Skel, SkillIcon } from '../ui.jsx';
import ShowOnMap from '../ShowOnMap.jsx';

// Per regio: de beloning (elke tier heeft een sterkere versie), een beeld van de plek en de kleur
const AREA = {
  Ardougne: ['Ardougne cloak', 'East Ardougne.png', 'East Ardougne'], Desert: ['Desert amulet', 'Sophanem.png', 'Al Kharid'], Falador: ['Falador shield', 'Falador.png', 'Falador'], Fremennik: ['Fremennik sea boots', 'Rellekka.png', 'Rellekka'],
  Kandarin: ['Kandarin headgear', 'Tree Gnome Stronghold.png', "Seers' Village"], Karamja: ['Karamja gloves', 'Brimhaven.png', 'Brimhaven'], 'Kourend & Kebos': ["Rada's blessing", 'Kourend Castle.png', 'Kourend Castle'], 'Lumbridge & Draynor': ["Explorer's ring", 'Lumbridge.png', 'Lumbridge'],
  Morytania: ['Morytania legs', 'Canifis.png', 'Canifis'], Varrock: ['Varrock armour', 'Varrock.png', 'Varrock'], 'Western Provinces': ['Western banner', 'Piscatoris.png', 'Piscatoris Fishing Colony'], Wilderness: ['Wilderness sword', 'Lava Maze.png', 'Edgeville'],
};
const f = (n) => wikiFile('osrs', n), gone = (e) => { e.currentTarget.style.display = 'none'; }, no = (t) => TIERS.indexOf(t) + 1, prize = (r, t) => `${AREA[r]?.[0] || r} ${no(t)}`, pic = (r, t) => f(`${prize(r, t)} detail.png`);
const miss = (t) => [...t.missSk.map((s) => `${s.skill} ${s.level}, je hebt ${s.cur}`), ...t.missQ, ...(t.missQp ? [`${t.missQp} quest points`] : []), ...(t.missCb ? [`combat ${t.missCb}`] : [])];

export default function OldDiaries() {
  const { player, levels, questMap, rsn } = useApp();
  const data = useAsync(() => loadAllDiaries('osrs'), []), list = useAsync(() => questList('osrs'), []), progress = player.data?.diaries || null;
  const judged = useMemo(() => judgeDiaries(data.data, progress, levels, questMap, playerQuestPoints(player, list.data, questMap), Object.keys(levels).length ? osrsCombat(levels) : null), [data.data, progress, levels, questMap, list.data]); // eslint-disable-line react-hooks/exhaustive-deps
  // Per regio de eerste tier die nog niet af is. Wat je nu helemaal kunt afmaken staat vooraan, daarna wat het minst van je vraagt.
  const steps = useMemo(() => judged.flatMap((r) => { const t = TIERS.find((x) => r.counts[x].total && !r.counts[x].complete && r.counts[x].done < r.counts[x].total); if (!t) return []; const left = r.tiers[t].filter((x) => x.status !== 'done'), ready = left.filter((x) => x.status === 'ready').length, q = new Set(left.flatMap((x) => x.missQ)).size, gap = Object.values(left.flatMap((x) => x.missSk).reduce((a, s) => ({ ...a, [s.skill]: Math.max(a[s.skill] || 0, s.gap) }), {})).reduce((a, v) => a + v, 0); return [{ r, region: r.region, tier: t, left, ready, cost: q * 12 + gap * (1 + no(t) / 2) + (left.length - ready) * 2 + left.length + no(t) * 3 }]; }).sort((a, b) => a.cost - b.cost), [judged]);
  const [pick, setPick] = useBack('OldDiaries.pick', null), [tier, setTier] = useBack('OldDiaries.tier', null), [more, setMore] = useState(false);
  const own = steps.find((s) => s.region === pick), done = pick && judged.find((r) => r.region === pick), cur = own || (done ? null : steps[0]) || null, region = cur?.r || done || null, t = tier && region ? tier : cur?.tier || 'Elite';
  useScene(region ? { ...placeScene('osrs', 'avontuur'), key: `diary:${region.region}`, img: f(AREA[region.region]?.[1]), remote: true, name: null, fig: null } : placeScene('osrs', 'avontuur'));
  if (data.error) return <div className="page"><ErrorBox error={data.error} onRetry={data.reload} /></div>;
  if (!judged.length || !region) return <div className="page cp"><div className="cp-top" aria-busy="true"><Skel h={320} /></div><Skel h={300} /></div>;
  const c = region.counts[t], part = c.total ? c.done / c.total : 0, tasks = [...region.tiers[t]].sort((a, b) => ['ready', 'near', 'locked', 'done'].indexOf(a.status) - ['ready', 'near', 'locked', 'done'].indexOf(b.status)), left = tasks.filter((x) => x.status !== 'done'), ready = left.filter((x) => x.status === 'ready').length;
  const quick = steps.flatMap((s) => s.left.filter((x) => x.status === 'ready')).filter((x) => x.region !== region.region || x.tier !== t), all = judged.flatMap((r) => TIERS.map((k) => r.counts[k])), got = all.filter((x) => x.complete || (x.total && x.done === x.total)).length;
  const Task = ({ x, where }) => { const m = miss(x), s = x.req.skills[0]; return <li><div className={`od-task ${x.status}`}>{s ? <SkillIcon skill={s.skill} size={38} /> : <img src={pic(x.region, x.tier)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={gone} />}<span><b>{x.text}</b>{where && <small>{x.region}, {x.tier}</small>}<em>{x.status === 'done' ? 'Gedaan' : x.status === 'ready' ? 'Kun je nu doen' : `Je mist ${m.slice(0, 3).join(', ')}${m.length > 3 ? ` en nog ${m.length - 3}` : ''}`}</em></span></div></li>; };
  return (
    <div className="page cp ca od">
      <section className="cp-top">
        <div key={`${region.region}${t}`}>{left.length ? <><b className="cp-n">{left.length}</b><h1>{left.length === 1 ? 'taak' : 'taken'} tot {prize(region.region, t)}</h1>
          <p>{ready === left.length ? 'Je hebt alles wat je ervoor nodig hebt. Je hoeft de taken alleen nog te doen.' : ready ? `${ready} daarvan ${ready === 1 ? 'kan' : 'kunnen'} nu.` : 'Hier mist nog een level of quest voor.'} {region.region}, {t}.</p></>
          : <><h1>{prize(region.region, t)} is van jou</h1><p>Je hebt alle taken van {region.region}, {t} gedaan.</p></>}
          <div className="row wrap" style={{ gap: 10 }}><ShowOnMap page={AREA[region.region]?.[2] || region.region} label={region.region} className="btn primary">Laat zien op de map</ShowOnMap><a className="btn" href={href('wiki', region.title)}>Open op de wiki</a></div></div>
        <div className="cp-fig" key={`f${region.region}${t}`}><img className="grijs" src={pic(region.region, t)} alt="" referrerPolicy="no-referrer" onError={gone} /><img src={pic(region.region, t)} alt={`${prize(region.region, t)}, voor ${Math.round(part * 100)}% behaald`} style={{ clipPath: `inset(${(1 - part) * 100}% 0 0 0)` }} referrerPolicy="no-referrer" onError={gone} /></div>
      </section>
      <ul className="ca-boss od-reg">{judged.map((r) => { const s = steps.find((x) => x.region === r.region), k = s?.tier || 'Elite'; return <li key={r.region}><button type="button" aria-pressed={region.region === r.region} onClick={() => { setPick(r.region); setTier(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><img src={pic(r.region, k)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={gone} /><b>{r.region}</b><small>{s ? `${k}: ${r.counts[k].done} van ${r.counts[k].total}` : 'Helemaal klaar'}</small><span className="od-dots" aria-hidden="true">{TIERS.map((x) => <u key={x} style={{ '--p': r.counts[x].total ? r.counts[x].done / r.counts[x].total : 0 }} />)}</span></button></li>; })}</ul>
      {rsn && player.data && !progress && <p className="wst-small">tick. ziet nog niet welke taken je hebt gedaan. Installeer de plugin WikiSync in RuneLite en log één keer in, dan gaat het vanzelf.</p>}
      <section className="cp-sec"><h2>{region.region}</h2><div className="wst-pick" role="group" aria-label="Tier">{TIERS.map((k) => <button key={k} type="button" aria-pressed={k === t} onClick={() => { setPick(region.region); setTier(k); }}>{k} <small>{region.counts[k].done}/{region.counts[k].total}</small></button>)}</div>
        <ul className="ca-list">{tasks.map((x) => <Task key={x.idx} x={x} />)}</ul></section>
      {quick.length > 0 && <section className="cp-sec"><h2>Deze kunnen ook nu</h2><p>{got ? `Je hebt ${got} van de ${all.length} tiers af. ` : ''}Voor deze taken heb je alle levels en quests.</p>
        <ul className="ca-list">{quick.slice(0, more ? 200 : 9).map((x) => <Task key={`${x.region}${x.tier}${x.idx}`} x={x} where />)}</ul>{quick.length > 9 && <button type="button" className="btn" onClick={() => setMore(!more)}>{more ? 'Toon minder' : `Toon alle ${quick.length}`}</button>}</section>}
    </div>
  );
}
