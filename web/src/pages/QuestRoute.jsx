import { useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useQuestPlan } from '../lib/useQuestPlan.js';
import { lengthNl } from '../lib/questroute.js';
import { SkillIcon, Skel, ErrorBox, Empty, PageHead } from '../components/ui.jsx';
import RouteWall from '../components/v3/RouteWall.jsx';
import { isV3 } from '../lib/places.js';
import { wikiFile } from '../lib/theme.js';
import { href } from '../lib/router.js';
import { nl, short } from '../lib/format.js';

const MODES = [['slim', 'Beste voor jou'], ['zwak', 'Zwakste skills eerst'], ['kort', 'Kortste eerst'], ['qp', 'Meeste quest points']];
const pageArt = (q) => (q.im ? wikiFile('rs3', q.im) : null);

function Jump({ j }) {
  if (!j) return null;
  return (
    <span className="qr-jump"><SkillIcon skill={j.skill} size={19} />
      {j.to > j.from ? <><span className="from">{j.from}</span><span className="sr-only">naar</span><b className="up">{j.to}</b></> : <b>{short(j.xp)} XP</b>}
    </span>
  );
}
const choice = (q) => (q.ch || []).map(([k, x]) => `${nl(x)} XP in een ${k === 'combat' ? 'combat-skill' : 'skill'} naar keuze`);
// Wat er naast de grootste sprong nog bij komt
function extra(q) {
  if (q.m?.length) return `Controleer zelf: ${q.m[0]}${q.m.length > 1 ? ` en ${q.m.length - 1} meer` : ''}`;
  const two = q.jumps[1];
  if (two?.to > two?.from) return `Ook ${two.skill} ${two.from} naar ${two.to}`;
  if (q.ch?.length) return choice(q)[0];
  return [lengthNl(q.len), q.qp ? `${q.qp} quest point${q.qp === 1 ? '' : 's'}` : null].filter(Boolean).join(', ');
}

export default function QuestRoute() {
  const { settings, game } = useApp();
  return isV3(settings) && game === 'rs3' ? <RouteWall /> : <QuestRouteOld />;
}
function QuestRouteOld() {
  const { game, player, rsn, settings, update } = useApp();
  const [mode, setModeS] = useState(settings.questRoute || 'slim');
  const setMode = (m) => { setModeS(m); update('settings', (s) => ({ ...s, questRoute: m })); };
  const { plan, data } = useQuestPlan(mode);

  if (game !== 'rs3') return <div className="page"><PageHead title="Quest-route" /><div className="card"><Empty icon="route" title="Alleen voor RS3">Voor OSRS staat de optimale volgorde op de pagina Quests.</Empty></div></div>;
  if (!plan) {
    const wait = data.loading || player.loading;
    return (
      <div className="page"><PageHead title="Quest-route" sub="De beste volgorde om quests te doen, berekend voor jouw account" />
        {data.error ? <div className="card"><ErrorBox error={data.error} onRetry={data.reload} /></div>
          : wait ? <Skel h={420} />
            : <div className="card"><Empty icon="route" title={rsn ? 'Je quests zijn nog niet bekend' : 'Stel eerst je RSN in'}>{rsn ? 'Vink op de pagina Quests af wat je hebt gedaan, dan maakt tick. je route.' : 'tick. heeft je levels en quests nodig om een route te maken.'}</Empty>
              <div className="row" style={{ justifyContent: 'center' }}><a className="btn primary" href={rsn ? href('quests') : '#/settings'}>{rsn ? 'Naar Quests' : 'Naar Instellingen'}</a></div></div>}
      </div>
    );
  }
  const [first, ...rest] = plan.route;
  if (!first) return <div className="page"><PageHead title="Quest-route" /><div className="card">{plan.open === 0 ? <Empty icon="check" title="Alle quests gedaan">Er is geen route meer nodig. Komt er een nieuwe quest bij, dan zie je hem hier.</Empty> : <Empty icon="route" title="Geen quest die nu kan">Je mist voor alle open quests nog levels, quest points of een eerdere quest.</Empty>}</div></div>;
  const j = first.jumps[0];
  return (
    <div className="page">
      <section className="art-hero qr-hero">
        {pageArt(first) && <img key={first.n} className="art-bg" src={pageArt(first)} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
        <div className="qr-lead">
          <p className="qr-kick">Je volgende quest</p>
          <h1 style={first.n.length > 22 ? { fontSize: 'clamp(32px, 4.4vw, 56px)' } : undefined}>{first.n}</h1>
          {j && (j.to > j.from
            ? <p className="qr-big"><SkillIcon skill={j.skill} size={38} /><span className="from">{j.skill} {j.from}</span><svg aria-hidden="true" width="46" height="20" viewBox="0 0 54 20"><path d="M0 10h48M39 2l9 8-9 8" fill="none" stroke="currentColor" strokeWidth="3" /></svg><span className="sr-only">naar</span><b>{j.to}</b></p>
            : <p className="qr-big"><SkillIcon skill={j.skill} size={38} /><span>{nl(j.xp)} {j.skill}-XP</span></p>)}
          <p className="qr-text">{[...first.jumps.map((x) => `${nl(x.xp)} ${x.skill}-XP`).slice(0, 3), ...choice(first), first.qp ? `${first.qp} quest point${first.qp === 1 ? '' : 's'}` : null].filter(Boolean).join(', ')}. Je hebt alle levels en eerdere quests die nodig zijn.</p>
          {first.m?.length > 0 && <p className="qr-text">Controleer zelf nog: {first.m.join('; ')}.</p>}
          <div className="row wrap" style={{ gap: 10 }}><a className="btn primary" href={href('quests', first.n)}>Bekijk de stappen</a><a className="btn qr-ghost" href={href('quests')}>All quests</a></div>
        </div>
        {plan.gains.length > 0 && (
          <div className="qr-gains">
            <b>{plan.levels} {plan.levels === 1 ? 'level' : 'levels'} erbij</b><span>na deze {plan.route.length} quests</span>
            {plan.gains.slice(0, 6).map((g) => <div key={g.skill}><span>{g.skill}</span><Jump j={g} /></div>)}
          </div>
        )}
      </section>

      <div className="row wrap between" style={{ gap: 12 }}>
        <span className="muted">{plan.ready} van je {plan.open} open quests kun je nu al doen. Quest points gaan van {plan.qp[0]} naar {plan.qp[1]}.</span>
        <div className="seg" role="group" aria-label="Volgorde" style={{ flexWrap: 'wrap' }}>{MODES.map(([k, l]) => <button key={k} className={mode === k ? 'on' : ''} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}</div>
      </div>

      <ol className="qr-strip" start={2}>
        {rest.map((q, i) => (
          <li key={q.n}>
            <a href={href('quests', q.n)}>
              <span className="qr-pic">{pageArt(q) && <img src={pageArt(q)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}</span>
              <span className="qr-rail"><i>{i + 2}</i>{!q.now && <em>komt hierdoor vrij</em>}</span>
              <b className="qr-name">{q.n}</b>
              <Jump j={q.jumps[0]} />
              <span className="small muted">{extra(q)}</span>
            </a>
          </li>
        ))}
      </ol>
      <p className="small dim" style={{ margin: 0 }}>Gegevens van de RuneScape Wiki. Seizoensquests en quests waarvan de wiki geen eisen bijhoudt staan niet in de route. Benodigde items zie je bij de stappen.</p>
    </div>
  );
}
