// Eerste start (nieuw ontwerp): kies je game, vul je naam in, en je ziet meteen wat tick. van je weet en waar je begint.
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { playerApi, useAsync } from '../../lib/api.js';
import { rs3Data } from '../../lib/rs3cost.js';
import { questPlanFor } from '../../lib/rs3plans.js';
import { questTime } from '../../lib/hall.js';
import { GAMES } from '../../lib/games.js';
import { rs3Combat, osrsCombat } from '../../lib/xp.js';
import { wikiFile } from '../../lib/theme.js';
import { nl } from '../../lib/format.js';
import QuickDone from './QuickDone.jsx';
import { fallImg } from './GoalWall.jsx';

const PICK = [['rs3', 'RuneScape 3', '/api/art/rs3-avontuur'], ['osrs', 'Old School', '/api/art/osrs-avontuur'], ['both', 'Allebei', '/api/art/rs3-vandaag-start']];

export default function Welcome() {
  const { settings, update } = useApp();
  // Alleen bij de allereerste start openen; daarna blijft het scherm staan tot je zelf klaar bent
  const [open] = useState(() => !(settings.welcomed || settings.osrsName || settings.rs3Name)), [closed, setClosed] = useState(false);
  const [pick, setPick] = useState(null), [names, setNames] = useState({ rs3: '', osrs: '' }), [state, setState] = useState(null), [marks, setMarks] = useState({}), [mark, setMark] = useState(false);
  const games = pick === 'both' ? ['rs3', 'osrs'] : pick ? [pick] : [], game = games[0];
  const p = state?.data, need = !!p && game === 'rs3';
  const qs = useAsync(() => rs3Data('quests'), [need], { enabled: need });
  const plan = useMemo(() => (need && qs.data && (p.quests || Object.keys(marks).length) ? questPlanFor({ player: p, questMap: p.quests || marks, quests: qs.data.quests }) : null), [need, qs.data, p, marks]);
  useEffect(() => { if (!open || closed) return undefined; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, [open, closed]);
  if (!open || closed) return null;

  const finish = (to = '') => {
    const nm = Object.fromEntries(games.map((g) => [g, names[g].trim()]));
    update('settings', (s) => ({ ...s, welcomed: true, ...(game ? { game } : {}), ...(nm.rs3 ? { rs3Name: nm.rs3 } : {}), ...(nm.osrs ? { osrsName: nm.osrs } : {}) }));
    if (nm.rs3 && Object.keys(marks).length) update('quests', (q) => ({ ...(q || {}), [`rs3:${nm.rs3.toLowerCase()}`]: { ...(q?.[`rs3:${nm.rs3.toLowerCase()}`] || {}), ...marks } }));
    window.location.hash = to || '#/'; setClosed(true);
  };
  const search = async (e) => {
    e.preventDefault();
    if (!names[game].trim()) return;
    setState({ busy: true });
    try { setState({ data: await playerApi(game, names[game].trim()) }); } catch (err) { setState({ error: err }); }
  };
  const lv = Object.fromEntries((p?.skills || []).map((s) => [s.name, s.level])), top = [...(p?.skills || [])].filter((s) => s.name !== 'Overall').sort((a, b) => b.level - a.level || b.xp - a.xp)[0];
  const st = p?.quests ? Object.values(p.quests) : null, q1 = plan?.route[0], n = names[game]?.trim(), j = q1?.jumps.find((x) => x.to > x.from);
  const sh = !p ? null : q1 ? { im: q1.im ? wikiFile('rs3', q1.im) : null, h: `Begin met ${q1.n}`, t: `${questTime(q1.len)}${j ? `, en je gaat van ${j.skill} ${j.from} naar ${j.to}` : ''}.`, b: 'Laat de stappen zien', to: `#/quests/${encodeURIComponent(q1.n)}` }
    : { im: null, h: 'Kijk wat je nu kunt doen', t: 'tick. kiest iets dat past bij je levels en de tijd die je hebt.', b: 'Wat zal ik doen?', to: '#/play' };
  return (
    <div className="wl" role="dialog" aria-modal="true" aria-labelledby="wl-t">
      <img className="wl-bg" src={game === 'osrs' ? '/api/art/osrs-avontuur' : wikiFile('rs3', 'Lumbridge.png')} alt="" referrerPolicy="no-referrer" onError={fallImg} />
      <div className="wl-in">
        <span className="v3-brand">tick.</span>
        {!pick ? <div key="spel"><h1 id="wl-t">Welk RuneScape speel jij?</h1>
          <ul className="wl-pick">{PICK.map(([k, l, im]) => <li key={k}><button type="button" onClick={() => setPick(k)}><img src={im} alt="" onError={fallImg} /><span>{l}</span></button></li>)}</ul>
          <button type="button" className="wl-skip" onClick={() => finish()}>Overslaan</button></div>
          : !p ? <div key="naam"><h1 id="wl-t">Hoe heet je in de game?</h1><p>Meer heeft tick. niet nodig. Je hoeft nergens in te loggen.</p>
            <form onSubmit={search}>{games.map((g, i) => <label key={g}>{games.length > 1 && <span>{GAMES[g].label}</span>}<input autoFocus={!i} maxLength={12} autoComplete="off" spellCheck={false} aria-label={`Je naam in ${GAMES[g].label}`} value={names[g]} onChange={(e) => { setNames((x) => ({ ...x, [g]: e.target.value })); setState(null); }} /></label>)}
              <button type="submit" className="btn primary" disabled={!names[game].trim() || state?.busy}>{state?.busy ? 'Even zoeken' : 'Zoek mijn account'}</button></form>
            <div role="status">{state?.error && <p className="wl-err">{state.error.status === 404 ? `${n} staat niet in de hiscores. Kijk of je naam klopt. Nieuwe accounts staan er pas in als een skill hoog genoeg is.` : 'De hiscores antwoorden nu niet. Probeer het zo nog eens, of ga alvast verder.'}</p>}</div>
            <div className="row wrap" style={{ gap: 18 }}><button type="button" className="wl-skip" onClick={() => { setPick(null); setState(null); }}>Andere game</button><button type="button" className="wl-skip" onClick={() => finish()}>{state?.error ? 'Ga toch verder' : 'Later invullen'}</button></div></div>
            : <div key="klaar"><h1 id="wl-t">{st || game === 'osrs' ? `Hoi ${n}` : `Hoi ${n}, bijna alles is er`}</h1>
              <ul className="wl-got">
                <li><i aria-hidden="true">✓</i><span>Je levels: combat {game === 'rs3' ? rs3Combat(lv) : osrsCombat(lv)}{top ? `, met ${top.name} ${top.level} als hoogste` : ''}</span></li>
                {st ? <li><i aria-hidden="true">✓</i><span>Je quests: {nl(st.filter((x) => x === 'done').length)} gedaan{plan ? `, en ${nl(plan.ready)} die je nu kunt doen` : ''}</span></li>
                  : Object.keys(marks).length ? <li><i aria-hidden="true">✓</i><span>Je quests: {nl(Object.keys(marks).length)} afgevinkt{plan ? `, en ${nl(plan.ready)} die je nu kunt doen` : ''}</span></li>
                  : <li className="mis"><i aria-hidden="true">!</i><span>Je quests kan tick. niet zien<small>{game === 'rs3' ? 'Waarschijnlijk staat je profiel op privé. Zet het op openbaar bij RuneScape, of vink zelf af wat je al hebt gedaan. De rest werkt gewoon.' : 'Zet de plugin WikiSync aan in RuneLite, dan komen ze vanzelf. De rest werkt gewoon.'}</small></span></li>}
                {p.achIds?.length > 0 && <li><i aria-hidden="true">✓</i><span>Je achievements: {nl(p.achIds.length)} gehaald</span></li>}
                {games[1] && names[games[1]].trim() && <li><i aria-hidden="true">✓</i><span>{names[games[1]].trim()} voor {GAMES[games[1]].label}</span></li>}
              </ul>
              {mark && qs.data ? <QuickDone quests={qs.data.quests} questMap={marks} onDone={(l) => setMarks((m) => ({ ...m, ...Object.fromEntries(l.map((x) => [x, 'done'])) }))} />
                : !st && game === 'rs3' && !Object.keys(marks).length ? <div className="wl-next"><img src={wikiFile('rs3', 'Max Guild.png')} alt="" referrerPolicy="no-referrer" onError={fallImg} /><h2>Vink je quests af</h2><p>Kies een zware quest die je hebt gedaan. Alles wat ervoor kwam, zet tick. mee op gedaan.</p><button type="button" className="btn primary" disabled={!qs.data} onClick={() => setMark(true)}>Begin met afvinken</button></div>
                  : <div className="wl-next">{sh.im && <img src={sh.im} alt="" referrerPolicy="no-referrer" onError={fallImg} />}<h2>{sh.h}</h2><p>{sh.t}</p><button type="button" className="btn primary" onClick={() => finish(sh.to)}>{sh.b}</button></div>}
              <div className="row wrap" style={{ gap: 18 }}>{mark && <button type="button" className="btn primary" onClick={() => setMark(false)}>Klaar met afvinken</button>}<button type="button" className="wl-skip" onClick={() => finish()}>Naar Overview</button><button type="button" className="wl-skip" onClick={() => setState(null)}>Dit ben ik niet</button></div></div>}
      </div>
    </div>
  );
}
