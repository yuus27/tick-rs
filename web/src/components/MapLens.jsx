// Het paneel naast de nieuwe kaart: wat er in deze lens voor jou te vinden is.
import { useApp } from '../lib/store.jsx';
import { SKILL_SPOTS, spotLabel } from '../lib/mapplaces.js';
import { SkillIcon, Skel, Icon } from './ui.jsx';
import { href } from '../lib/router.js';

const hide = (e) => { e.currentTarget.style.visibility = 'hidden'; };
export const wayText = (w) => (!w ? 'Geen teleport in de buurt' : w.island ? w.island.text : `${w.t.name.replace(/ lodestone$/i, '')}${w.t.kind === 'lodestone' ? ' lodestone' : ''}, ${w.dist} tegels`);

function Row({ img, icon, title, sub, n, onClick, warn }) {
  return (
    <button type="button" className={`ml-row ${img || icon || n ? '' : 'plain'}`} onClick={onClick} disabled={!onClick}>
      {n ? <i>{n}</i> : img ? <img src={img} alt="" referrerPolicy="no-referrer" onError={hide} /> : icon ? <span className="ml-ic">{icon}</span> : null}
      <span><b>{title}</b>{sub && <small className={warn ? 'down' : ''}>{sub}</small>}</span>
    </button>
  );
}

export default function MapLens({ lens, you, quests, bosses, skilling, tele, go, loading }) {
  const { game, levels, rsn } = useApp();
  if (lens === 'you') {
    return (
      <aside className="ml" aria-label="Voor jou op de kaart">
        <h2 className="h">Voor jou op de kaart</h2>
        {!rsn ? <p className="muted">Vul bij Instellingen je RSN in. Dan zet tick. je volgende quest, boss en skillplek hier neer.</p> : <>
          {!you.length && (loading ? <Skel h={180} /> : <p className="muted">Hier staat nu niets voor je klaar.</p>)}
          {you.map((r) => <Row key={r.key} img={r.img} icon={r.skill ? <SkillIcon skill={r.skill} size={30} /> : <Icon name={r.icon || 'quest'} size={20} />} title={r.title} sub={r.sub} onClick={r.p ? () => go(r.p) : null} />)}</>}
      </aside>
    );
  }
  if (lens === 'quests') {
    return (
      <aside className="ml" aria-label="Quests op de kaart">
        <h2 className="h">{game === 'rs3' ? 'Quest route' : 'Volgende quests'}</h2>
        <p className="muted">{game === 'rs3' ? 'Je volgende quests op volgorde, met de teleport die het dichtst bij is.' : 'De volgende open quests uit de optimale route.'}</p>
        {!quests.length && (loading ? <Skel h={240} /> : <p className="muted">{rsn ? 'Geen open quest gevonden met een plek op de kaart.' : 'Vul bij Instellingen je RSN in voor jouw volgorde.'}</p>)}
        {quests.map((q) => <Row key={q.title} n={q.n} title={q.title} sub={q.p ? wayText(q.way) : 'Geen startpunt op de kaart'} onClick={q.p ? () => go(q.p) : null} />)}
        {quests.some((q) => q.p) && <div><button type="button" className="btn primary" onClick={() => go(quests.find((q) => q.p).p)}>Start met {quests.find((q) => q.p).title}</button></div>}
        <p className="small dim">De losse stippen zijn al je andere open quests.</p>
      </aside>
    );
  }
  if (lens === 'bosses') {
    return (
      <aside className="ml" aria-label="Bosses op de kaart">
        <h2 className="h">Bosses</h2>
        <p className="muted">Klik op een boss om te zien hoe je er komt.</p>
        {!bosses.length && <Skel h={240} />}
        {bosses.map((b) => <Row key={b.key} img={b.img} title={b.title} sub={b.sub} warn={b.locked} onClick={b.p ? () => go(b.p) : null} />)}
      </aside>
    );
  }
  if (lens === 'skilling') {
    if (game !== 'rs3') {
      return <aside className="ml" aria-label="Skilling op de kaart"><h2 className="h">Skilling</h2><p className="muted">De kaart toont alle mijnen, vispekken, bomen, farming patches en werkplekken. Zoom in en klik er een aan om te zien hoe je er komt.</p></aside>;
    }
    const { skill, setSkill, page, setPage, list, under } = skilling;
    const lvl = levels?.[skill];
    const res = (SKILL_SPOTS[skill] || []).find((r) => r[0] === page);
    return (
      <aside className="ml" aria-label="Skilling op de kaart">
        <div className="ml-chips" role="group" aria-label="Skill">{Object.keys(SKILL_SPOTS).map((s) => <button key={s} type="button" className={s === skill ? 'on' : ''} aria-pressed={s === skill} onClick={() => setSkill(s)}>{s}</button>)}</div>
        <h2 className="h">Waar vind je {res ? spotLabel(res).toLowerCase() : skill}?</h2>
        <select className="input" value={page || ''} onChange={(e) => setPage(e.target.value)} aria-label="Wat zoek je?">
          {(SKILL_SPOTS[skill] || []).map((r) => <option key={r[0]} value={r[0]}>{spotLabel(r)}{r[1] ? ` (level ${r[1]})` : ''}</option>)}
        </select>
        {res?.[1] != null && lvl != null && <p className={lvl >= res[1] ? 'muted' : 'down'}>{lvl >= res[1] ? `Kan vanaf level ${res[1]}. Jij hebt ${skill} ${lvl}.` : `Hiervoor heb je ${skill} ${res[1]} nodig. Jij hebt ${lvl}.`}</p>}
        {!list ? (loading ? <Skel h={180} /> : <p className="muted">De plekken konden niet worden geladen.</p>) : <>
          {!list.length && <p className="muted">{under ? 'Deze vind je alleen ondergronds of in een apart gebied.' : 'De wiki heeft hier geen plek op de kaart voor.'}</p>}
          {list.map((s) => <Row key={`${s.x},${s.y}`} title={s.name} sub={`${s.n > 1 ? `${s.n} stuks. ` : ''}${wayText(s.way)}`} onClick={() => go(s.p)} />)}
          {!!list.length && under > 0 && <p className="small dim">Er zijn ook plekken ondergronds of in aparte gebieden.</p>}</>}
        <a href={href('skills', skill)} className="small">Open de {skill}-gids</a>
      </aside>
    );
  }
  if (lens === 'travel') {
    return (
      <aside className="ml" aria-label="Reizen">
        <h2 className="h">Travel</h2>
        <p className="muted">{!tele.known ? 'tick. weet nog niet welke lodestones je hebt. Vink ze aan bij Mijn lodestones, dan klopt het reisadvies.' : game === 'rs3' ? `${tele.have} van ${tele.total} lodestones heb je. Een doffe lodestone moet je nog activeren.` : `${tele.have} van ${tele.total} teleports kun je nu gebruiken. De doffe nog niet.`}</p>
        <p className="muted">Klik met rechts op de kaart voor de snelste weg naar die plek.</p>
      </aside>
    );
  }
  return null;
}
