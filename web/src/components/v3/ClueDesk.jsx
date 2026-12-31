// Clues (RS3, nieuw ontwerp): zeg wat er op je scroll staat, rechts zie je de plek. Rekent met dezelfde regels als de oude pagina.
import { useBack } from '../../lib/scroll.js';
import { useEffect, useMemo } from 'react';
import { useAsync } from '../../lib/api.js';
import { navigate, wikiHref } from '../../lib/router.js';
import { mapHref, teleportsOf } from '../../lib/map.js';
import { searchClues, parseCoords, coordToTile, fmtCoords, mapImage, compassSpots, rankCompass, decideCompass, nextLodestone, angleDiff, bearing, COMPASS_TOL, COMPASS_SETS, dirName, scanAreas, filterScan, HEAT, heatFits } from '../../lib/clues.js';
import { useScene } from '../../lib/scene.js';
import { placeScene } from '../../lib/world.js';
import ClueMap from '../ClueMap.jsx';
import { hideImg } from './TopNav.jsx';
import { ItemImg } from './Mannequin.jsx';
import { curGame } from '../../lib/games.js';
import { useTravel } from '../../lib/useTravel.js';
import { wayTo } from '../../lib/mapplaces.js';

const KIND = { anagram: 'Anagram', cryptic: 'Cryptic', emote: 'Emote', coordinate: 'Coördinaten', compass: 'Kompas', scan: 'Scan', map: 'Kaart', simple: 'Zoekopdracht', cipher: 'Cipher', music: 'Music clue', hot: 'Hot Cold' };
const OLD_MODES = [['text', 'Tekst'], ['map', 'Een kaart'], ['hot', 'Strange device']];
const MODES = [['text', 'Tekst'], ['map', 'Een kaart'], ['compass', 'Een kompas'], ['scan', 'Een scan']];
const DIFF = ['beginner', 'easy', 'medium', 'hard', 'elite', 'master'];
const OLD_EX = ['20 degrees 05 minutes north, 21 degrees 52 minutes east', 'AN EARL', 'Rugged Terrain'];
const EX = ['05 degrees 37 minutes north, 31 degrees 15 minutes east', 'EEK ZERO OP', 'drawers Falador'];
const GOLD = '#ffd45e', name = (l) => l.name.replace(/ lodestone$/i, '');
const NONE = [];

function Answer({ c, head }) {
  const { teleports, ctx } = useTravel(), near = useMemo(() => (c.x != null && !c.tv && !(c.m > 0) ? wayTo({ x: c.x, y: c.y, plane: 0, mapId: -1 }, teleports, ctx) : null), [c, teleports, ctx]);
  const where = c.lo || c.c, ways = (c.tv || '').replace(/^\*\s*/, '').split(/\s*\*\s+/).filter(Boolean);
  const note = c.so && c.so !== c.lo ? c.so : null;
  return (
    <div className="cd-ans"><strong>{head || KIND[c.ty] || 'Clue'}{c.d ? `, ${c.d}` : ''}</strong><h2>{where}</h2>{note && <p>{note}</p>}
      {c.an && <p className="cd-an">{c.qs && <span>{c.qs}</span>}<b>Antwoord: {c.an}</b></p>}
      {c.fi && <p><b>Let op:</b> je moet eerst een {c.fi} verslaan.</p>}
      {c.eq?.length > 0 && <ul className="cd-eq">{c.eq.map((n) => <li key={n}><ItemImg name={n} /><span>{n}</span></li>)}</ul>}
      {!c.eq?.length && c.rq && c.rq !== 'None' && <p><b>Nodig:</b> {c.rq}</p>}
      {ways.length > 0 && <p><b>Zo kom je er:</b> {ways[0]}</p>}{ways.length > 1 && <details className="nx-more"><summary>Andere manieren</summary><ul>{ways.slice(1).map((w) => <li key={w}>{w}</li>)}</ul></details>}
      {near && near.dist < 300 && <p><b>Dichtstbijzijnde teleport:</b> {near.t.name}{near.dist > 3 ? `, loop daarna ${near.dist} tegels naar het ${near.dir}` : ''}.</p>}
      {c.p > 0 && <p>Let op: dit is op verdieping {c.p}.</p>}
      {c.x != null && <button type="button" className="btn primary" onClick={() => navigate(mapHref({ x: c.x, y: c.y, plane: c.p || 0, mapId: c.m ?? -1, zoom: 3, label: c.lt || c.ti || 'Clue' }))}>Toon op de grote kaart</button>}</div>);
}
const spot = (c) => ({ x: c.x, y: c.y, color: GOLD, strong: true, size: 22, label: c.lo || c.ti || 'Hier' });
const at = (c, zoom = 2) => ({ points: [spot(c)], focus: { x: c.x, y: c.y, zoom }, fitKey: `a${c.x},${c.y}`, mapId: c.m ?? -1, plane: c.p || 0 });

function useText(clues, text, setText) {
  const [pick, setPick] = useBack('ClueDesk.pick', null);
  useEffect(() => setPick(null), [text]);
  const co = parseCoords(text), hits = useMemo(() => searchClues(clues, text).filter((c) => ['anagram', 'cryptic', 'emote', 'simple', 'coordinate', 'cipher', 'music'].includes(c.ty)), [clues, text]);
  const own = co && !hits.length ? { ty: 'coordinate', d: '', lo: 'Graaf op deze plek', so: `${fmtCoords(co)} staat niet in de clue-lijst van de wiki. Kijk goed of je de cijfers en richtingen hebt overgenomen.`, ...coordToTile(co) } : null;
  const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ''), same = hits.filter((h) => norm(h.c) === norm(text));
  const c = own || (hits.length === 1 ? hits[0] : pick || (same.length === 1 ? same[0] : null));
  if (!text.trim()) return { side: <><p>Probeer een voorbeeld:</p><ul className="cd-list">{(curGame() === 'osrs' ? OLD_EX : EX).map((x) => <li key={x}><button type="button" onClick={() => setText(x)}>{x}</button></li>)}</ul></>, map: {} };
  if (c) return { side: <><Answer c={c} />{hits.length > 1 && pick && <button type="button" className="btn" onClick={() => setPick(null)}>Terug naar {hits.length} clues</button>}</>, map: c.x != null ? at(c) : {} };
  if (!hits.length) return { side: <p>Niets gevonden. Probeer minder woorden, of kies hierboven wat voor clue het is.</p>, map: {} };
  const P = hits.filter((h) => h.x != null);
  return { side: <><p>{hits.length === 40 ? 'Meer dan 40' : hits.length} clues passen. Welke is het?</p><ul className="cd-list">{hits.slice(0, 12).map((h, i) => <li key={i}><button type="button" onClick={() => setPick(h)}><b>{h.c}</b>{h.lo && h.lo !== h.c && <span>{h.lo}</span>}</button></li>)}</ul></>, map: { points: P.slice(0, 40).map((h) => ({ x: h.x, y: h.y, color: GOLD, size: 13, label: h.lo || h.c })), fitKey: `t${text}` } };
}
function useMaps(clues) {
  const maps = useMemo(() => clues.filter((c) => c.ty === 'map').sort((a, b) => DIFF.indexOf(a.d) - DIFF.indexOf(b.d) || a.ti.localeCompare(b.ti)), [clues]);
  const [pick, setPick] = useBack('ClueDesk.pick2', null);
  return { side: <>{pick ? <Answer c={{ ...pick, lo: pick.lo || pick.ti }} /> : <p>Klik op de kaart die op die van jou lijkt. Het kruisje is waar je graaft.</p>}
    <div className="cd-maps">{maps.map((c, i) => <button key={i} type="button" aria-pressed={pick === c} title={c.d} onClick={() => setPick(c)}><img src={mapImage(c)} alt={`Kaart: ${c.ti}`} loading="lazy" referrerPolicy="no-referrer" onError={hideImg} /></button>)}</div></>, map: pick?.x != null ? at(pick) : {} };
}

function Needle({ angle, onChange }) {
  const from = (e) => { const b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = b.top + b.height / 2 - e.clientY; if (Math.hypot(x, y) > 8) onChange((Math.round((Math.atan2(x, y) * 180) / Math.PI) + 360) % 360); };
  const step = (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); onChange(((angle ?? 0) + d + 360) % 360); } };
  return (
    <svg className="cd-needle" viewBox="0 0 200 200" role="slider" tabIndex={0} aria-label="Richting van de pijl op je scroll" aria-valuemin={0} aria-valuemax={359} aria-valuenow={angle ?? 0} aria-valuetext={angle == null ? 'nog niet gezet' : `${angle} graden, ${dirName(angle)}`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from(e); }} onPointerMove={(e) => { if (e.buttons) from(e); }} onKeyDown={step}>
      <circle cx="100" cy="100" r="96" />{[['N', 0], ['O', 90], ['Z', 180], ['W', 270]].map(([t, d]) => <text key={t} x={100 + Math.sin((d * Math.PI) / 180) * 78} y={108 - Math.cos((d * Math.PI) / 180) * 78} textAnchor="middle">{t}</text>)}
      <g transform={`rotate(${angle ?? 0} 100 100)`} opacity={angle == null ? 0.35 : 1}><path d="M100 34 116 104H84Z" fill="#c22a1c" /><path d="M100 160 110 104H90Z" fill="#6f5733" /></g></svg>);
}
function useCompass(clues, on) {
  const tp = useAsync(() => teleportsOf('rs3'), [on], { enabled: on });
  const lodes = useMemo(() => (tp.data?.teleports || []).filter((t) => t.kind === 'lodestone' && t.x != null).sort((a, b) => a.name.localeCompare(b.name)), [tp.data]);
  const [set, setSet] = useBack('ClueDesk.set', 'elite'), [reads, setReads] = useBack('ClueDesk.reads', [{ from: null, angle: null }]);
  const cur = reads[reads.length - 1], spots = useMemo(() => compassSpots(clues, set), [clues, set]);
  const upd = (p) => setReads((r) => r.map((x, i) => (i === r.length - 1 ? { ...x, ...p } : x)));
  const done = reads.filter((r) => r.from && r.angle != null).map((r) => ({ ...r.from, angle: r.angle }));
  const key = JSON.stringify([set, done]);
  const ranked = useMemo(() => rankCompass(spots, done), [spots, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const { fits, best } = decideCompass(ranked, done.length, COMPASS_TOL);
  // De volgende meting: dichtbij de beste kandidaat, maar vanuit een duidelijk andere hoek
  const top = fits[0], used = reads.filter((r) => r.from).map((r) => r.from);
  const other = top && !best && cur.from && cur.angle != null ? nextLodestone(lodes.filter((l) => done.every((d) => { const a = angleDiff(bearing(l, top), d.angle); return Math.min(a, 180 - a) > 30; })), top, used) || nextLodestone(lodes, top, used) : null;
  const points = useMemo(() => (best ? [spot(best)] : (done.length ? fits : spots).map((s) => ({ x: s.x, y: s.y, color: done.length ? GOLD : '#d8cfb8', size: done.length ? 13 : 8, label: s.lo || s.c }))), [key, best, spots]); // eslint-disable-line react-hooks/exhaustive-deps
  const side = <>
    {best ? <Answer c={best} head="Gevonden" /> : <p>{!done.length ? 'Zet je camera op het noorden en ga naar een lodestone. Draai de naald net zo als de pijl op je scroll.' : !fits.length ? 'Geen plek past bij deze pijlen. Klopt de lodestone, en staat je camera op het noorden?' : <><strong>Nog {fits.length} {fits.length === 1 ? 'plek' : 'plekken'}.</strong> {other ? `Meet nog een keer vanaf ${name(other)}, dan blijft er meestal één over.` : ''}</>}</p>}
    <div className="cd-comp"><Needle angle={cur.angle} onChange={(angle) => upd({ angle })} /><div>
      <label>Ik sta bij<select className="input" value={cur.from?.id || ''} onChange={(e) => { const l = lodes.find((x) => x.id === e.target.value); upd({ from: l ? { id: l.id, name: l.name, x: l.x, y: l.y } : null }); }}><option value="">{cur.from && !cur.from.id ? 'Punt op de kaart' : 'Kies een lodestone'}</option>{lodes.map((l) => <option key={l.id} value={l.id}>{name(l)}</option>)}</select></label>
      <span>{cur.angle == null ? 'Of klik op de kaart waar je staat.' : `${cur.angle}° ${dirName(cur.angle)}`}</span>
      <div className="row wrap" style={{ gap: 8 }}>{other && <button type="button" className="btn primary" onClick={() => setReads([...reads, { from: { id: other.id, name: other.name, x: other.x, y: other.y }, angle: null }])}>Volgende meting</button>}{(done.length > 0 || cur.from) && <button type="button" className="btn" onClick={() => setReads([{ from: null, angle: null }])}>Opnieuw</button>}</div></div></div>
    <div className="wst-pick" role="group" aria-label="Soort kompas">{Object.entries(COMPASS_SETS).map(([k, v]) => <button key={k} type="button" aria-pressed={k === set} onClick={() => { setSet(k); setReads([{ from: null, angle: null }]); }}>{v}</button>)}</div>
    {!best && fits.length > 0 && fits.length <= 6 && <ul className="cd-list">{fits.map((s, i) => <li key={i}><button type="button" onClick={() => navigate(mapHref({ x: s.x, y: s.y, plane: s.p || 0, mapId: s.m ?? -1, zoom: 3, label: s.lo || s.ti }))}><b>{s.lo || s.c}</b></button></li>)}</ul>}
  </>;
  return { side, map: { points, me: used.map((f) => ({ x: f.x, y: f.y, label: f.name || 'Hier sta je' })), rays: done.map((d) => ({ x: d.x, y: d.y, angle: d.angle, spread: COMPASS_TOL, color: GOLD })), onPick: best ? undefined : (x, y) => upd({ from: { x, y } }), fitKey: `c${set}${done.length}${best ? 'b' : ''}`, focus: best ? { x: best.x, y: best.y, zoom: 1 } : null } };
}
function useScan(clues) {
  const areas = useMemo(() => scanAreas(clues), [clues]);
  const [area, setArea] = useBack('ClueDesk.area', ''), [reads, setReads] = useBack('ClueDesk.reads2', []), [pos, setPos] = useBack('ClueDesk.pos', null), [paces, setPaces] = useBack('ClueDesk.paces', '');
  const a = areas.find((x) => x.area === area), left = useMemo(() => (a ? filterScan(a.spots, reads) : NONE), [a, reads]);
  const one = reads.length && left.length === 1 ? left[0] : null, n = Number(paces);
  const add = (r) => { setReads([...reads, { ...pos, ...r }]); setPos(null); setPaces(''); };
  const points = useMemo(() => (a?.spots || []).map((s) => (s === one ? spot(s) : { x: s.x, y: s.y, color: left.includes(s) ? GOLD : 'rgba(216,207,184,.4)', size: left.includes(s) ? 13 : 7, label: s.lo || s.c })), [a, left, one]);
  const side = <>
    <label>Wat staat er op je scroll?<select className="input" value={area} onChange={(e) => { setArea(e.target.value); setReads([]); setPos(null); }}><option value="">Kies het gebied</option>{areas.map((x) => <option key={x.area} value={x.area}>{x.wording} ({x.d})</option>)}</select></label>
    {a && (one ? <Answer c={one} head="Gevonden" /> : <p>{reads.length > 0 && !left.length ? 'Geen plek past meer. Haal je laatste meting weg en kijk of het punt op de kaart klopt.' : <><strong>{reads.length ? `Nog ${left.length} van de ${a.spots.length} plekken.` : `${a.spots.length} plekken.`}</strong> {pos ? 'Wat zei je orb?' : 'Klik op de kaart waar je stond toen je scande.'}</>}</p>)}
    {a && pos && !one && <form className="cd-scan" onSubmit={(e) => { e.preventDefault(); if (paces) add({ paces: n }); }}><input className="input" inputMode="numeric" value={paces} onChange={(e) => setPaces(e.target.value.replace(/\D/g, '').slice(0, 3))} aria-label="Aantal paces" placeholder="paces" /><button type="submit" className="btn primary" disabled={!paces}>Zo ver weg</button><button type="button" className="btn" disabled={!paces} title="You are too far away. Vul het bereik van je orb in." onClick={() => add({ far: true, range: n })}>Te ver, dit is mijn bereik</button><button type="button" className="btn" onClick={() => add({ here: true })}>De orb gloeit fel</button></form>}
    {reads.length > 0 && <button type="button" className="btn" onClick={() => setReads(reads.slice(0, -1))}>Laatste meting weg</button>}
    {a && !one && reads.length > 0 && left.length > 0 && left.length <= 6 && <ul className="cd-list">{left.map((s, i) => <li key={i}><b>{s.lo || s.c}</b></li>)}</ul>}
    {a && <p className="wst-small">Met meerkats reikt je orb 5 paces verder. Zegt hij "Try scanning a different level", ga dan een verdieping hoger of lager.</p>}
  </>;
  return { side, map: a ? { points, me: [...reads, ...(pos ? [pos] : [])].map((r) => ({ x: r.x, y: r.y })), rings: reads.filter((r) => r.paces).map((r) => ({ x: r.x, y: r.y, r: r.paces, color: '#fff' })), onPick: one ? undefined : (x, y) => setPos({ x, y }), mapId: a.spots[0].m ?? -1, plane: a.spots[0].p || 0, fitKey: `s${area}${one ? 'b' : ''}`, focus: one ? { x: one.x, y: one.y, zoom: 3 } : null } : {} };
}

// Strange device: klik waar je staat en kies wat hij zegt. Voor beginner-clues kent de wiki alle plekken, voor master tekent tick. de afstand
function useHot(clues, on) {
  const [reads, setReads] = useBack('ClueDesk.hot', []), [pos, setPos] = useBack('ClueDesk.hotpos', null), [master, setMaster] = useBack('ClueDesk.master', false);
  const spots = useMemo(() => clues.filter((c) => c.ty === 'hot' && c.c === 'Strange device'), [clues]), left = useMemo(() => heatFits(spots, reads), [spots, reads]), one = !master && reads.length && left.length === 1 ? left[0] : null;
  const points = useMemo(() => (master || !on ? NONE : one ? [spot(one)] : left.map((s) => ({ x: s.x, y: s.y, color: GOLD, size: 13, label: s.lo }))), [left, one, master, on]);
  const rings = useMemo(() => reads.flatMap((r) => HEAT[r.heat].slice(1).filter((n) => n > 0).map((n) => ({ x: r.x, y: r.y, r: n, color: r === reads[reads.length - 1] ? GOLD : '#ffffff' }))), [reads]);
  const side = <>
    <div className="wst-pick" role="group" aria-label="Welke clue">{[[false, 'Beginner'], [true, 'Master']].map(([v, l]) => <button key={l} type="button" aria-pressed={v === master} onClick={() => { setMaster(v); setReads([]); setPos(null); }}>{l}</button>)}</div>
    {one ? <Answer c={one} head="Gevonden" /> : <p>{pos ? 'Wat zegt je strange device?' : reads.length && !master && !left.length ? 'Geen plek past meer. Haal je laatste meting weg en kijk of het punt op de kaart klopt.' : reads.length ? (master ? 'De plek ligt tussen de twee laatste cirkels. Loop een stuk, klik op de kaart waar je staat en meet opnieuw.' : <><strong>Nog {left.length} plekken.</strong> Meet nog een keer op een andere plek.</>) : 'Klik op de kaart waar je staat en gebruik je strange device.'}</p>}
    {pos && !one && <div className="cd-heat">{HEAT.map(([n, lo, hi], i) => <button key={n} type="button" className="btn" style={{ '--h': i / 7 }} onClick={() => { setReads([...reads, { ...pos, heat: i }]); setPos(null); }}><b>{n}</b><small>{hi == null ? `${lo} tegels of meer` : `${lo} tot ${hi} tegels`}</small></button>)}</div>}
    {reads.length > 0 && <div className="row wrap" style={{ gap: 8 }}><button type="button" className="btn" onClick={() => setReads(reads.slice(0, -1))}>Laatste meting weg</button><button type="button" className="btn" onClick={() => { setReads([]); setPos(null); }}>Opnieuw</button></div>}
    {master && <p className="wst-small">Je hebt Making History nodig. Elke meting doet 3 tot 8 damage. Zodra je graaft komt er een Brassican Mage, of drie Ancient Wizards in een multicombat area. Alle plekken staan op <a href={wikiHref('Treasure Trails/Guide/Hot Cold/Master')}>de wiki</a>.</p>}
  </>;
  return { side, map: { points, me: [...reads, ...(pos ? [pos] : [])].map((r) => ({ x: r.x, y: r.y })), rings, onPick: one ? undefined : (x, y) => setPos({ x, y }), fitKey: `h${one ? 'b' : ''}`, focus: one ? { x: one.x, y: one.y, zoom: 2 } : { x: 3160, y: 3380, zoom: master ? 0 : 1 } } };
}

export default function ClueDesk({ clues }) {
  const [mode, setMode] = useBack('ClueDesk.mode', 'text'), [text, setText] = useBack('ClueDesk.text', '');
  useScene(placeScene(curGame(), 'avontuur'));
  const T = useText(clues, text, setText), M = useMaps(clues), C = useCompass(clues, mode === 'compass'), S = useScan(clues), H = useHot(clues, mode === 'hot'), old = curGame() === 'osrs';
  const v = { text: T, map: M, compass: C, scan: S, hot: H }[mode], empty = !v.map.points;
  return (
    <div className="page cd">
      <div className="cd-side"><h1>Wat staat er op je scroll?</h1>
        <textarea rows={2} value={text} onChange={(e) => { setText(e.target.value); setMode('text'); }} aria-label="Tekst van je scroll" placeholder="Typ of plak de tekst. tick. ziet zelf wat voor clue het is." />
        <div className="wst-pick" role="group" aria-label="Soort clue">{(old ? OLD_MODES : MODES).map(([k, l]) => <button key={k} type="button" aria-pressed={k === mode} onClick={() => setMode(k)}>{l}</button>)}</div>
        <div key={mode} className="cd-out" aria-live="polite">{v.side}</div></div>
      <div className="cd-map"><ClueMap bare game={curGame()} points={v.map.points || NONE} me={v.map.me || NONE} rays={v.map.rays || NONE} rings={v.map.rings || NONE} onPick={v.map.onPick} mapId={v.map.mapId ?? -1} plane={v.map.plane || 0} fitKey={empty ? 'leeg' : v.map.fitKey} focus={empty ? { x: old ? 3100 : 3000, y: 3320, zoom: 0 } : v.map.focus} /></div>
      <p className="wst-small cd-src">{clues.length.toLocaleString('nl-NL')} clue-stappen van de {old ? 'Old School RuneScape Wiki' : 'RuneScape Wiki'}.</p>
    </div>
  );
}
