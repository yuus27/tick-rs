// Achievements (RS3, nieuw ontwerp): kies een plek en doe een rondje. Eronder wat je na een paar levels kunt.
import { useMemo, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { areaRounds, almostAch } from '../../lib/unlocks.js';
import { useScene } from '../../lib/scene.js';
import { skillScene, placeScene } from '../../lib/world.js';
import { SKILL_PLACES } from '../../lib/places.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl } from '../../lib/format.js';
import ShowOnMap from '../ShowOnMap.jsx';
import { fallImg } from './GoalWall.jsx';

// [naam op de pagina, foto van de wiki, skill waarvan de kleuren passen, pagina voor de kaart]
const AREA = {
  Lumbridge: ['Lumbridge', 'Lumbridge.png', 'Woodcutting'], Falador: ['Falador', 'Falador.png', 'Construction'], Varrock: ['Varrock', 'Varrock.png', 'Crafting'], Underworld: ['de City of Um', 'City of Um.png', 'Necromancy', 'City of Um'], Karamja: ['Karamja', 'Karamja.png', 'Farming'], Morytania: ['Morytania', 'Port Phasmatys.png', 'Slayer', 'Canifis'],
  Ardougne: ['Ardougne', 'East Ardougne.png', 'Thieving', 'East Ardougne'], "Seers' Village": ["Seers' Village", "Seers' Village.png", 'Fletching'], Fremennik: ['het Fremennik-gebied', 'Fremennik Province.png', 'Fishing', 'Rellekka'], Desert: ['de woestijn', 'Kharidian Desert.png', 'Archaeology', 'Al Kharid'], Daemonheim: ['Daemonheim', 'Daemonheim entrance.png', 'Dungeoneering'], Wilderness: ['de Wilderness', 'Wilderness.png', 'Attack'], Tirannwn: ['Tirannwn', 'Prifddinas.png', 'Magic', 'Prifddinas'], Havenhythe: ['Havenhythe', 'Havenhythe.png', 'Hunter'],
};
const HOME = { Necromancy: 'Underworld', Dungeoneering: 'Daemonheim' };
const cap = (s) => s.replace(/^(de|het) /, '').replace(/^./, (c) => c.toUpperCase());

export default function AchRound({ judged, totals, toggle, synced, children }) {
  const { sessions } = useApp();
  const rounds = useMemo(() => areaRounds(judged), [judged]), near = useMemo(() => almostAch(judged), [judged]);
  // Train je al ergens waar taken liggen, dan begint de pagina daar
  const busy = (sessions?.history || []).filter((h) => h.game === 'rs3').slice().sort((a, b) => b.end - a.end)[0]?.skills?.slice().sort((a, b) => b.xp - a.xp)[0]?.skill;
  const [sel, setSel] = useState(null), [more, setMore] = useState(false), [every, setEvery] = useState(false), [won, setWon] = useState({});
  const order = useMemo(() => { const h = rounds.find((r) => r.area === HOME[busy]); return h ? [h, ...rounds.filter((r) => r !== h)] : rounds; }, [rounds, busy]);
  const area = sel || order[0]?.area, r = rounds.find((x) => x.area === area), A = AREA[area] || [area, null, null];
  const colors = SKILL_PLACES[A[2]], src = A[1] ? wikiFile('rs3', A[1]) : null;
  useScene(src ? { ...(colors ? skillScene(A[2]) : placeScene('rs3', 'avontuur')), key: `plek:${A[1]}`, img: src, remote: true, name: null } : placeScene('rs3', 'avontuur'));
  // Wat je net afvinkte blijft staan, zodat je het kunt terugzetten
  const kept = Object.values(won).filter((a) => a.area === area), tasks = [...(r?.tasks || []), ...kept.filter((a) => !r?.tasks.some((t) => t.n === a.n))].sort((a, b) => a.tier - b.tier || b.sure - a.sure || a.n.localeCompare(b.n));
  const n = r?.tasks.length || 0, got = kept.reduce((s, a) => s + a.rs, 0), limit = more ? tasks.length : 12;
  const check = (a) => { toggle(a.n); setWon((w) => { const x = { ...w }; if (x[a.n]) delete x[a.n]; else x[a.n] = { ...a, area }; return x; }); };
  if (!area) return <div className="page ar"><header className="nx-hd"><h1>{totals.done ? 'Geen klusjes meer op de kaart' : 'Je achievements'}</h1><p>{nl(totals.done)} van de {nl(totals.total)} gehaald.</p></header>{children}</div>;
  return (
    <div className="page ar">
      <header className="nx-hd ar-hd"><h1>{n ? `${n} ${n === 1 ? 'klusje' : 'klusjes'} in ${A[0]}` : `${cap(A[0])} is leeg`}</h1><p>{got ? `Je hebt er net ${got} RuneScore bij.` : n ? `Hier voldoe je al aan de eisen. Samen goed voor ${nl(r.rs)} RuneScore.` : 'Kies een andere plek.'}</p></header>
      <div className="ar-row" role="group" aria-label="Plek">{[...order, ...(r ? [] : [{ area, tasks: [] }])].map((x) => { const i = AREA[x.area] || [x.area]; return <button key={x.area} type="button" aria-pressed={x.area === area} onClick={() => { setSel(x.area); setMore(false); }}><img src={i[1] ? wikiFile('rs3', i[1]) : '/api/art/rs3-avontuur'} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallImg} /><b>{cap(i[0])}</b><span>{x.tasks.length} te doen</span></button>; })}</div>
      <ul className="ar-list">{tasks.slice(0, limit).map((a) => <li key={a.n}><label><input type="checkbox" checked={!!won[a.n]} onChange={() => check(a)} /><div><b>{a.n.replace(/&#39;/g, "'")}</b><span>{(a.d || '').replace(/&#39;/g, "'").replace(/ \(X\/\d+\)\.?$/, '')}</span></div><em title="RuneScore">{a.rs}</em></label></li>)}</ul>
      <div className="row wrap" style={{ gap: 10 }}>{tasks.length > 12 && <button type="button" className="btn primary" onClick={() => setMore(!more)}>{more ? 'Toon minder' : `Toon alle ${tasks.length}`}</button>}<ShowOnMap page={A[3] || area} label={cap(A[0])} className="btn">Toon op de kaart</ShowOnMap><button type="button" className="btn" aria-expanded={every} onClick={() => setEvery(!every)}>{every ? 'Verberg de hele lijst' : `Alle ${nl(totals.total)} achievements`}</button></div>
      {every && children}
      {near.length > 0 && <section className="col" style={{ gap: 14 }}><h2 className="h">{near.every((a) => a.need - a.have === 1) ? 'Eén level verder' : 'Een paar levels verder'}</h2><ul className="ar-near">{near.map((a) => <li key={a.n}><a href={href('wiki', a.p || a.n)}><img src={skillScene(a.skill)?.img} alt="" loading="lazy" onError={fallImg} /><em>{a.skill} {a.need}, je hebt {a.have}</em><b>{a.n.replace(/&#39;/g, "'")}</b><span>{(a.d || '').replace(/&#39;/g, "'")}</span></a></li>)}</ul></section>}
      <p className="wst-small">Je hebt er {nl(totals.done)} gehaald, goed voor {nl(totals.rsDone)} RuneScore. {synced ? 'Wat WikiSync doorgeeft vinkt tick. zelf af.' : 'Jagex geeft je achievements niet door. Vink ze zelf af, of gebruik WikiSync in de RS3-client.'} De eisen komen van de wiki en zijn niet altijd compleet.</p>
    </div>
  );
}
