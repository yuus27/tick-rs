// PvM (RS3, nieuw ontwerp): de bosses die je versloeg staan in je zaal. Hoe groter, hoe vaker.
import { curGame } from '../../lib/games.js';
import { useMemo } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useBosses } from '../../lib/useBosses.js';
import { useBossBoard } from '../../lib/usePrep.js';
import { usePriceBook, priceOf } from '../../lib/pricebook.js';
import { mergeLog } from '../../lib/advlog.js';
import { readLog } from '../../lib/logbook.js';
import { bossName } from '../../lib/bosses.js';
import { hallOf, lastRun, missingLine } from '../../lib/hall.js';
import { useScene } from '../../lib/scene.js';
import { bossScene, placeScene } from '../../lib/world.js';
import { href } from '../../lib/router.js';
import { nl, short } from '../../lib/format.js';
import { Empty, Skel } from '../ui.jsx';
import { ItemImg } from './Mannequin.jsx';
import { hideImg } from './TopNav.jsx';

const hm = (t) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
const day = (t) => { const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return d === 0 ? 'Vandaag' : d === 1 ? 'Gisteren' : new Date(t).toLocaleDateString('nl-NL', { weekday: d < 7 ? 'long' : undefined, day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase()); };
const dur = (ms) => { const m = Math.max(1, Math.round(ms / 60e3)); return m < 60 ? `${m} minuten` : `${(m / 60).toLocaleString('nl-NL', { maximumFractionDigits: 1 })} uur`; };

export default function Hall({ children }) {
  const { player, rsn, advlog } = useApp();
  const bosses = useBosses(), { plan } = bosses, { next } = useBossBoard(bosses), book = usePriceBook(curGame());
  const stored = advlog?.[acctKey(curGame(), rsn)];
  const events = useMemo(() => readLog(mergeLog(stored, player.data?.activities) || stored), [stored, player.data]);
  const h = useMemo(() => (plan ? { ...hallOf(plan), ...(next ? { next: next.x, why: next } : {}) } : null), [plan, next]);
  const run = useMemo(() => lastRun(events), [events]);
  const drops = useMemo(() => events.filter((e) => e.k === 'drop').reverse().slice(0, 6).map((e) => ({ ...e, p: priceOf(book.data, e.name) })), [events, book.data]);
  useScene(h ? bossScene((h.stand[0] || h.next)?.b.key) : placeScene(curGame(), 'avontuur'));
  if (!rsn) return <div className="page"><Empty icon="info" title="Stel je RSN in">Dan haalt tick. je kills en drops uit je Adventurer's Log.</Empty></div>;
  if (!h) return <div className="page">{player.loading ? <Skel h={480} /> : <Empty icon="sword" title="Je account is nog niet geladen">Klik rechtsboven op vernieuwen.</Empty>}{children}</div>;
  const mx = run ? Math.max(...run.bars.map((b) => b.n)) : 1;
  return (
    <div className="page hl">
      <header className="nx-hd"><h1>{h.kills ? `${h.least ? 'Minstens ' : ''}${nl(h.kills)} keer gewonnen van een boss` : h.stand.length ? `${h.stand.length + h.more} ${h.stand.length + h.more === 1 ? 'boss' : 'bosses'} verslagen` : 'Je zaal is nog leeg'}</h1><p>{h.stand.length ? 'Hoe groter hij staat, hoe vaker je hem versloeg.' : 'Versla je eerste boss, dan komt hij hier te staan.'}</p></header>
      <div className="hl-hall">
        {h.stand.map((x) => <a key={x.b.key} href={href('bosses', x.b.key)} style={{ '--s': `${x.size}%`, '--g': x.size }}><span className="fig"><img src={`/api/art/rs3-boss-${x.b.key}`} alt="" onError={hideImg} /></span><span className="pl"><b>{x.kills ? `${nl(x.kills)}${x.least ? '+' : ''}×` : '✓'}</b>{bossName(x.b)}</span></a>)}
        {h.next && <a className="no" href={href('bosses', h.next.b.key)} style={{ '--s': '76%', '--g': 90 }}><span className="fig"><img src={`/api/art/rs3-boss-${h.next.b.key}`} alt="" onError={hideImg} /></span><span className="pl"><b>Hierna</b>{bossName(h.next.b)}. {missingLine(h.next, h.why)}</span></a>}
      </div>
      {h.more > 0 && <p className="wst-small">En nog {h.more} {h.more === 1 ? 'andere boss' : 'andere bosses'}. <a href="#/bosses">Alle bosses</a></p>}
      <div className="row wrap" style={{ gap: 10 }}>{h.next && <a className="btn primary" href={href('bosses', h.next.b.key)}>Ben ik klaar voor {bossName(h.next.b)}?</a>}<a className="btn" href="#/bosses/collection">Je boss collection</a></div>
      <div className="hl-two">
        {run && <section><h2 className="h">{day(run.end)}: {nl(run.n)} {run.n === 1 ? 'kill' : 'kills'}{run.end - run.start > 5 * 60e3 ? ` in ${dur(run.end - run.start)}` : ''}</h2>
          <div className="hl-run">{run.bars.map((b, i) => <div key={i} title={`${b.name}: ${b.n}`}><span>{b.n}</span><i style={{ height: `${Math.max(4, (b.n / mx) * 120)}px` }} /><small>{hm(b.t)}</small></div>)}</div>
          <p className="wst-small">{run.names.join(', ')}. Elke balk is een regel uit je Adventurer's Log.</p></section>}
        {drops.length > 0 && <section><h2 className="h">Je laatste drops</h2><ul className="hl-drops">{drops.map((d, i) => <li key={i}><a href={href('wiki', d.name)}><span><ItemImg name={d.name} /></span><b>{d.name}</b></a>{d.p?.price ? `${short(d.p.price)} gp, ` : ''}{new Date(d.t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}</li>)}</ul></section>}
      </div>
      {children}
    </div>
  );
}
