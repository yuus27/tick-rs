import { useMemo, useState } from 'react';
import ShowOnMap from '../components/ShowOnMap.jsx';
import { useApp } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { recentUpdates } from '../lib/wiki.js';
import { useMarket, buildItems } from '../lib/market.js';
import { Icon, CountUp, Ring, Bar, SkillIcon, ItemIcon, Skel, Empty, Gp, Orb, delay } from '../components/ui.jsx';
import { wikiFile, skillCapeFile, questIconFile, themeOf, npcFile } from '../lib/theme.js';
import { questList, playerQuestPoints } from '../lib/wiki.js';
import { goalTargetXp, goalLabel } from '../lib/xptrack.js';
import { href, wikiHref } from '../lib/router.js';
import { stepDone } from '../lib/goals.js';
import { nl, short, ago, greeting } from '../lib/format.js';
import { osrsCombat, rs3Combat, xpFor } from '../lib/xp.js';
import { SKILL_COLORS, skillMax } from '../lib/games.js';
import { skillView, virtualOn } from '../lib/vlevels.js';
import { usePriceBook } from '../lib/pricebook.js';
import { wealthNow } from '../lib/wealth.js';
import { acctKey } from '../lib/store.jsx';
import { AskButton } from '../components/AskClaude.jsx';
import V3Home from '../components/v3/Home.jsx';
import { isV3 } from '../lib/places.js';
import { useAskClaude, TEMPLATES } from '../lib/askClaude.js';

function Onboarding() {
  const { cfg, game, update, toast } = useApp();
  const [name, setName] = useState('');
  const save = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    update('settings', (s) => ({ ...s, [game === 'osrs' ? 'osrsName' : 'rs3Name']: name.trim() }));
    toast(`RSN opgeslagen voor ${cfg.short}`, 'ok');
  };
  return (
    <section className="card accent glow rise row wrap between" style={{ gap: 20, padding: 26 }}>
      <div className="col" style={{ gap: 6, flex: '1 1 340px' }}>
        <span className="eyebrow acc">Eerste keer · {cfg.label}</span>
        <h2 className="h" style={{ fontSize: 24 }}>Koppel je account</h2>
        <span className="muted">Je RSN is genoeg: tick. haalt je levels uit de hiscores en je quests uit {cfg.questSourceName}. Niets verlaat je pc behalve de opvraag zelf.</span>
      </div>
      <form onSubmit={save} className="row" style={{ flex: '1 1 320px' }}>
        <input className="input" placeholder={`Jouw ${cfg.short}-RSN`} value={name} onChange={(e) => setName(e.target.value)} maxLength={12} aria-label="RSN" />
        <button className="btn primary" type="submit">Koppelen</button>
      </form>
    </section>
  );
}

// "Je volgende stap": het doel dat het dichtst bij klaar is, of anders een duwtje naar de adviseur
function NextStep({ goal, rsn }) {
  const { game, cfg, settings } = useApp();
  const osrsIngame = game === 'osrs' && themeOf(settings) === 'ingame';
  const [npcOk, setNpcOk] = useState(true);
  const icon = osrsIngame && npcOk
    ? <img className="npc" src={wikiFile(game, npcFile())} alt="" referrerPolicy="no-referrer" onError={() => setNpcOk(false)} />
    : goal?.g.type === 'skill' ? <SkillIcon skill={goal.g.skill} size={30} />
      : <Icon name={goal ? (goal.g.type === 'gp' || goal.g.type === 'item' ? 'coins' : 'quest') : 'spark'} size={26} style={{ color: 'var(--acc)' }} />;
  return (
    <section className="nextstep rise" style={{ animationDelay: '.08s' }} aria-label="Je volgende stap">
      <span className="nextstep-ico" aria-hidden="true">{icon}</span>
      <div className="nextstep-body">
        <span className="nextstep-eyebrow">{goal ? 'Je volgende stap' : 'Klaar voor een sessie?'}</span>
        {goal ? (
          <>
            <a className="nextstep-title" href={goal.to} style={{ color: 'inherit' }}>{goal.label}</a>
            <div className="nextstep-meta"><Bar value={goal.prog} /><span className="num small" style={{ flex: 'none' }}>{Math.round(goal.prog * 100)}%</span></div>
            {goal.sub && <span className="small muted">{goal.sub}</span>}
          </>
        ) : (
          <>
            <span className="nextstep-title">{rsn ? 'Laat tick. kiezen wat nu het meeste oplevert' : `Koppel je ${cfg.short}-account om te beginnen`}</span>
            <span className="small muted">{rsn ? 'Op basis van je levels, quests en geld. Of maak een doel, dan zie je hier je voortgang.' : 'Vul je RSN in; dan haalt tick. je levels en quests op.'}</span>
          </>
        )}
        <div className="nextstep-actions">
          <a className="btn primary sm" href={href('play')}><Icon name="spark" size={15} /> Wat zal ik nu doen?</a>
          {goal ? <a className="btn sm" href={href('radar')}><Icon name="route" size={15} /> Unlock-radar</a> : <a className="btn sm" href={href('goals')}><Icon name="target" size={15} /> Doel maken</a>}
          {goal && goal.g.type !== 'skill' && goal.g.type !== 'gp' && goal.g.type !== 'item' && <ShowOnMap page={goal.g.title} label={goal.label} />}
        </div>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { game, cfg, rsn, player, loadPlayer, levels, prevVisit, goals, history, settings, questMap, manualQuests, wealth, journal } = useApp();
  const p = player.data;
  const updates = useAsync(() => recentUpdates(game, 6), [game]);
  const m = useMarket(game);
  const items = useMemo(() => buildItems(game, m.mapping, m.latest, m.hour, settings), [game, m.mapping, m.latest, m.hour, settings]);
  const flips = useMemo(() => items.filter((i) => i.margin > 0 && i.vol >= 50 && i.age < 1800 * (game === 'osrs' ? 1 : 6) && i.roi < 40).sort((a, b) => b.profit - a.profit).slice(0, 5), [items, game]);

  const awayDays = prevVisit ? Math.floor((Date.now() - prevVisit) / 864e5) : null;
  const combat = !p ? null : game === 'osrs' ? osrsCombat(levels) : (p.combat || rs3Combat(levels));
  const qDone = p?.quests || (manualQuests && Object.keys(questMap).length) ? Object.values(questMap).filter((v) => v === 'done').length : null;
  const qTotal = p?.quests ? Object.keys(p.quests).length : null;
  const myGoals = (goals || []).filter((g) => g.game === game);
  const v3 = isV3(settings);
  const hasGp = v3 || myGoals.some((g) => g.type === 'gp' || g.type === 'item');
  const book = usePriceBook(hasGp ? game : null);
  const wkey = rsn ? acctKey(game, rsn) : null;
  const wnow = useMemo(() => (hasGp && wealth?.[wkey]?.cash != null && book.data ? wealthNow(wealth[wkey], journal, game, wkey, settings, book.data) : null), [hasGp, wealth, wkey, book.data, journal, game, settings]);
  const skills = p?.skills || [];
  const virtual = virtualOn(settings, game);
  const views = useMemo(() => Object.fromEntries(skills.map((s) => [s.name, skillView(game, s, virtual)])), [skills, game, virtual]);
  const closest = [...skills].filter((s) => !views[s.name].maxed && s.xp != null).sort((a, b) => views[b.name].prog - views[a.name].prog).slice(0, 3);
  const recent = (history || []).filter((h) => h.game === game).slice(0, 5);
  const qList = useAsync(() => (p ? questList(game) : Promise.resolve(null)), [game, !!p]);
  const qp = p ? playerQuestPoints(player, qList.data, questMap) : null;
  const hpName = game === 'rs3' ? 'Constitution' : 'Hitpoints';

  // Voortgang per doel (gedeeld door "Je volgende stap" en de doelenlijst)
  const allRows = myGoals.map((g) => {
    let prog = 0, label = '', sub = '';
    if (g.type === 'skill') {
      const s = skills.find((x) => x.name === g.skill);
      const start = g.startXp ?? 0;
      const target = goalTargetXp(g);
      prog = s?.xp != null ? Math.max(0, Math.min(1, (s.xp - start) / Math.max(1, target - start))) : 0;
      label = goalLabel(g);
      if (s?.xp != null && target > s.xp) sub = `Nog ${nl(Math.ceil(target - s.xp))} XP`;
    } else if (g.type === 'gp' || g.type === 'item') {
      const target = g.type === 'gp' ? g.amount : book.data?.byId?.[g.itemId]?.buy ?? book.data?.byId?.[g.itemId]?.price;
      const have = wnow ? (g.type === 'item' ? wnow.cashNow : wnow.total) : null;
      prog = target && have != null ? Math.max(0, Math.min(1, have / target)) : 0;
      label = g.type === 'gp' ? `${short(g.amount)} wealth` : `Buy ${g.name}`;
      if (target && have != null && target > have) sub = `Nog ${short(target - have)} GP`;
    } else if (g.type === 'plan') {
      const steps = g.steps || [], n = steps.filter((s) => stepDone(s, levels)).length;
      prog = steps.length ? n / steps.length : 0;
      label = g.title;
      if (n < steps.length) sub = `${n} van ${steps.length} stappen klaar`;
    } else {
      const reqs = g.skills || [];
      const ok = reqs.filter((r) => (levels[r.skill] ?? 1) >= r.level).length;
      prog = reqs.length ? ok / reqs.length : 0;
      if (Object.entries(questMap).some(([k, v]) => k.toLowerCase() === String(g.title || '').toLowerCase() && v === 'done')) prog = 1;
      label = g.title;
      if (reqs.length && ok < reqs.length) sub = `${reqs.length - ok} ${reqs.length - ok === 1 ? 'eis' : 'eisen'} te gaan`;
    }
    const to = g.type === 'skill' ? href('skills', g.skill) : g.type === 'gp' || g.type === 'item' ? href('wealth') : g.type === 'plan' ? href('goals') : href('quests', g.title);
    return { g, prog, label, sub, to };
  });
  const goalRows = allRows.slice(0, 4);
  const nextGoal = [...goalRows].filter((r) => r.prog < 1).sort((a, b) => b.prog - a.prog)[0] || null;

  const ask = () => ({
    pagina: '', titel: 'Dashboard',
    vragen: [game === 'rs3' ? TEMPLATES.rs3_vandaag.vraag() : 'Wat zal ik in mijn volgende sessie doen? Geef 3 tot 5 concrete dingen, met waarom en hoe lang ongeveer.', 'Welke level-ups liggen het dichtst bij en wat openen ze?'],
    context: { Game: cfg.short, 'Total level': p?.total?.level, Combat: combat, 'Quests voltooid': qDone },
    data: [
      skills.length ? `Levels: ${skills.filter((x) => x.name !== 'Overall').map((x) => `${x.name} ${x.level}`).join(', ')}` : null,
      goalRows.length ? `Doelen: ${goalRows.map((r) => `${r.label} (${Math.round(r.prog * 100)}%)`).join('; ')}` : null,
      closest.length ? `Bijna een level: ${closest.map((x) => x.name).join(', ')}` : null,
    ].filter(Boolean),
    tools: game === 'rs3' ? ['pathway_next', 'rs3_achievements', 'progress_compare', 'get_notifications'] : ['pathway_next', 'diary_tasks', 'progress_compare'],
  });
  useAskClaude(ask);

  const kpis = [
    ['Total level', p?.total?.level, (v) => nl(v), p?.total?.rank ? `rank ${nl(p.total.rank)}` : cfg.short],
    ['Total XP', p?.total?.xp, (v) => short(v), p ? `${skills.filter((s) => s.level >= skillMax(game, s.name)).length} skills gemaxt` : cfg.short],
    ['Combat level', combat, (v) => nl(v), 'berekend uit je stats'],
    ['Quests completed', qDone, (v) => nl(v), qTotal ? `van ${qTotal} · ${p.questSource}` : qDone != null ? 'handmatig bijgehouden' : 'vink ze af op Quests'],
  ];

  if (v3) {
    const notice = !rsn ? <Onboarding /> : player.error ? <p className="v3-note">{player.error.status === 404 ? <>{rsn} staat niet in de {cfg.short}-hiscores. <a href="#/settings">Pas je RSN aan</a></> : <>De {cfg.short}-hiscores zijn even niet bereikbaar. <button type="button" className="btn sm" onClick={loadPlayer}>Probeer opnieuw</button></>}</p> : null;
    return <V3Home {...{ goalRows, allRows, skills, views, wnow, flips, updates, notice }} />;
  }

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-left rise">
          <div className="eyebrow"><span className="dot live" /><span>{cfg.label}</span><span className="dim">live{p ? ` · stats ${ago(p.fetchedAt)} geleden` : ''}</span></div>
          <h1 className="title">{greeting()}{rsn ? <>, <span className="acc">{rsn}</span></> : ''}</h1>
          <p className="sub">{new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })} · je account in één oogopslag</p>
          {p && <div className="row"><AskButton ask={() => ({ ...ask(), vraag: ask().vragen[0] })} label="Plan voor mijn volgende sessie" title="Vraag AI: een plan voor je volgende sessie" /></div>}
          {p && (
            <div className="orbs" style={{ marginTop: 4 }}>
              <Orb kind="hp" src={cfg.skillIcon(hpName)} value={levels[hpName]} label={hpName} />
              <Orb kind="pray" src={cfg.skillIcon('Prayer')} value={levels.Prayer} label="Prayer" />
              <Orb kind="cmb" src={cfg.skillIcon('Combat')} value={combat} label="Combat" />
              {qp != null && qList.data && <Orb kind="qp" src={wikiFile(game, questIconFile(game))} value={qp} label="Quest points" />}
            </div>
          )}
        </div>
        <NextStep goal={nextGoal} rsn={rsn} />
      </section>

      {!rsn && <Onboarding />}
      {rsn && player.error && (player.error.status === 404
        ? <section className="card rise row wrap between"><span><b>{rsn}</b> niet gevonden in de {cfg.short}-hiscores.</span><a className="btn sm" href="#/settings">RSN aanpassen</a></section>
        : <section className="card rise row wrap between"><span>De {cfg.short}-hiscores zijn even niet bereikbaar{player.data ? '; je ziet je laatst opgehaalde levels' : ''}.</span><button type="button" className="btn sm" onClick={loadPlayer}>Opnieuw proberen</button></section>)}

      {awayDays != null && awayDays >= 2 && (
        <section className="card accent glow rise row wrap between" style={{ gap: 20, padding: 24, overflow: 'hidden' }}>
          <div className="row" style={{ gap: 18, flex: '1 1 420px', minWidth: 0 }}>
            <span className="icon-tile" style={{ width: 52, height: 52, borderRadius: 15, animation: 'float 4s ease-in-out infinite' }}><Icon name="history" size={22} style={{ color: 'var(--acc)' }} /></span>
            <div className="col" style={{ gap: 6, minWidth: 0 }}>
              <span className="eyebrow acc">Comeback-modus</span>
              <span className="hname" style={{ fontSize: 19 }}>Je was {awayDays} dagen weg. Dit is er veranderd.</span>
              <div className="row wrap" style={{ gap: 8 }}>
                {(updates.data || []).filter((u) => !prevVisit || new Date(u.date).getTime() > prevVisit).slice(0, 4).map((u) => (
                  <a key={u.title} className="tag acc" href={wikiHref(u.title)}>{u.title.replace(/^Update:/, '')}</a>
                ))}
                {updates.data && !updates.data.some((u) => new Date(u.date).getTime() > prevVisit) && <span className="tag">Geen nieuwe updates gevonden</span>}
              </div>
            </div>
          </div>
          <a className="btn primary" href={href('goals')}>Hervat je doelen <Icon name="arrow" size={15} /></a>
        </section>
      )}

      <section className="statstrip rise" style={{ animationDelay: '.12s' }} aria-label="Kerncijfers">
        {kpis.map(([l, v, f, sub]) => (
          <div key={l}>
            <span className="lbl">{l}</span>
            <span className="val num">{p ? <CountUp value={v} format={f} /> : player.loading ? <Skel h={30} w="60%" /> : '–'}</span>
            <span className="sub">{sub}</span>
          </div>
        ))}
      </section>

      <section className="grid g2">
        <div className="card rise col" style={{ animationDelay: '.25s' }}>
          <div className="row between">
            <h2 className="h">Best flips now</h2>
            <a href={href('ge')} className="small" style={{ fontWeight: 600 }}>GE-terminal →</a>
          </div>
          {!m.mapping && !m.error && <div className="col" style={{ gap: 8 }}>{[0, 1, 2, 3].map((i) => <Skel key={i} h={50} />)}</div>}
          {m.error && <span className="muted small">Prijzen niet bereikbaar.</span>}
          <div className="col" style={{ gap: 2 }}>
            {flips.map((f, i) => (
              <a key={f.id} href={href('ge') + `?item=${f.id}`} className="list-row rise" style={delay(i, 0.3, 0.06)}>
                <ItemIcon item={f} />
                <div className="grow col" style={{ gap: 2, minWidth: 0 }}>
                  <span className="trunc" style={{ fontWeight: 600 }}>{f.name}</span>
                  <span className="small muted">marge na tax <span className="mono" style={{ color: 'var(--tx)' }}>{short(f.margin)}</span> · limit {f.limit ? nl(f.limit) : '?'}</span>
                </div>
                <div className="col" style={{ alignItems: 'flex-end', gap: 1 }}>
                  <span className="mono up" style={{ fontWeight: 600 }}><Gp value={f.profit} sign size={15} /></span>
                  <span className="small dim">per 4 uur</span>
                </div>
              </a>
            ))}
          </div>
        </div>

        <div className="card rise col" style={{ animationDelay: '.3s' }}>
          <div className="row between">
            <h2 className="h">Your goals</h2>
            <a href={href('goals')} className="small" style={{ fontWeight: 600 }}>Alle doelen →</a>
          </div>
          {!myGoals.length && <Empty icon="target" title="Nog geen doelen" action={<a className="btn sm primary" href={href('goals')}>Add goal</a>}>Maak van een quest of skill-level een doel; tick. knipt het op in stappen.</Empty>}
          <div className="col" style={{ gap: 12 }}>
            {goalRows.map(({ g, prog, label, to }, i) => (
              <a key={g.id} href={to} className="list-row rise" style={{ ...delay(i, 0.35, 0.06), flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                <div className="row between"><span className="row" style={{ gap: 10, fontWeight: 600 }}>{g.type === 'skill' ? <SkillIcon skill={g.skill} size={18} /> : <Icon name={g.type === 'gp' || g.type === 'item' ? 'coins' : 'quest'} size={16} style={{ color: 'var(--acc)' }} />}{label}</span><span className="mono small acc">{Math.round(prog * 100)}%</span></div>
                <Bar value={prog} />
              </a>
            ))}
          </div>
        </div>
      </section>

      {p && (
        <section className="card rise" style={{ animationDelay: '.35s' }}>
          <div className="row wrap between" style={{ marginBottom: 14 }}>
            <div className="col" style={{ gap: 2 }}>
              <h2 className="h">Skills</h2>
              <span className="small muted">Balk = voortgang naar volgend {virtual ? 'virtueel ' : ''}level (gemaxt: naar 200M XP) · klik voor de skill guide</span>
            </div>
            {closest.length > 0 && <span className="small muted">Closest to level: {closest.map((c) => <b key={c.name} style={{ color: 'var(--tx)' }}> {c.name}</b>)}</span>}
          </div>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(172px, 1fr))', gap: 10 }}>
            {skills.map((s, i) => (
              <a key={s.name} href={href('skills', s.name)} className={`skill-tile rise ${views[s.name].realMaxed ? 'maxed' : ''}`} style={delay(i, 0.4, 0.02)} title={s.xp != null ? (views[s.name].toNext != null ? `${s.name}: ${nl(views[s.name].toNext)} XP tot ${views[s.name].shown + 1 > views[s.name].cap ? 'virtueel ' : ''}level ${views[s.name].shown + 1}` : `${s.name}: ${nl(s.xp)} / 200.000.000 XP`) : s.name}>
                <div className="row between" style={{ gap: 8 }}>
                  <span className="row" style={{ gap: 8, fontSize: 13, color: 'var(--tx2)', minWidth: 0 }}><SkillIcon skill={s.name} size={18} /><span className="trunc">{s.name}</span></span>
                  <span className="row" style={{ gap: 6, flex: 'none' }}>
                    {views[s.name].realMaxed && <img className="skill-cape" src={wikiFile(game, skillCapeFile(game, s.name))} alt="" referrerPolicy="no-referrer" style={{ height: 20 }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                    <span className="num" style={{ fontSize: views[s.name].shown >= 100 ? 17 : 19, color: views[s.name].realMaxed ? 'var(--acc)' : undefined }}>{views[s.name].shown}</span>
                  </span>
                </div>
                <Bar value={views[s.name].prog} color={SKILL_COLORS[s.name]} />
              </a>
            ))}
          </div>
        </section>
      )}

      <section className="grid g2">
        <div className="card rise col" style={{ animationDelay: '.4s' }}>
          <h2 className="h">Game updates</h2>
          {updates.loading && <div className="col" style={{ gap: 8 }}>{[0, 1, 2].map((i) => <Skel key={i} h={36} />)}</div>}
          {updates.data && !updates.data.length && <span className="muted small">Geen updates gevonden.</span>}
          <div className="col" style={{ gap: 2 }}>
            {(updates.data || []).map((u, i) => (
              <a key={u.title} className="list-row rise" style={delay(i, 0.45, 0.05)} href={wikiHref(u.title)}>
                <span className="dot" style={{ background: prevVisit && new Date(u.date).getTime() > prevVisit ? 'var(--acc)' : 'var(--dim)' }} />
                <span className="grow trunc">{u.title.replace(/^Update:/, '')}</span>
                <span className="small dim">{new Date(u.date).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}</span>
              </a>
            ))}
          </div>
        </div>
        <div className="card rise col" style={{ animationDelay: '.45s' }}>
          <h2 className="h">{game === 'rs3' && p?.activities?.length ? 'Recente activiteit' : p?.activities?.length ? 'Boss- & activiteit-scores' : 'Recent bekeken'}</h2>
          <div className="col" style={{ gap: 2 }}>
            {game === 'rs3' && p?.activities?.length ? p.activities.slice(0, 6).map((a, i) => (
              <div key={i} className="list-row rise" style={delay(i, 0.5, 0.05)}>
                <span className="dot" style={{ background: 'var(--acc)' }} />
                <span className="grow col" style={{ gap: 1, minWidth: 0 }}><span className="trunc">{a.text}</span><span className="small dim trunc">{a.date}</span></span>
              </div>
            )) : p?.activities?.length ? [...p.activities].sort((a, b) => b.score - a.score).slice(0, 6).map((a, i) => (
              <a key={a.name} className="list-row rise" style={delay(i, 0.5, 0.05)} href={wikiHref(a.name)}>
                <Icon name="flame" size={16} style={{ color: 'var(--acc)' }} />
                <span className="grow trunc">{a.name}</span>
                <span className="mono">{nl(a.score)}</span>
              </a>
            )) : recent.length ? recent.map((h, i) => (
              <a key={h.title} className="list-row rise" style={delay(i, 0.5, 0.05)} href={h.kind === 'quest' ? href('quests', h.title) : wikiHref(h.title)}>
                <Icon name={h.kind === 'quest' ? 'quest' : 'book'} size={16} style={{ color: 'var(--mut)' }} />
                <span className="grow trunc">{h.title}</span>
                <span className="small dim">{ago(h.at)}</span>
              </a>
            )) : <span className="muted small">Nog niets. Zoek iets via de balk bovenaan (Ctrl K).</span>}
          </div>
        </div>
      </section>
    </div>
  );
}
