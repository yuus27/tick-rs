// Boss-ladder (RS3): alle bosses op een rij, welke je aankunt en wat een kill oplevert. #/bosses/<sleutel> opent er één.
import { useApp } from '../lib/store.jsx';
import { useBosses } from '../lib/useBosses.js';
import { bossName } from '../lib/bosses.js';
import { wikiFile } from '../lib/theme.js';
import { href, wikiHref } from '../lib/router.js';
import { nl, short } from '../lib/format.js';
import { isV3 } from '../lib/places.js';
import PlaceMap from '../components/PlaceMap.jsx';
import { PageHead, Empty, ErrorBox, Icon, SkillIcon, Skel, SkelRows } from '../components/ui.jsx';

const hide = (e) => { e.currentTarget.style.visibility = 'hidden'; };
export const bossArt = (b) => `/api/art/rs3-boss-${b.key}`;
const chance = (p) => (p >= 1 ? 'Altijd' : p > 0.5 ? `${Math.round(p * 100)}%` : `1 op ${nl(Math.round(1 / p))}`);
const qty = (d) => (d.lo === d.hi ? nl(d.lo) : `${nl(d.lo)} tot ${nl(d.hi)}`);

// Eén zin over waarom deze boss nu wel of niet past
function why(x, plan) {
  const n = bossName(x.b);
  if (x.status === 'done') return x.kills ? `${nl(x.kills)} ${x.kills === 1 ? 'kill' : 'kills'} in je Adventurer's Log.` : 'Je hebt deze boss afgevinkt.';
  if (x.miss.length) return `Je mist nog ${x.miss.join(', ')}.`;
  if (x.immune) return `${n} is immuun voor ${plan.style}, jouw sterkste stijl. Neem een andere stijl mee.`;
  if (x.b.only === plan.style) return `Je kunt ${n} alleen met ${plan.style} aanvallen, en dat is met level ${plan.styleLevel} jouw sterkste stijl.`;
  if (x.skills.length || x.quests.length) return x.quests.some((q) => q.ok == null) ? 'Je hebt de levels. Controleer zelf of je de quest hebt gedaan.' : 'Je voldoet aan alle eisen.';
  return 'De wiki noemt geen vaste eis om binnen te komen. Begin rustig en kijk hoe ver je komt.';
}

function useBossGoal() {
  const { update, toast, goals } = useApp();
  return (x) => {
    const title = `Versla ${bossName(x.b)}`;
    if ((goals || []).some((g) => g.game === 'rs3' && g.type === 'plan' && g.title === title)) { toast('Dit doel staat al bij je Goals', 'info'); return; }
    const id = Date.now().toString(36);
    const steps = [...x.skills.map((r) => ({ skill: r.s, level: r.l, text: `${r.s} ${r.l}` })), ...x.quests.map((q) => ({ text: `Quest: ${q.q}`, done: q.ok === true })), ...(x.b.need ? [{ text: x.b.need }] : []), { text: `${title}, één keer` }].map((s, i) => ({ id: `${id}${i}`, ...s }));
    update('goals', (g) => [...(g || []), { id, type: 'plan', game: 'rs3', title, steps, createdAt: Date.now()}]);
    toast(`${title} staat bij je Goals`, 'ok');
  };
}

export default function Bosses({ boss }) {
  const { game, rsn, player, settings } = useApp();
  const { plan, data, book, value, toggle, manual } = useBosses();
  const addGoal = useBossGoal();
  if (game !== 'rs3') return <div className="page"><PageHead title="Boss ladder" /><Empty icon="sword" title="Alleen voor RS3">Voor OSRS staan je bosses op de pagina PvM.</Empty></div>;
  if (!plan) {
    return (
      <div className="page"><PageHead title="Boss ladder" sub="Welke boss kun je nu aan, en wat levert hij op?" />
        {rsn && player.loading ? <Skel h={420} /> : <Empty icon="sword" title={rsn ? 'Je levels zijn nog niet geladen' : 'Stel eerst je RSN in'} action={rsn ? null : <a className="btn primary" href="#/settings">Naar Instellingen</a>}>tick. heeft je levels nodig om te zien welke bosses je aankunt.</Empty>}</div>
    );
  }
  const open = boss ? plan.list.find((x) => x.b.key === boss) : null;
  const x = open || plan.next || plan.list[0];
  const v = value(x.b);
  const ready = !!data.data && !!book.data;
  const best = [...v.rows].filter((r) => r.price && r.p < 1).sort((a, b) => b.price - a.price)[0];
  return (
    <div className="page bl">
      <section className={`bl-hero ${x.status === 'locked' && open ? 'locked' : ''}`}>
        <img key={x.b.key} className="bl-fig" src={bossArt(x.b)} alt={bossName(x.b)} onError={hide} />
        <div className="bl-lead">
          <p className="bl-kick">{open ? <a href={href('bosses')}>Terug naar de ladder</a> : plan.next ? 'Je volgende boss' : 'Je hebt alles gehad wat nu kan'}</p>
          <h1>{bossName(x.b)}</h1>
          <p>{why(x, plan)}</p>
          <dl className="bl-facts">
            <div><dt>Gemiddeld per kill</dt><dd>{v.ev != null ? `${short(v.ev)} gp` : ready ? 'Niet vast' : data.error ? 'Onbekend' : 'Laden'}</dd></div>
            {x.b.lv && <div><dt>Combat level</dt><dd>{nl(x.b.lv)}</dd></div>}
            {x.b.lp && <div><dt>Life points</dt><dd>{nl(x.b.lp)}</dd></div>}
            {best && <div><dt>Duurste drop, {chance(best.p)}</dt><dd>{best.n}</dd></div>}
          </dl>
          <div className="row wrap" style={{ gap: 10 }}>
            {!open && <a className="btn primary" href={href('bosses', x.b.key)}>Bekijk de drops</a>}
            {open && <a className="btn primary" href={href('gear')}>Bekijk je gear</a>}
            <button type="button" className="btn" onClick={() => addGoal(x)}>Zet als doel</button>
            {open && !x.kills && <button type="button" className="btn" aria-pressed={manual.includes(x.b.key)} onClick={() => toggle(x.b.key)}>{manual.includes(x.b.key) ? 'Toch nog niet verslagen' : 'Al verslagen'}</button>}
            {open && <a className="btn" href={wikiHref(x.b.n)}>Wiki</a>}
          </div>
        </div>
      </section>

      {open && isV3(settings) && (x.b.loc ? <PlaceMap key={x.b.key} p={x.b.loc} name={bossName(x.b)} way={x.b.way} /> : x.b.where && <section className="col" style={{ gap: 6 }}><h2 className="h">Zo kom je er</h2><p style={{ margin: 0 }}>{x.b.way ? `${x.b.way}.` : `Je vindt deze boss op ${x.b.where}.`}</p></section>)}

      {open ? <Detail x={x} v={v} icon={(n) => book.data?.byName?.[n.toLowerCase()]?.icon} ready={ready} error={data.error} retry={data.reload} /> : (
        <>
          <div className="row between wrap" style={{ gap: 12 }}><h2 className="h">De ladder, van makkelijk naar zwaar</h2><span className="muted">{plan.done} van {plan.list.length} verslagen</span></div>
          <ol className="bl-line">
            {plan.list.map((r) => {
              const e = value(r.b).ev;
              return (
                <li key={r.b.key} className={`${r.status} ${plan.next === r ? 'next' : ''}`}>
                  <a href={href('bosses', r.b.key)}>
                    <span className="bl-pic"><img src={bossArt(r.b)} alt="" loading="lazy" onError={hide} /></span>
                    <b>{bossName(r.b)}</b>
                    <span className={r.status === 'done' ? 'up' : r.status === 'locked' ? 'bl-miss' : 'muted'}>{r.status === 'done' ? (r.kills ? `${nl(r.kills)} ${r.kills === 1 ? 'kill' : 'kills'}` : 'Verslagen') : r.miss.length ? `${r.miss[0]}${r.miss.length > 1 ? ` en ${r.miss.length - 1} meer` : ''}` : r.immune ? 'Andere stijl nodig' : e != null ? `${short(e)} per kill` : ready ? 'Wisselt per kill' : ''}</span>
                  </a>
                </li>
              );
            })}
          </ol>
          <p className="small dim" style={{ margin: 0 }}>De volgorde is een inschatting. Een donkere boss mist nog een level of quest. Kills komen uit je Adventurer's Log; heb je een boss eerder verslagen, vink hem dan af op zijn eigen pagina.</p>
        </>
      )}
    </div>
  );
}

function Detail({ x, v, icon, ready, error, retry }) {
  const { b } = x;
  const rows = [...v.rows].sort((p, q) => (q.gp ?? -1) - (p.gp ?? -1) || p.p - q.p);
  // Zeldzaam en niet te koop: dat zijn de items waar je de boss voor doet
  const uniq = rows.filter((r) => r.price == null && r.p < 1);
  const sold = rows.filter((r) => r.price != null);
  const notes = [b.solo && 'Alleen solo', b.kc && `${b.kc} killcount nodig voordat je naar binnen mag`, b.noBoost && 'Je kunt het level niet boosten', b.need, b.imm && `Immuun voor ${b.imm.join(', ')}`, b.only && `Alleen aan te vallen met ${b.only}`].filter(Boolean);
  return (
    <div className="bl-two">
      <section className="col" style={{ gap: 12, minWidth: 0 }}>
        <h2 className="h">Drops</h2>
        {error ? <ErrorBox error={error} onRetry={retry} /> : !ready ? <SkelRows n={6} /> : !rows.length ? <p className="muted">De wiki heeft voor deze boss geen losse droptabel met kansen.</p> : (
          <>
            <div className="table-wrap"><table className="dt">
              <thead><tr><th>Item</th><th className="r">Chance</th><th className="r">Amount</th><th className="r">Price</th><th className="r">Per kill</th></tr></thead>
              <tbody>{sold.slice(0, 16).map((r) => (
                <tr key={`${r.n}${r.p}`}><td><span className="row" style={{ gap: 10 }}><img src={wikiFile('rs3', icon(r.n) || `${r.n}.png`)} alt="" width="26" height="26" loading="lazy" referrerPolicy="no-referrer" style={{ objectFit: 'contain' }} onError={hide} />{r.n}</span></td><td className="r">{chance(r.p)}</td><td className="r">{qty(r)}</td><td className="r">{short(r.price)}</td><td className="r acc">{short(r.gp)}</td></tr>
              ))}</tbody>
            </table></div>
            <p className="small dim" style={{ margin: 0 }}>{v.ev == null ? 'De kansen van deze boss hangen af van enrage of hoe je de mechanics doet, dus een eerlijk gemiddelde is er niet. ' : 'Het gemiddelde is kans × hoeveelheid × GE-prijs, zonder je supplies. '}{sold.length > 16 ? `Je ziet de 16 drops die het meest opleveren van de ${sold.length}. ` : ''}In een groep krijg je minder. Bron: RuneScape Wiki.</p>
          </>
        )}
      </section>
      <aside className="col" style={{ gap: 26, minWidth: 0 }}>
        <div className="col" style={{ gap: 8 }}><h2 className="h">Requirements</h2>
          {x.skills.map((r) => <span key={r.s} className="row between bl-req"><span className="row" style={{ gap: 9 }}><SkillIcon skill={r.s} size={20} />{r.s} {r.l}</span><b className={r.ok ? 'up' : 'down'}>{r.ok ? 'Gehaald' : `Jij ${r.have}`}</b></span>)}
          {x.quests.map((q) => <a key={q.q} href={href('quests', q.q)} className="row between bl-req"><span className="row" style={{ gap: 9 }}><Icon name="quest" size={18} />{q.q}</span><b className={q.ok ? 'up' : q.ok === false ? 'down' : 'muted'}>{q.ok ? 'Gedaan' : q.ok === false ? 'Nog niet' : 'Onbekend'}</b></a>)}
          {!x.skills.length && !x.quests.length && <span className="muted">Geen vaste level- of quest-eis gevonden op de wiki.</span>}
          {notes.map((n) => <span key={n} className="muted">{n}.</span>)}
        </div>
        {uniq.length > 0 && <div className="col" style={{ gap: 8 }}><h2 className="h">Untradeable</h2>
          {uniq.slice(0, 8).map((r) => <span key={`${r.n}${r.p}`} className="row between bl-req"><span>{r.n}</span><span className="muted">{chance(r.p)}</span></span>)}</div>}
      </aside>
    </div>
  );
}
