// Money making (RS3, nieuw ontwerp): wat levert het op per uur, en hoe lang duurt het tot je GP-goal?
import { curGame } from '../../lib/games.js';
import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { usePriceBook } from '../../lib/pricebook.js';
import { wealthNow } from '../../lib/wealth.js';
import { gpMarks, timeText, methodsFor, LEVELS } from '../../lib/purse.js';
import { blockScene } from '../../lib/today.js';
import { useScene } from '../../lib/scene.js';
import { placeScene } from '../../lib/world.js';
import { wikiHref } from '../../lib/router.js';
import { short, nl } from '../../lib/format.js';
import { wikiFile } from '../../lib/theme.js';
import { useBosses } from '../../lib/useBosses.js';
import { useBossBoard } from '../../lib/usePrep.js';
import { bossName } from '../../lib/bosses.js';
import { useRealMethods, worth, gpOf } from '../../lib/realprofit.js';
import { ErrorBox, Skel, CountUp } from '../ui.jsx';
import { useBrain } from '../../lib/useBrain.js';
import { useChain } from '../../lib/useChain.js';
import BossChain from './BossChain.jsx';
import { AskButton } from '../AskClaude.jsx';

const STATE = {
  ok: ['up', () => 'Dit krijg je ook echt'], limit: ['up', (l) => `Je mag er per vier uur ${nl(l.have)} ${l.n} kopen, dus daarna is het wachten.`],
  supply: ['acc', (l) => `Er kwamen het laatste uur maar ${nl(l.have)} ${l.n} op de GE. Voor een vol uur heb je er ${nl(l.need)} nodig.`],
  demand: ['acc', (l) => `Het laatste uur werden er maar ${nl(l.have)} ${l.n} verkocht. In een uur maak je er ${nl(l.need)}.`],
  cash: ['acc', (l) => `Een vol uur kost ${short(l.need)} gp aan spullen, en jij hebt ${short(l.have)} cash.`],
  luck: ['acc', () => 'De winst zit in een zeldzame drop. Je legt eerst zelf in, dus een slechte reeks kost je geld.'],
  unsold: ['down', (l) => `Het laatste uur werd er geen ${l.n} verkocht.`], nosupply: ['down', (l) => `Er is het laatste uur bijna geen ${l.n} te koop geweest.`], loss: ['down', () => 'Met de prijzen van nu leg je er geld op toe.'],
};
const NAME = { ok: 'Betrouwbaar', limit: 'Betrouwbaar', supply: 'Weinig aanbod', demand: 'Verkoopt langzaam', cash: 'Duur voor je cash', luck: 'Een gok', unsold: 'Niemand koopt dit', nosupply: 'Niet te koop', loss: 'Kost je geld' };
const work = (r) => (r.hours >= 0.95 ? 'in een uur' : `in ${timeText(Math.max(r.hours, 1 / 60))}`);
const big = (v) => (v >= 1e6 ? `${(v / 1e6).toLocaleString('nl-NL', { maximumFractionDigits: 1 })}M` : `${Math.round(v / 1e3)}K`);
export default function Purse({ judged, loading, error, retry, children }) {
  const { goals, wealth, rsn, journal, settings, levels } = useApp();
  const [f, setF] = useState('all'), [sel, setSel] = useState(null), [all, setAll] = useState(false);
  const book = usePriceBook(curGame()), key = rsn ? acctKey(curGame(), rsn) : null, w = key ? wealth?.[key] : null;
  const now = useMemo(() => (w && w.cash != null && book.data ? wealthNow(w, journal, curGame(), key, settings, book.data) : null), [w, book.data, journal, key, settings]), cash = now ? Math.max(0, now.cashNow) : null;
  const bosses = useBosses(!!rsn), { board } = useBossBoard(bosses, !!rsn), weak = useMemo(() => new Set(board ? [...board.later, ...board.locked].map((y) => y.x.b.key) : []), [board]);
  const R = useRealMethods(judged, { book: book.data, cash, settings, weak });
  const fit = useMemo(() => methodsFor(R.list, f), [R.list, f]);
  const list = useMemo(() => fit.filter((x) => !x.hardBoss && worth(x.real)).sort((a, b) => gpOf(b) - gpOf(a)), [fit]);
  // Wat er op papier goed uitziet, maar jou nu niets oplevert
  const off = useMemo(() => fit.filter((x) => x.hardBoss || !worth(x.real)).slice(0, 5), [fit]);
  useEffect(() => { setSel(null); setAll(false); }, [f]);
  const total = now?.total ?? null, B = useBrain(!!rsn), chain = useChain(B, !!rsn);
  const first = B.brain?.of('money'), m = list.find((x) => x.name === sel) || (f === 'all' && list.find((x) => x.name === first?.title)) || list[0], mark = total != null ? gpMarks(total, goals || [])[0] : null;
  useScene(m ? blockScene({ kind: 'money', title: m.name, category: m.category }) : placeScene(curGame(), 'geld'));
  const left = mark && m ? timeText((mark.v - total) / Math.max(1, m.real?.limit && m.real.limit.why !== 'cash' ? m.real.gp / Math.max(1, m.real.hours) : gpOf(m))) : null;
  const picks = <div className="wst-pick" role="group" aria-label="Hoeveel aandacht heb je?">{LEVELS.map(([k, l]) => <button key={k} type="button" aria-pressed={k === f} onClick={() => setF(k)}>{l}</button>)}</div>;
  return (
    <div className="page pu">
      {error ? <ErrorBox error={error} onRetry={retry} /> : !m ? (loading ? <Skel h={420} /> : <><header className="nx-hd"><h1>{Object.keys(levels).length ? 'Hier past nu niets bij' : 'Vul eerst je RSN in'}</h1><p>{Object.keys(levels).length ? 'Kies een andere mate van aandacht, of bekijk alle methodes hieronder.' : 'Dan laat tick. alleen methodes zien die jij kunt doen.'}</p></header>{picks}</>) : <>
        <header className="pu-hd"><h2>{m.name}</h2><h1><CountUp value={gpOf(m)} format={big} /> {m.real ? work(m.real) : 'per uur'}</h1>
          <p>{m.real ? `${STATE[m.real.state][1](m.real.limit || {})}${m.real.cost > 0 ? ` Je legt ${short(m.real.cost)} gp in${m.real.share > 0.005 ? `, ${Math.round(m.real.share * 100)}% van je cash` : ''}.` : ''}` : left ? `Nog ${left} tot je ${big(mark.v)} hebt.` : m.category ? `${m.category}.` : ''}{m.status === 'stretch' ? ` Je zit iets onder de aanbevolen levels, reken dus op minder.` : ''}{m.members === false ? ' Kan ook zonder membership.' : ''}</p>
          <div className="row wrap" style={{ gap: 10 }}>{m.title && <a className="btn primary" href={wikiHref(m.title)}>Zo doe je het</a>}<AskButton ask={() => ({ pagina: 'money', titel: m.name, vraag: `Is ${m.name} nu een goede manier voor mij om gp te verdienen, en wat heb ik ervoor nodig?`, context: { Methode: m.name, 'gp per uur (wiki)': big(m.profit), ...(m.real ? { 'Echt te verdienen in een uur werk': big(m.real.gp), Inleg: big(m.real.cost) } : {}), Intensiteit: m.intensity }, tools: ['money_making_for_me', 'get_ge_prices'] })} label="Vraag AI" /></div></header>
        <BossChain chain={chain} here="money" />
        {picks}
        <ul className="pu-real" aria-label="Methodes">{list.slice(0, all ? 40 : 7).map((x) => <Row key={x.name} x={x} on={x === m} pick={() => { setSel(x.name); window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }} icon={(n) => book.data?.byName?.[n.toLowerCase()]?.icon} />)}</ul>
        <div className="row wrap between" style={{ gap: 12 }}><p className="wst-small">Alleen methodes die jij nu kunt doen{loading || R.loading ? ', tick. controleert er nog een paar' : ''}. {cash == null ? 'Vul je cash in bij Wealth, dan houdt tick. daar ook rekening mee.' : 'tick. rekent met je cash, de buy limit en wat er het laatste uur op de GE is verhandeld.'}</p>{list.length > 7 && <button type="button" className="btn" onClick={() => setAll(!all)}>{all ? 'Toon minder' : `Toon er meer (${Math.min(40, list.length) - 7})`}</button>}</div></>}
      {off.length > 0 && <section className="col" style={{ gap: 12 }}><h2 className="h">Dit slaat tick. voor je over</h2><ul className="pu-off">{off.map((x) => <li key={x.name}><b>{x.name}</b><span>{x.hardBoss ? `${bossName(x.hardBoss)} kun je nog niet aan.` : STATE[x.real.state][1](x.real.limit || {})} Op papier {big(x.profit)} per uur.</span></li>)}</ul></section>}
      {children}
    </div>
  );
}

function Row({ x, on, pick, icon }) {
  const r = x.real, out = r?.out, im = out && icon(out);
  return (
    <li><button type="button" aria-pressed={on} onClick={pick}>
      <span className="im">{im && <img src={wikiFile(curGame(), im)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}</span>
      <span className="t"><strong>{x.name}</strong><em className={r ? STATE[r.state][0] : 'muted'}>{r ? NAME[r.state] : 'Volgens de wiki'}</em></span>
      <span><b>{big(gpOf(x))}</b><small>{r ? work(r) : 'per uur'}{r && x.profit > r.gp * 1.15 ? <>, op papier <s>{big(x.profit)}</s></> : ''}</small></span>
      <span>{r ? <><b>{r.cost > 0 ? big(r.cost) : '0'}</b><small>inleg{r.share > 0.005 ? `, ${Math.round(r.share * 100)}% van je cash` : ''}</small></> : <small>Inleg onbekend</small>}</span>
    </button></li>
  );
}
