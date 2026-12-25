// Comp cape (RS3, nieuw ontwerp): wat je nog mist voor je grote doel, bosses waar je bijna bent, en je boss pets.
// Ben je nog lang niet zover, dan staat hier de dichtstbijzijnde set taken die ervoor meetelt.
import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useAch } from '../../lib/useAch.js';
import { useBosses } from '../../lib/useBosses.js';
import { capeGoals, mainGoal, nearKills, petShelf, cleanText } from '../../lib/cape.js';
import { capeArt, petArt, setReward } from '../../lib/capeart.js';
import { capeTip } from '../../lib/capetips.js';
import { AREA } from '../../lib/areas.js';
import { bossName } from '../../lib/bosses.js';
import { RS3_BOSSES } from '../../../../server/shared/rs3bosses.js';
import { useScene } from '../../lib/scene.js';
import { bossScene, skillScene, questScene } from '../../lib/world.js';
import { SKILL_PLACES } from '../../lib/places.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl } from '../../lib/format.js';
import { useAskClaude } from '../../lib/askClaude.js';
import { AskButton } from '../AskClaude.jsx';
import ShowOnMap from '../ShowOnMap.jsx';
import { SkillIcon, ErrorBox, Skel } from '../ui.jsx';

const f = (n) => wikiFile('rs3', n);
const BOSS = Object.fromEntries(RS3_BOSSES.map((b) => [b.key, b]));
const nameOf = (k) => (BOSS[k] ? bossName(BOSS[k]) : '');
const gone = (e) => { e.currentTarget.style.display = 'none'; };
const FIG = { trim: 'Completionist cape (t) detail.png', comp: 'Completionist cape detail.png' };
const WHERE = { cape: 'Max Guild.png' };
const need = (r) => (r.t === 's' ? `${r.n} ${r.l}` : r.t === 'q' ? r.n : r.t === 'o' ? r.alts.map(need).join(' of ') : r.n);

export default function Cape() {
  const { rsn, player, questMap, rs3log, goals, update, toast } = useApp();
  const { judged, data, toggle, synced } = useAch();
  const bosses = useBosses(!!rsn);
  const st = Object.values(questMap || {}), allQuests = st.length > 250 && st.every((s) => s === 'done');
  const all = useMemo(() => (judged ? capeGoals(judged, { allQuests }) : null), [judged, allQuests]);
  const kills = useMemo(() => Object.fromEntries((bosses.plan?.list || []).map((x) => [x.b.key, x.kills || 0])), [bosses.plan]);
  const near = useMemo(() => (judged ? nearKills(judged, kills) : []), [judged, kills]);
  const coll = rs3log?.[acctKey('rs3', rsn)]?.coll;
  const shelf = useMemo(() => (judged ? petShelf(judged, kills, new Set((coll || []).map((x) => x.replace(/^[^:]*:/, '').replace(/ \(pet\)$/, '').toLowerCase()))) : null), [judged, kills, coll]);

  const [pick, setPick] = useState(null), [sel, setSel] = useState(null), [more, setMore] = useState(false), [every, setEvery] = useState(false), [won, setWon] = useState({});
  const main = all && mainGoal(all), list = all ? [...(main && !all.sets.slice(0, 4).includes(main) ? [main] : []), ...[all.trim, all.comp].filter((g) => g.total && g !== main), ...all.sets.slice(0, 4)] : [];
  const g = list.find((x) => x.id === pick) || main || list[0] || null, A = g?.area ? AREA[g.area] || [g.area, null, null] : null;
  // Wat je net afvinkte blijft staan, zodat je het terug kunt zetten
  const items = g ? [...g.left, ...g.items.filter((a) => a.isDone && won[a.n])] : [], a = items.find((x) => x.n === sel) || null;
  const c = A && SKILL_PLACES[A[2]] ? skillScene(A[2]) : { ...questScene('cape', f(WHERE.cape)), accent: '#ffb65c', ground: '#150a18' };
  useScene({ ...c, key: `cape:${g?.area || 'cape'}`, img: f(A?.[1] || WHERE.cape), remote: true, name: null, fig: null });

  const fig = g ? FIG[g.id] || (setReward(g.area, g.tier) ? `${setReward(g.area, g.tier)} detail.png` : null) : null;
  const part = g?.total ? g.done / g.total : 0, title = g?.kind === 'set' ? A[0].replace(/^(de|het) /, '') : null;
  useAskClaude(() => ({
    pagina: 'cape', titel: 'Comp cape', vragen: g ? [`Wat kan ik het beste eerst doen voor ${g.name}?`, 'Welke van deze achievements kan ik mooi combineren?'] : [],
    context: g ? { Game: 'RS3', Doel: g.name, Gehaald: `${g.done} van ${g.total}` } : {}, data: g ? g.left.slice(0, 40).map((x) => `${x.n}: ${cleanText(x.d)}`) : [], tools: ['rs3_achievements'],
  }));
  const goalName = a && `Achievement: ${a.n}`, inGoals = a && (goals || []).some((x) => x.game === 'rs3' && x.type === 'plan' && x.title === goalName && !x.doneAt);
  const addGoal = () => { update('goals', (l) => [...(l || []), { id: Date.now().toString(36), type: 'plan', game: 'rs3', title: goalName, steps: [...a.rq.filter((r) => r.t === 's' && r.ok === false).map((r) => ({ text: `${r.n} naar ${r.l}`, skill: r.n, level: r.l })), { text: capeTip(a.id) || cleanText(a.d) }], createdAt: Date.now() }]); toast(`${a.n} staat bij je Goals`, 'ok'); };
  const check = (x) => { toggle(x.n); setWon((w) => ({ ...w, [x.n]: !w[x.n] })); };

  if (data.error) return <div className="page"><div className="card"><ErrorBox error={data.error} onRetry={data.reload} /></div></div>;
  if (!all) return <div className="page cp"><div className="cp-top" aria-busy="true"><Skel h={320} /></div><Skel h={300} /></div>;
  const open = a?.rq.filter((r) => r.ok === false) || [], art = a && capeArt(a.id);
  return (
    <div className="page cp">
      <section className="cp-top">
        <div key={a?.n || g?.id || 'klaar'}>{a ? <>
          <h1 className={a.n.length > 24 ? 'lang' : ''}>{a.n.replace(/&#39;/g, "'")}</h1>
          <p>{capeTip(a.id) || cleanText(a.d)}</p>
          {open.length > 0 && <p className="cp-need">Je mist nog {open.map(need).join(', ')}.</p>}
          <div className="row wrap" style={{ gap: 10 }}>
            {!a.synced && <button type="button" className="btn primary" aria-pressed={a.isDone} onClick={() => check(a)}>{a.isDone ? 'Toch nog niet' : 'Deze heb ik al'}</button>}
            <a className={`btn ${a.synced ? 'primary' : ''}`} href={href('wiki', a.p || a.n)}>Open de guide</a>
            <button type="button" className="btn" onClick={addGoal} disabled={inGoals}>{inGoals ? 'Staat bij je goals' : 'Zet bij mijn goals'}</button>
            <button type="button" className="btn" onClick={() => setSel(null)}>Terug</button>
          </div></>
          : !g && !all.comp.total ? <><h1>Comp cape</h1><p>De eisen konden niet worden geladen. Probeer het later nog eens.</p></> : !main && !pick ? <><h1>Je hebt alles</h1><p>De trimmed completionist cape is van jou. Komt er een nieuwe eis bij, dan staat hij hier.</p></>
            : <><b className="cp-n">{g.left.length || '✓'}</b>
              <h1>{!g.left.length ? `${g.name} is klaar` : g.id === 'trim' ? `${g.left.length === 1 ? 'achievement' : 'achievements'} tot je trimmed cape` : g.id === 'comp' ? `${g.left.length === 1 ? 'achievement' : 'achievements'} tot je comp cape` : `${g.left.length === 1 ? 'klusje' : 'klusjes'} tot ${title} ${g.name.split(' ').pop()}`}</h1>
              <p>{g.id === 'trim' && !all.comp.left.length ? `${g.done} van de ${g.total} heb je al. De gewone completionist cape is helemaal rond.` : g.kind === 'set' ? `${g.done ? `${g.done} van de ${g.total} heb je al. ` : ''}${g.ready ? `${g.ready === g.left.length ? 'Ze kunnen allemaal' : `${g.ready} ${g.ready === 1 ? 'kan' : 'kunnen'}`} nu, en ze tellen mee voor je comp cape.` : 'Hier mist nog een level of quest voor. Ze tellen mee voor je comp cape.'}` : `${g.done} van de ${g.total} heb je al${g.ready ? `, en ${g.ready} ${g.ready === 1 ? 'kan' : 'kunnen'} nu` : ''}.`}</p>
              <div className="row wrap" style={{ gap: 10 }}>{A && <ShowOnMap page={A[3] || g.area} label={title} className="btn primary">Laat zien op de map</ShowOnMap>}<AskButton label="Vraag AI" ask={null} /></div></>}
        </div>
        <div className="cp-fig" key={`f${a?.n || g?.id}`}>{a ? <>{art && <img className={`los ${art.photo ? 'foto' : ''}`} src={f(art.file)} alt="" referrerPolicy="no-referrer" onError={gone} />}</> : fig && <><img className="grijs" src={f(fig)} alt="" referrerPolicy="no-referrer" onError={gone} /><img src={f(fig)} alt={`${g.name}, voor ${Math.round(part * 100)}% ingekleurd`} style={{ clipPath: `inset(${(1 - part) * 100}% 0 0 0)` }} referrerPolicy="no-referrer" onError={gone} /></>}</div>
      </section>

      {list.length > 1 && <div className="wst-pick" role="group" aria-label="Waar werk je aan">{list.map((x) => <button key={x.id} type="button" aria-pressed={x === g} onClick={() => { setPick(x.id); setSel(null); setMore(false); }}>{x.id === 'trim' ? 'Trimmed cape' : x.id === 'comp' ? 'Comp cape' : x.name} <small>{x.done}/{x.total}</small></button>)}</div>}
      {!synced && <p className="wst-small">tick. kan je achievements niet zien. Vink af wat je al hebt, of gebruik WikiSync in de RS3-client: dan gaat het vanzelf.</p>}

      {items.length > 0 && <ul className={`cp-tiles ${g.kind}`}>{items.slice(0, more ? 999 : 15).map((x) => { const w = capeArt(x.id), s = x.rq.find((r) => r.t === 's'); return (
        <li key={x.n}><button type="button" className={`${x.isDone ? 'done' : x.status}`} aria-pressed={x.n === sel} onClick={() => { const on = x.n !== sel; setSel(on ? x.n : null); if (on) window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
          {w ? <img className={w.photo ? 'foto' : ''} src={f(w.file)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={gone} /> : s ? <SkillIcon skill={s.n} size={g.kind === 'set' ? 44 : 74} /> : null}
          <span>{x.n.replace(/&#39;/g, "'")}{x.isDone ? <small>Gehaald</small> : x.status === 'locked' ? <small>Mist {need(x.rq.find((r) => r.ok === false))}</small> : g.kind === 'set' ? <small>{cleanText(x.d)}</small> : null}</span></button></li>); })}</ul>}
      {items.length > 15 && <div><button type="button" className="btn" onClick={() => setMore(!more)}>{more ? 'Toon minder' : `Toon alle ${items.length}`}</button></div>}

      {near.length > 0 && <section className="cp-sec"><h2>Bosses waar je bijna bent</h2><p>Zoveel kills heb je hoogstens nog nodig voor de volgende achievement.</p>
        <ul className="cp-near">{near.map((x) => <li key={x.key}><a href={href('bosses', x.key)}><img src={bossScene(x.key).img} alt="" className="plek" loading="lazy" onError={gone} /><img src={bossScene(x.key).fig} alt="" className="wie" loading="lazy" onError={gone} /><b>{x.left}</b><span>{x.left === 1 ? 'kill' : 'kills'} tot {x.to} keer {nameOf(x.key)}{x.hard ? ' in hard mode' : ''}{x.solo ? ', solo' : ''}</span></a></li>)}</ul></section>}

      {shelf?.total > 0 && <section className="cp-sec"><h2>{shelf.got ? `${shelf.got} van de ${shelf.total} boss pets` : `${shelf.total} boss pets om te vinden`}</h2>
        {shelf.missing.length > 0 && <p>{Object.values(kills).some((k) => k > 1) ? 'Bosses die je het vaakst versloeg staan vooraan.' : 'Elke pet komt van zijn eigen boss.'}</p>}
        <ul className="cp-pets">{shelf.missing.slice(0, every ? 99 : 8).map((p) => { const im = petArt(p.n); return <li key={p.n}><a href={p.key ? href('bosses', p.key) : href('wiki', p.n)}>{im && <img src={f(im)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={gone} />}<b>{p.n}</b><small>{nameOf(p.key)}</small></a></li>; })}</ul>
        {shelf.missing.length > 8 && <button type="button" className="btn" onClick={() => setEvery(!every)}>{every ? 'Toon minder' : `Alle ${nl(shelf.missing.length)} die je nog mist`}</button>}</section>}
    </div>
  );
}
