// Archaeology (RS3, nieuw ontwerp): kies een dig site, zie wat je daar opgraaft en restaureert, en maak je collecties af.
import { useBack } from '../../lib/scroll.js';
import { useMemo } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { usePriceBook } from '../../lib/pricebook.js';
import { rs3Data, recipeCost } from '../../lib/rs3cost.js';
import { restoreMap, collectionsFor, digSites, digAt } from '../../lib/rs3arch.js';
import { useScene } from '../../lib/scene.js';
import { skillScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl, short } from '../../lib/format.js';
import ShowOnMap from '../ShowOnMap.jsx';
import { ErrorBox, Skel } from '../ui.jsx';
import { fallImg } from './GoalWall.jsx';

const PIC = { 'Infernal Source': 'Infernal Source', Everlight: 'Everlight', Moonrise: 'Moonrise Dig Site', Senntisten: 'Senntisten - Colosseum excavation site', 'Stormguard Citadel': 'Stormguard Citadel', Daemonheim: 'Daemonheim Dig Site', Warforge: 'Warforge crucible area', Orthen: 'Orthen Dig Site - Anachronia base camp' };
const pic = (n) => wikiFile('rs3', `${PIC[n] || n}.png`);
const icon = (n) => wikiFile('rs3', `${n} detail.png`);
// Geen groot plaatje: dan het icoon, en anders niets
const small = (n) => (e) => { const i = e.currentTarget; if (i.dataset.f) i.style.visibility = 'hidden'; else { i.dataset.f = '1'; i.src = wikiFile('rs3', `${n}.png`); } };
const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const list = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l.at(-1)}` : l[0] || '');

export default function ArchDesk() {
  const { levels, rsn, rs3log, update } = useApp();
  const arch = useAsync(() => rs3Data('arch'), []), rec = useAsync(() => rs3Data('recipes'), []), book = usePriceBook('rs3');
  const lvl = levels?.Archaeology || 1, key = acctKey('rs3', rsn);
  const have = useMemo(() => new Set(rs3log?.[key]?.arch || []), [rs3log, key]);
  const toggle = (a) => update('rs3log', (all) => { const c = new Set(all?.[key]?.arch || []); if (c.has(a)) c.delete(a); else c.add(a); return { ...(all || {}), [key]: { ...((all || {})[key] || {}), arch: [...c] } }; });
  const restore = useMemo(() => (rec.data ? restoreMap(rec.data.recipes, (r) => (book.data ? recipeCost(r, book.data) : { cost: 0, missing: [] })) : null), [rec.data, book.data]);
  const sites = useMemo(() => (arch.data ? digSites(arch.data, restore) : []), [arch.data, restore]);
  const colls = useMemo(() => (arch.data ? collectionsFor(arch.data.collections, have, restore, lvl) : []), [arch.data, have, restore, lvl]);
  const [pick, setPick] = useBack('ArchDesk.pick', null), [sel, setSel] = useBack('ArchDesk.sel', null), [every, setEvery] = useBack('ArchDesk.every', false);
  const site = sites.find((s) => s.n === pick) || sites.filter((s) => s.l <= lvl).at(-1) || sites[0] || null;
  useScene({ ...skillScene('Archaeology'), key: `dig:${site?.n || ''}`, ...(site ? { img: pic(site.n), remote: true } : {}), name: null, fig: null });

  if (arch.error) return <div className="page"><div className="card"><ErrorBox error={arch.error} onRetry={arch.reload} /></div></div>;
  if (!site) return <div className="page ad" aria-busy="true"><Skel h={330} /><Skel h={150} /><Skel h={220} /></div>;
  const open = site.l <= lvl, dig = open ? digAt(site, lvl) : null;
  const shelf = site.art.filter((a) => a.l <= lvl).slice(0, 8), a = shelf.find((x) => x.n === sel) || shelf[0] || null, r = a && restore?.[a.n];
  const wants = a ? colls.filter((c) => c.a.includes(a.n) && !c.done) : [];
  const todo = colls.filter((c) => !c.done && (every || c.reach)), done = colls.filter((c) => c.done).length;
  const soon = site.art.filter((x) => x.l > lvl)[0] && [...site.art].filter((x) => x.l > lvl).sort((x, y) => x.l - y.l)[0];
  return (
    <div className="page ad">
      <section className="ad-top"><div key={site.n}><h1>{site.n}</h1>
        <p>{!open ? `Je bent Archaeology ${lvl}. Nog ${site.l - lvl} ${site.l - lvl === 1 ? 'level' : 'levels'}, dan gaat deze dig site open.` : dig ? `Graaf hier bij ${lc(dig.n)}: dat is de zwaarste plek die je aankunt.${dig.art.length ? ` Je vindt er ${list(dig.art.slice(0, 3).map((x) => lc(x.replace(/ \(damaged\)$/, ''))))}.` : ''}` : 'Hier kun je op jouw level terecht.'}{open && soon ? ` Op level ${soon.l} komt ${lc(soon.n)} erbij.` : ''}</p>
        <div className="row wrap" style={{ gap: 10 }}>{open && <ShowOnMap page={dig?.n || site.page} label={dig?.n || site.n} className="btn primary">Laat zien op de map</ShowOnMap>}<a className="btn" href={href('wiki', site.page)}>Open de guide</a></div></div></section>
      <ul className="ad-gates">{sites.map((s) => <li key={s.n}><button type="button" className={s.l > lvl ? 'dicht' : ''} aria-pressed={s === site} onClick={() => { setPick(s.n); setSel(null); }}><img src={pic(s.n)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallImg} /><span>{s.n}<small>{s.l > lvl ? `vanaf level ${s.l}` : 'open'}</small></span></button></li>)}</ul>

      {a && <section className="cp-sec"><h2>Kun je hier nu restaureren</h2>
        <div className="ad-tbl"><ul>{shelf.map((x) => <li key={x.n}><button type="button" aria-pressed={x === a} aria-label={`${x.n}${have.has(x.n) ? ', heb je al' : ''}`} title={x.n} className={have.has(x.n) ? 'heb' : ''} onClick={() => setSel(x.n)}><img src={icon(x.n)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={small(x.n)} /></button></li>)}</ul>
          <div key={a.n} className="ad-art"><h3>{a.n}</h3>
            <p>Level {a.l}, {nl(Math.round(r?.x || 0))} XP. {r?.missing?.length ? 'Niet al het materiaal is te koop.' : r?.cost ? `Zelf opgraven is gratis, kopen kost ongeveer ${short(r.cost)} gp.` : ''}</p>
            <ul>{(r?.mats || []).map(([n, q]) => <li key={n}><a href={href('wiki', n)}>{n}</a><b>{q}</b></li>)}</ul>
            {wants.length > 0 && <p className="wst-small">Nodig voor {list(wants.slice(0, 3).map((c) => c.n))}{wants.length > 3 ? ` en nog ${wants.length - 3}` : ''}.</p>}
            <button type="button" className="btn" aria-pressed={have.has(a.n)} onClick={() => toggle(a.n)}>{have.has(a.n) ? 'Heb ik toch niet' : 'Deze heb ik'}</button></div></div></section>}

      <section className="cp-sec"><h2>{todo.length ? `${todo.length} ${todo.length === 1 ? 'collectie' : 'collecties'} ${every ? 'te gaan' : 'binnen je level'}` : done ? 'Al je collecties zijn compleet' : 'Je collecties'}</h2><p>Klik op een artefact als je het hebt.{done ? ` ${done} ${done === 1 ? 'collectie is' : 'collecties zijn'} al compleet.` : ''}</p>
        <ul className="ad-col">{todo.slice(0, every ? 99 : 6).map((c) => <li key={c.n}><b>{c.n}</b><span>{c.a.length - c.missing.length} van de {c.a.length}{c.reach ? '' : `, vanaf level ${c.l}`}{c.rw.length ? `. Je krijgt ${c.rw[0].replace(/^A /, 'een ').replace(/^een random/, 'een willekeurige')}` : c.ch ? `. Goed voor ${nl(c.ch)} chronotes` : ''}</span>
          <div>{c.a.map((x) => <button key={x} type="button" aria-pressed={have.has(x)} aria-label={x} title={x} onClick={() => toggle(x)}><img src={icon(x)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={small(x)} /></button>)}</div></li>)}</ul>
        <button type="button" className="btn" onClick={() => setEvery(!every)}>{every ? 'Toon wat ik nu kan' : 'Toon alle collecties'}</button></section>
      <p className="wst-small">Gegevens van de RuneScape Wiki, prijzen van de GE. Het beschadigde artefact graaf je altijd zelf op.</p>
    </div>
  );
}
