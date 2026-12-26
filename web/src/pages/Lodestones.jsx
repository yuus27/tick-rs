// Lodestones (RS3): welke je nu kunt halen, op de kaart, en wat je er nog voor nodig hebt.
import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useTravel } from '../lib/useTravel.js';
import { useLodes } from '../lib/useLodes.js';
import { lodePlan, autoLode } from '../../../server/shared/lodestones.js';
import { direction } from '../lib/mapplaces.js';
import { href } from '../lib/router.js';
import { mapHref } from '../lib/map.js';
import ClueMap from '../components/ClueMap.jsx';
import { Empty, PageHead, Skel } from '../components/ui.jsx';

const wayText = (r) => r.how || (r.near ? `${r.near.dist} tegels naar het ${direction(r.near.l, r.l)} vanaf ${r.near.name}${r.note ? `. ${r.note}` : ''}` : 'Loop erheen en klik hem aan');
export default function Lodestones() {
  const { game } = useApp(), { teleports, ctx } = useTravel(), { mine, setMine, ach } = useLodes(), [sel, setSel] = useState(null), [first, setFirst] = useState([]);
  const lodes = useMemo(() => teleports.filter((t) => t.kind === 'lodestone'), [teleports]);
  const rows = useMemo(() => lodePlan(lodes, mine, ctx.questOf), [lodes, mine, ctx]);
  const open = rows.filter((r) => !r.have && r.ok !== false), shut = rows.filter((r) => !r.have && r.ok === false), have = rows.filter((r) => r.have);
  const surface = (r) => !(r.l.mapId > 0) && r.l.y < 4100, cur = rows.find((r) => r.l.id === sel) || open.find(surface) || open[0];
  const points = useMemo(() => (mine ? [...have.filter(surface).map((r) => ({ id: r.l.id, x: r.l.x, y: r.l.y, lode: true, label: r.name })), ...[...open, ...shut].filter(surface).map((r) => ({ id: r.l.id, x: r.l.x, y: r.l.y, color: r.ok === false ? '#8d95a3' : '#ffc06b', strong: r === cur || r.ok !== false, size: r === cur ? 24 : r.ok === false ? 13 : 17, label: r.name, show: r.ok !== false }))] : []), [rows, cur]); // eslint-disable-line react-hooks/exhaustive-deps
  const links = useMemo(() => open.filter((r) => r.near && surface(r)).map((r) => [r.near.l, r.l]), [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  if (game !== 'rs3') return <div className="page"><PageHead title="Lodestones" /><Empty icon="map" title="Alleen voor RS3">OSRS heeft geen lodestones.</Empty></div>;
  if (!lodes.length) return <div className="page"><Skel h={460} /></div>;
  const flip = (id) => { const c = mine || []; setMine(c.includes(id) ? c.filter((x) => x !== id) : [...c, id]); };
  const Btn = ({ r }) => (autoLode(r.l.id, ach) ? null : <button type="button" className={r.have ? 'btn' : 'btn primary'} aria-pressed={r.have} onClick={() => flip(r.l.id)}>{r.have ? 'Toch niet' : 'Heb ik'}</button>);
  return (
    <div className="page lo">
      <header className="bb-top">
        <div><h1>{!mine ? 'Welke lodestones heb je al?' : open.length ? open.length === 1 ? 'Deze lodestone kun je nu halen' : `${open.length} lodestones die je nu kunt halen` : shut.length ? 'Voor de rest heb je een quest nodig' : 'Je hebt alle lodestones'}</h1>
          <p>{!mine ? 'tick. gaat er nu van uit dat je ze allemaal hebt. Klik aan welke je echt hebt, dan kloppen alle routes.' : ach?.length ? 'tick. leest ze uit je achievements. Haal je er een, dan rekent tick. alle routes opnieuw uit.' : 'Na elke vink rekent tick. alle routes opnieuw uit, ook die bij bosses en quests.'}</p></div>
        {mine && <p className="bb-count"><b>{have.length}</b> van {lodes.length}</p>}
      </header>
      {!mine ? <><div className="bb-names lo-pick">{rows.map((r) => <button key={r.l.id} type="button" aria-pressed={first.includes(r.l.id)} onClick={() => setFirst((c) => (c.includes(r.l.id) ? c.filter((x) => x !== r.l.id) : [...c, r.l.id]))}>{first.includes(r.l.id) ? '✓ ' : ''}{r.name}</button>)}</div><div className="row wrap" style={{ gap: 10 }}><button type="button" className="btn primary" disabled={!first.length} onClick={() => setMine(first)}>Klaar, dit zijn ze</button><button type="button" className="btn" onClick={() => setMine(lodes.map((l) => l.id))}>Ik heb ze allemaal</button></div></> : <>
        <div className="lo-duo">
          <div className="lo-map"><ClueMap bare points={points} links={links} fitKey="lodes" pad={0.04} onPoint={setSel} /></div>
          {open.length > 0 && <ol className="lo-list">{open.map((r) => <li key={r.l.id} className={r === cur ? 'on' : ''}><button type="button" className="n" onClick={() => setSel(r.l.id)}><h3>{r.name}</h3></button><p>{wayText(r)}{r.ok == null ? `. Je hebt er ${r.quest} voor nodig` : ''}</p><div className="row wrap" style={{ gap: 8 }}><Btn r={r} />{surface(r) && <a className="btn" href={mapHref({ x: r.l.x, y: r.l.y, plane: 0, mapId: -1, zoom: 2, label: `${r.name} lodestone` })}>Op de kaart</a>}</div></li>)}</ol>}
        </div>
        {shut.length > 0 && <section className="col" style={{ gap: 12 }}><h2 className="h">Eerst een quest</h2><ul className="pu-off">{shut.map((r) => <li key={r.l.id}><b>{r.name}</b><span className="row wrap" style={{ gap: 6 }}><a href={href('quests', r.quest)}>{r.quest}</a>{r.part ? 'beginnen is genoeg' : 'helemaal klaar'}{r.how ? `. ${r.how}` : ''}</span></li>)}</ul></section>}
        {have.some((r) => !autoLode(r.l.id, ach)) && <details className="bb-more"><summary>Lodestones die je zelf hebt afgevinkt</summary><div className="bb-names lo-pick">{have.filter((r) => !autoLode(r.l.id, ach)).map((r) => <button key={r.l.id} type="button" aria-pressed="true" title="Klik om weg te halen" onClick={() => flip(r.l.id)}>{r.name}</button>)}</div></details>}
      </>}
    </div>
  );
}
