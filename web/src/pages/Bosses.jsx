// Boss-ladder (RS3): alle bosses op een rij, welke je aankunt en wat een kill oplevert. #/bosses/<sleutel> opent er één
// met de volledige voorbereiding (Boss prep), #/bosses/collection toont je collection logs.
import { useBack } from '../lib/scroll.js';
import { useMemo } from 'react';
import { useApp } from '../lib/store.jsx';
import { useBosses } from '../lib/useBosses.js';
import { usePrep } from '../lib/usePrep.js';
import { useSession } from '../lib/useSession.js';
import { bossName, killText, BOSS_TIERS } from '../lib/bosses.js';
import { alternative, logKey, LOG_NAMES, uniqueLogs, VERDICT, whyText } from '../lib/bossprep.js';
import { wikiFile } from '../lib/theme.js';
import { href, wikiHref } from '../lib/router.js';
import { useBossGoal } from '../lib/useBossGoal.js';
import { nl, short } from '../lib/format.js';
import { isV3 } from '../lib/places.js';
import PlaceMap, { PlaceSteps } from '../components/PlaceMap.jsx';
import { bossRoute } from '../../../server/shared/bossroutes.js';
import { Ready, Alternative, Fight, Loot, Collection, CollItem } from '../components/BossPrep.jsx';
import { PageHead, Empty, ErrorBox, Icon, SkillIcon, Skel, SkelRows } from '../components/ui.jsx';

const hide = (e) => { e.currentTarget.style.visibility = 'hidden'; };
export const bossArt = (b) => `/api/art/rs3-boss-${b.key}`;
const chance = (p) => (p >= 1 ? 'Altijd' : p > 0.5 ? `${Math.round(p * 100)}%` : `1 op ${nl(Math.round(1 / p))}`);
const qty = (d) => (d.lo === d.hi ? nl(d.lo) : `${nl(d.lo)} tot ${nl(d.hi)}`);

// Eén zin over waarom deze boss nu wel of niet past
function why(x, plan) {
  const n = bossName(x.b);
  if (x.status === 'done') return x.least ? `Minstens ${nl(x.kills)} kills, volgens je achievements.` : x.kills ? `${nl(x.kills)} ${x.kills === 1 ? 'kill' : 'kills'} in je Adventurer's Log.` : x.feat ? 'Verslagen, volgens je achievements.' : x.proof ? `${n} schrijft geen kills in je log, maar er staat wel een drop van hem in.` : 'Je hebt deze boss afgevinkt.';
  if (x.miss.length) return `Je mist nog ${x.miss.join(', ')}.`;
  if (x.immune) return `${n} is immuun voor ${plan.style}, jouw sterkste stijl. Neem een andere stijl mee.`;
  if (x.b.only === plan.style) return `Je kunt ${n} alleen met ${plan.style} aanvallen, en dat is met level ${plan.styleLevel} jouw sterkste stijl.`;
  if (x.skills.length || x.quests.length) return x.quests.some((q) => q.ok == null) ? 'Je hebt de levels. Controleer zelf of je de quest hebt gedaan.' : 'Je voldoet aan alle eisen.';
  return 'De wiki noemt geen vaste eis om binnen te komen. Begin rustig en kijk hoe ver je komt.';
}

export default function Bosses({ boss }) {
  const { game, rsn, player, settings } = useApp();
  const bosses = useBosses();
  const { plan, data, book, value } = bosses;
  const addGoal = useBossGoal();
  if (game !== 'rs3') return <div className="page"><PageHead title="Boss ladder" /><Empty icon="sword" title="Alleen voor RS3">Voor OSRS staan je bosses op de pagina PvM.</Empty></div>;
  if (!plan) {
    return (
      <div className="page"><PageHead title="Boss ladder" sub="Welke boss kun je nu aan, en wat levert hij op?" />
        {rsn && player.loading ? <Skel h={420} /> : <Empty icon="sword" title={rsn ? 'Je levels zijn nog niet geladen' : 'Stel eerst je RSN in'} action={rsn ? null : <a className="btn primary" href="#/settings">Naar Instellingen</a>}>tick. heeft je levels nodig om te zien welke bosses je aankunt.</Empty>}</div>
    );
  }
  if (boss === 'collection') return <CollectionPage bosses={bosses} />;
  const open = boss ? plan.list.find((x) => x.b.key === boss) : null;
  if (open) return <BossPage key={open.b.key} x={open} bosses={bosses} addGoal={addGoal} v3={isV3(settings)} />;
  // Niets meer te gaan? Dan de boss die je per kill het meest oplevert
  const x = plan.next || [...plan.list].filter((r) => r.status === 'done').map((r) => [value(r.b).ev || 0, r]).sort((a, b) => b[0] - a[0])[0]?.[1] || plan.list[0];
  const v = value(x.b);
  const ready = !!data.data && !!book.data;
  const best = [...v.rows].filter((r) => r.price && r.p < 1).sort((a, b) => b.price - a.price)[0];
  return (
    <div className="page bl">
      <section className="bl-hero">
        <img key={x.b.key} className="bl-fig" src={bossArt(x.b)} alt={bossName(x.b)} onError={hide} />
        <div className="bl-lead">
          <p className="bl-kick">{plan.next ? 'Je volgende boss' : plan.list.some((r) => r.status === 'locked') ? 'Je hebt alles gehad wat nu kan. Dit levert je per kill het meest op' : 'Je hebt ze allemaal gehad. Dit levert je per kill het meest op'}</p>
          <h1>{bossName(x.b)}</h1>
          <p>{why(x, plan)}</p>
          <dl className="bl-facts">
            <div><dt>Gemiddeld per kill</dt><dd>{v.ev != null ? `${short(v.ev)} gp` : ready ? 'Niet vast' : data.error ? 'Onbekend' : 'Laden'}</dd></div>
            {x.b.lv && <div><dt>Combat level</dt><dd>{nl(x.b.lv)}</dd></div>}
            {x.b.lp && <div><dt>Life points</dt><dd>{nl(x.b.lp)}</dd></div>}
            {best && <div><dt>Duurste drop, {chance(best.p)}</dt><dd>{best.n}</dd></div>}
          </dl>
          <div className="row wrap" style={{ gap: 10 }}>
            <a className="btn primary" href={href('bosses', x.b.key)}>Ben je er klaar voor?</a>
            <button type="button" className="btn" onClick={() => addGoal(x)}>Zet als goal</button>
            <a className="btn" href={href('bosses', 'collection')}>Je boss collection</a>
          </div>
        </div>
      </section>

          <div className="row between wrap" style={{ gap: 12 }}><h2 className="h">De ladder, van makkelijk naar zwaar</h2><span className="muted">{plan.done} van {plan.list.length} verslagen</span></div>
          {BOSS_TIERS.map((name, t) => { const mine = plan.list.filter((r) => r.b.t === t); return <section key={name} className="col bl-tier" style={{ gap: 12 }}><div className="row between wrap" style={{ gap: 8 }}><h3 className="h">{name}</h3><span className="muted">{mine.filter((r) => r.status === 'done').length} van {mine.length}</span></div>
          <ol className="bl-line">
            {mine.map((r) => {
              const e = value(r.b).ev;
              return (
                <li key={r.b.key} className={`${r.status} ${plan.next === r ? 'next' : ''}`}>
                  <a href={href('bosses', r.b.key)}>
                    <span className="bl-pic"><img src={bossArt(r.b)} alt="" loading="lazy" onError={hide} /></span>
                    <b>{bossName(r.b)}</b>
                    <span className={r.status === 'done' ? 'up' : r.status === 'locked' ? 'bl-miss' : 'muted'}>{r.status === 'done' ? killText(r) : r.miss.length ? `${r.miss[0]}${r.miss.length > 1 ? ` en ${r.miss.length - 1} meer` : ''}` : r.immune ? 'Andere stijl nodig' : e != null ? `${short(e)} per kill` : ready ? 'Wisselt per kill' : ''}</span>
                  </a>
                </li>
              );
            })}
          </ol></section>; })}
          <p className="small dim" style={{ margin: 0 }}>De tiers komen van de wiki, de volgorde binnen een tier is een inschatting. Een donkere boss mist nog een level of quest. Kills komen uit je Adventurer's Log; heb je een boss eerder verslagen, vink hem dan af op zijn eigen pagina.</p>
    </div>
  );
}

// Eén boss: ben je er klaar voor, hoe vecht hij, wat neem je mee en wat haal je eruit
function BossPage({ x, bosses, addGoal, v3 }) {
  const { levels, settings } = useApp();
  const { plan, data, book, value, toggle, manual } = bosses;
  const prep = usePrep(bosses);
  const session = useSession();
  const v = value(x.b);
  const r = useMemo(() => prep.judge?.(x, prep.prefer), [prep.judge, prep.prefer, x]); // eslint-disable-line react-hooks/exhaustive-deps
  const alt = useMemo(() => {
    if (r?.a.verdict !== 'no') return null;
    const seen = new Map();
    const at = (y) => { if (!seen.has(y)) seen.set(y, prep.judge(y)); return seen.get(y); };
    const y = alternative(plan.list, x.b.key, (z) => at(z).a.verdict);
    return y ? { x: y, r: at(y) } : null;
  }, [r, prep.judge, plan, x]);
  const c = prep.ready ? prep.collection(x) : null;
  const loot = r ? prep.loot(x, r) : null;
  const n = bossName(x.b);
  const route = bossRoute(x.b, x.status === 'done');
  const place = route.pin ? <PlaceMap p={route.pin} name={n} route={route} /> : route.steps.length || x.b.where ? <PlaceSteps route={route} where={x.b.where} /> : null;
  const vd = r?.a.verdict;
  return (
    <div className="page bl bp">
      <section className={`bl-hero ${x.status === 'locked' ? 'locked' : ''}`}>
        <img className="bl-fig" src={bossArt(x.b)} alt={n} onError={hide} />
        <div className="bl-lead">
          <p className="bl-kick"><a href={href('bosses')}>Terug naar de ladder</a></p>
          <h1>{n}</h1>
          {r ? <><p className={`bp-verdict ${vd}`}>{VERDICT[vd]}</p><p>{whyText(r.a, x)}</p></> : <p>{prep.error ? why(x, plan) : 'Je voorbereiding laden van de wiki. De eerste keer duurt dat even.'}</p>}
          <dl className="bl-facts">
            <div><dt>Jouw kills</dt><dd>{x.kills ? `${nl(x.kills)}${x.least ? '+' : ''}` : x.status === 'done' ? 'Verslagen' : '0'}</dd></div>
            {x.b.lv && !x.b.skill && <div><dt>Combat level</dt><dd>{nl(x.b.lv)}</dd></div>}
            {x.b.lp && <div><dt>Life points</dt><dd>{nl(x.b.lp)}</dd></div>}
            {c?.total > 0 && <div><dt>Collection</dt><dd>{c.found} van {c.total}</dd></div>}
            {v.ev != null && <div><dt>Gemiddeld per kill</dt><dd>{short(v.ev)} gp</dd></div>}
          </dl>
          <div className="row wrap" style={{ gap: 10 }}>
            {vd === 'no' ? <button type="button" className="btn primary" onClick={() => addGoal(x, r?.a)}>Maak hier een goal van</button>
              : <>{session.active ? <a className="btn primary" href={href('sessions')}>Je trip loopt</a> : <button type="button" className="btn primary" onClick={() => session.start()}>Start een trip</button>}<button type="button" className="btn" onClick={() => addGoal(x, r?.a)}>Zet als goal</button></>}
            {place && v3 && <button type="button" className="btn" onClick={() => document.getElementById('bp-weg')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>Zo kom je er</button>}
            {!x.kills && !x.proof && !x.feat && <button type="button" className="btn" aria-pressed={manual.includes(x.b.key)} onClick={() => toggle(x.b.key)}>{manual.includes(x.b.key) ? 'Toch nog niet verslagen' : 'Al verslagen'}</button>}
          </div>
        </div>
      </section>
      {prep.error && <ErrorBox error={prep.error} onRetry={prep.retry} />}
      {r ? (
        <>
          <Ready x={x} r={r} prep={prep} />
          {vd === 'no' && !x.b.skill && <Alternative alt={alt} art={bossArt} />}
          <Fight x={x} r={r} levels={levels} prep={prep} book={book.data} />
          <Loot u={loot} r={r} prep={prep} x={x} />
          {c && <Collection c={c} toggle={prep.toggleColl} />}
        </>
      ) : !prep.error && <SkelRows n={5} h={56} />}
      {v3 && place && <div id="bp-weg">{place}</div>}
      <Detail x={x} v={v} icon={(k) => book.data?.byName?.[k.toLowerCase()]?.icon} ready={!!data.data && !!book.data} error={data.error} retry={data.reload} bare={!!r} />
    </div>
  );
}

// De wand met al je collection logs
const FILTERS = [['all', 'Alle bosses'], ['near', 'Bijna compleet'], ['pets', 'Pets']];
function CollectionPage({ bosses }) {
  const { plan } = bosses;
  const prep = usePrep(bosses, { gear: false });
  const [f, setF] = useBack('Bosses.f', 'all');
  const [sel, setSel] = useBack('Bosses.sel', null);
  const rows = prep.ready ? uniqueLogs(plan.list).map((x) => {
    const same = plan.list.filter((y) => logKey(y.b.key) === logKey(x.b.key));
    return { x, name: same.length > 1 ? LOG_NAMES[logKey(x.b.key)] || bossName(x.b) : bossName(x.b), kills: same.reduce((a, y) => a + y.kills, 0), least: same.some((y) => y.least), feat: same.some((y) => y.status === 'done'), locked: same.every((y) => y.status === 'locked'), c: prep.collection(x) };
  }).filter((r) => r.c.total) : [];
  const found = rows.reduce((a, r) => a + r.c.found, 0), total = rows.reduce((a, r) => a + r.c.total, 0);
  const near = rows.filter((r) => r.c.found > 0 && r.c.found < r.c.total).sort((a, b) => b.c.found / b.c.total - a.c.found / a.c.total);
  const list = f === 'near' ? near : rows;
  const cur = list.find((r) => r.x.b.key === sel) || [...list].sort((a, b) => b.c.found - a.c.found || b.kills - a.kills)[0];
  const pets = rows.flatMap((r) => r.c.items.filter((i) => i.pet).map((i) => ({ i, r })));
  return (
    <div className="page bl bp">
      <header className="row between wrap" style={{ gap: 14, alignItems: 'flex-end' }}>
        <div className="col" style={{ gap: 6 }}><p className="bl-kick" style={{ margin: 0 }}><a href={href('bosses')}>Terug naar de ladder</a></p><h1 className="title bp-h1">Je boss collection</h1><p className="sub" style={{ margin: 0 }}>{prep.ready ? `${found} van ${total} drops gevonden bij ${rows.length} bosses` : 'De collection logs laden van de wiki'}</p></div>
        <div className="bp-styles" role="group" aria-label="Filter">{FILTERS.map(([k, l]) => <button key={k} type="button" className={f === k ? 'on' : ''} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}</div>
      </header>
      {prep.error ? <ErrorBox error={prep.error} onRetry={prep.retry} /> : !prep.ready ? <SkelRows n={6} h={90} /> : f === 'pets' ? (
        <div className="bp-colls">{pets.map(({ i, r }) => <div key={i.id} className="col" style={{ gap: 6 }}><CollItem i={i} toggle={prep.toggleColl} /><a className="small" href={href('bosses', r.x.b.key)}>{r.name}</a></div>)}</div>
      ) : !list.length ? <Empty icon="star" title="Nog geen log waar je aan begonnen bent">Open een boss en klik op de items die je al hebt. Drops uit je Adventurer's Log vinkt tick. zelf af.</Empty> : (
        <>
          {cur && <section id="bp-cur" className="col" style={{ gap: 14 }}>
            <div className="row between wrap" style={{ gap: 8 }}><h2 className="h bp-h2">{cur.name}</h2><span className="row wrap" style={{ gap: 14 }}><span className="muted">{cur.c.found} van {cur.c.total} gevonden</span>{(() => { const mine = cur.c.items.filter((i) => !i.auto).map((i) => i.id), left = cur.c.items.some((i) => !i.found); return mine.length > 0 && <button type="button" className="btn sm" onClick={() => prep.setColl(mine, left)}>{left ? 'Ik heb alles' : 'Toch niet alles'}</button>; })()}<a className="btn sm" href={href('bosses', cur.x.b.key)}>Naar deze boss</a></span></div>
            <div className="bp-colls">{cur.c.items.map((i) => <CollItem key={i.id} i={i} toggle={prep.toggleColl} />)}</div>
          </section>}
          <div className="bp-wall">{list.map((r) => (
            <button key={r.x.b.key} type="button" className={`${cur === r ? 'on' : ''} ${r.locked ? 'locked' : ''} ${r.c.found === r.c.total ? 'full' : ''}`} aria-pressed={cur === r} onClick={() => { setSel(r.x.b.key); requestAnimationFrame(() => document.getElementById('bp-cur')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })); }}>
              <span className="p"><img src={bossArt(r.x.b)} alt="" loading="lazy" onError={hide} /></span><b className="bp-h">{r.name}</b>
              <span className="row between"><small>{r.kills || r.feat ? killText(r) : r.locked ? `Je mist ${r.x.miss[0]}` : 'Nog geen kills'}</small><small>{r.c.found} van {r.c.total}</small></span>
              <span className="bp-prog"><i style={{ width: `${(r.c.found / r.c.total) * 100}%` }} /></span>
            </button>
          ))}</div>
          <p className="small muted" style={{ margin: 0 }}>Drops uit je Adventurer's Log vinkt tick. zelf af, zolang je profiel openbaar is. Pets en volle logs leest hij uit je achievements. Wat je eerder al had, klik je aan.</p>
        </>
      )}
    </div>
  );
}

function Detail({ x, v, icon, ready, error, retry, bare }) {
  const { b } = x;
  const rows = [...v.rows].sort((p, q) => (q.gp ?? -1) - (p.gp ?? -1) || p.p - q.p);
  // Zeldzaam en niet te koop: dat zijn de items waar je de boss voor doet
  const uniq = rows.filter((r) => r.price == null && r.p < 1);
  const sold = rows.filter((r) => r.price != null);
  const notes = [b.solo && 'Alleen solo', b.team && 'Bedoeld voor een team', b.skill && 'Skilling boss, dus je vecht er niet', b.kc && `${b.kc} killcount nodig voordat je naar binnen mag`, b.noBoost && 'Je kunt het level niet boosten', b.need, b.imm && `${b.almost ? 'Bijna immuun' : 'Immuun'} voor ${b.imm.join(', ')}`, b.only && `Alleen aan te vallen met ${b.only}`].filter(Boolean);
  return (
    <div className={bare ? '' : 'bl-two'}>
      <section className="col" style={{ gap: 12, minWidth: 0 }}>
        <h2 className="h">Alle drops</h2>
        {error ? <ErrorBox error={error} onRetry={retry} /> : !ready ? <SkelRows n={6} /> : !rows.length ? <p className="muted">De wiki heeft voor deze boss geen losse droptabel met kansen.</p> : (
          <>
            <div className="table-wrap"><table className="dt">
              <thead><tr><th>Item</th><th className="r">Chance</th><th className="r">Amount</th><th className="r">Price</th><th className="r">Per kill</th></tr></thead>
              <tbody>{sold.slice(0, 16).map((r) => (
                <tr key={`${r.n}${r.p}`}><td><span className="row" style={{ gap: 10 }}><img src={wikiFile('rs3', icon(r.n) || `${r.n}.png`)} alt="" width="26" height="26" loading="lazy" referrerPolicy="no-referrer" style={{ objectFit: 'contain' }} onError={hide} />{r.n}</span></td><td className="r">{chance(r.p)}</td><td className="r">{qty(r)}</td><td className="r">{short(r.price)}</td><td className="r acc">{short(r.gp)}</td></tr>
              ))}</tbody>
            </table></div>
            <p className="small dim" style={{ margin: 0 }}>{v.ev == null ? 'De kansen van deze boss hangen af van enrage of hoe je de mechanics doet, dus een eerlijk gemiddelde is er niet. ' : 'Het gemiddelde is kans × hoeveelheid × GE-prijs, zonder je supplies. '}{!sold.length ? 'Geen van deze drops heeft nu een GE-prijs. ' : ''}{sold.length > 16 ? `Je ziet de 16 drops die het meest opleveren van de ${sold.length}. ` : ''}In een groep krijg je minder. Bron: RuneScape Wiki.</p>
          </>
        )}
      </section>
 {!bare && <aside className="col" style={{ gap: 26, minWidth: 0 }}>
        <div className="col" style={{ gap: 8 }}><h2 className="h">Requirements</h2>
          {x.skills.map((r) => <span key={r.s} className="row between bl-req"><span className="row" style={{ gap: 9 }}><SkillIcon skill={r.s} size={20} />{r.s} {r.l}</span><b className={r.ok ? 'up' : 'down'}>{r.ok ? 'Gehaald' : `Jij ${r.have}`}</b></span>)}
          {x.quests.map((q) => <a key={q.q} href={href('quests', q.q)} className="row between bl-req"><span className="row" style={{ gap: 9 }}><Icon name="quest" size={18} />{q.q}</span><b className={q.ok ? 'up' : q.ok === false ? 'down' : 'muted'}>{q.ok ? 'Gedaan' : q.ok === false ? 'Nog niet' : 'Onbekend'}</b></a>)}
          {!x.skills.length && !x.quests.length && <span className="muted">Geen vaste level- of quest-eis gevonden op de wiki.</span>}
          {notes.map((n) => <span key={n} className="muted">{n}.</span>)}
        </div>
        {uniq.length > 0 && <div className="col" style={{ gap: 8 }}><h2 className="h">Untradeable</h2>
          {uniq.slice(0, 8).map((r) => <span key={`${r.n}${r.p}`} className="row between bl-req"><span>{r.n}</span><span className="muted">{chance(r.p)}</span></span>)}</div>}
      </aside>}
    </div>
  );
}
