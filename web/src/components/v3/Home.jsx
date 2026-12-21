import { useMemo } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useQuestPlan } from '../../lib/useQuestPlan.js';
import { useSession } from '../../lib/useSession.js';
import { artUrl } from '../../lib/places.js';
import { wikiFile } from '../../lib/theme.js';
import { SkillIcon, Bar, Skel } from '../ui.jsx';
import { href, wikiHref } from '../../lib/router.js';
import { nl, short, greeting } from '../../lib/format.js';
import { hideImg } from './TopNav.jsx';

const COMBAT = new Set(['Attack', 'Strength', 'Defence', 'Constitution', 'Hitpoints', 'Ranged', 'Magic', 'Prayer', 'Necromancy', 'Slayer', 'Summoning']);

// Laatste dag waarop je speelde: XP opgeteld, plus de grootste levelsprong
function lastDay(hist) {
  if (!hist.length) return null;
  const last = hist.reduce((a, h) => (h.start > a.start ? h : a), hist[0]);
  const key = new Date(last.start).toDateString();
  const list = hist.filter((h) => new Date(h.start).toDateString() === key);
  const sk = {};
  for (const h of list) for (const s of h.skills || []) { const k = (sk[s.skill] ||= { skill: s.skill, xp: 0, from: s.from, to: s.to }); k.xp += s.xp || 0; k.from = Math.min(k.from, s.from); k.to = Math.max(k.to, s.to); }
  const all = Object.values(sk).sort((a, b) => b.xp - a.xp);
  const diff = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(last.start).setHours(0, 0, 0, 0)) / 864e5);
  return { label: diff === 0 ? 'Vandaag' : diff === 1 ? 'Gisteren' : `Je speelde ${diff} dagen geleden`, xp: list.reduce((a, h) => a + (h.xp || 0), 0), top: all[0], jump: all.find((s) => s.to > s.from) };
}

export default function Home({ nextGoal, goalRows, skills, views, closest, wnow, flips, updates, notice }) {
  const { game, cfg, rsn, player, sessions } = useApp();
  const { active, start } = useSession();
  const { plan } = useQuestPlan('zwak', !!rsn);
  const day = useMemo(() => lastDay((sessions?.history || []).filter((h) => h.game === game)), [sessions, game]);
  // Waar gaat het vandaag om? Je doel, anders de skill waar je het laatst aan werkte, anders wat het dichtst bij een level is
  const focus = [day?.top?.skill, closest[0]?.name].map((n) => views[n]).find((v) => v?.toNext) || null;
  const hero = nextGoal ? { title: nextGoal.sub ? `${nextGoal.sub} tot ${nextGoal.label}` : nextGoal.label, prog: nextGoal.prog, a: 'Start', b: nextGoal.label, to: nextGoal.to, skill: nextGoal.g.skill }
    : focus ? { title: `Nog ${focus.toNext >= 1e4 ? short(focus.toNext, 0) : nl(focus.toNext)} XP tot ${focus.name} ${focus.shown + 1}`, prog: focus.prog, a: focus.shown, b: focus.shown + 1, to: href('skills', focus.name), skill: focus.name } : null;
  const q = plan?.route[0];
  const j = q?.jumps[0];
  const flip = flips[0];
  return (
    <div className="page v3-home">
      <section className="v3-hero">
        {(!hero?.skill || COMBAT.has(hero.skill)) && <img className="v3-held" src={artUrl(game, 'held')} alt="" onError={hideImg} />}
        <p>{greeting()}{rsn ? '' : ', welkom bij tick.'}</p>
        <h1>{hero ? <a href={hero.to}>{hero.title}</a> : player.loading ? <Skel h={150} w="80%" /> : rsn ? 'Waar ga je vandaag heen?' : 'Koppel je account en we kunnen op pad'}</h1>
        <div className="row wrap" style={{ gap: 10 }}>
          {rsn ? (active ? <a className="btn primary" href="#/sessions">Bekijk je sessie</a> : <button type="button" className="btn primary" onClick={() => start()}>Start sessie</button>) : <a className="btn primary" href="#/settings">Vul je RSN in</a>}
          <a className="btn" href={href('play')}>Wat zal ik doen?</a>
        </div>
      </section>
      {hero && <div className="v3-line"><div role="progressbar" aria-label={hero.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hero.prog * 100)}><i style={{ width: `${Math.max(0.5, hero.prog * 100)}%` }} /></div><span>{hero.a}</span><span>{hero.b}</span></div>}
      {notice}
      <section className="v3-now">
        {game === 'rs3' && q ? (
          <a href={href('questroute')} className="v3-quest">{q.im && <img src={wikiFile('rs3', q.im)} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}<span><small>Volgende quest</small><b>{q.n}</b>{j && (j.to > j.from ? <>{j.skill} van {j.from} naar <strong className="up">{j.to}</strong></> : `${nl(j.xp)} ${j.skill}-XP`)}</span></a>
        ) : <a href={href('quests')}><small>Quests</small><b>Volgende quest</b>Bekijk de beste volgorde</a>}
        <a href={href('wealth')}><small>Vermogen</small><b>{wnow ? `${short(wnow.total, 1)} gp` : 'Nog niet ingevuld'}</b>{wnow ? `Waarvan ${short(wnow.cashNow, 1)} in cash` : 'Vul je cash in, dan houdt tick. het bij'}</a>
        <a href={flip ? `${href('ge')}?item=${flip.id}` : href('ge')}><small>Beste flip nu</small><b>{flip ? flip.name : 'Prijzen laden'}</b>{flip && `Tot ${short(flip.profit)} per vier uur`}</a>
        <a href={href('sessions')}><small>{day?.label || 'Sessies'}</small><b>{day ? `+${short(day.xp)} XP` : 'Nog geen sessie'}</b>{day?.jump ? `${day.jump.skill} ging van ${day.jump.from} naar ${day.jump.to}` : 'tick. meet je XP terwijl je speelt'}</a>
      </section>
      {skills.length > 0 && <nav className="v3-levels" aria-label="Je levels">{cfg.skills.map((n) => views[n]).filter(Boolean).map((v) => <a key={v.name} href={href('skills', v.name)} title={`${v.name}${v.toNext != null ? `: nog ${nl(v.toNext)} XP` : ''}`}><SkillIcon skill={v.name} size={24} /><span className="sr-only">{v.name}</span><b className={v.realMaxed ? 'acc' : v.shown <= 1 ? 'dim' : ''}>{v.shown ?? '–'}</b></a>)}</nav>}
      <section className="v3-two">
        <div><h2 className="h">Je doelen</h2>
          {goalRows.map((r) => <a key={r.g.id} href={r.to} className="v3-goal"><span>{r.label}</span><span>{Math.round(r.prog * 100)}%</span><Bar value={r.prog} /></a>)}
          <a className="btn sm" href={href('goals')} style={{ alignSelf: 'flex-start' }}>{goalRows.length ? 'Alle doelen' : 'Maak je eerste doel'}</a></div>
        <div><h2 className="h">Nieuw in de game</h2>
          {(updates.data || []).map((u) => <a key={u.title} className="v3-upd" href={wikiHref(u.title)}><span>{u.title.replace(/^Update:/, '')}</span><span className="muted">{new Date(u.date).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}</span></a>)}</div>
      </section>
    </div>
  );
}
