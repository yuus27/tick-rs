// Goals (RS3, nieuw ontwerp): elk goal is een beeld dat van onder naar boven inkleurt.
import { artUrl } from '../../lib/places.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../lib/store.jsx';
import { useBosses } from '../../lib/useBosses.js';
import { useBossGoal } from '../../lib/useBossGoal.js';
import { useBrain } from '../../lib/useBrain.js';
import { useQuestPlan } from '../../lib/useQuestPlan.js';
import { useTraining, advise, fmtXph, hoursTo, fmtHours } from '../../lib/training.js';
import { goalTargetXp, parseXp } from '../../lib/xptrack.js';
import { goalScene, wallOrder, wallTitle, wallLead } from '../../lib/today.js';
import { missText } from '../../lib/titles.js';
import { bossName } from '../../lib/bosses.js';
import { stepDone } from '../../lib/goals.js';
import { useScene } from '../../lib/scene.js';
import { skillScene, bossScene, placeScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl, short } from '../../lib/format.js';
import { skillMax, curGame } from '../../lib/games.js';
import { reducedMotion } from '../../lib/motion.js';
import { hideImg } from './TopNav.jsx';
import Proposals from './Proposals.jsx';
import { pic, swapImg } from '../../lib/pic.js';

export const fallImg = (e) => { const im = e.currentTarget; if (im.dataset.f) im.style.visibility = 'hidden'; else { im.dataset.f = '1'; swapImg(im, artUrl(curGame(), 'avontuur')); } };
const date = (t) => new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });

function NewGoal({ close, levels, addSkill, addQuest, planForm, gpForm, quests, plan }) {
  const { cfg } = useApp();
  const { plan: ladder } = useBosses();
  const bossGoal = useBossGoal();
  const [tab, setTab] = useState('Skill'), [skill, setSkill] = useState(null), [to, setTo] = useState(''), [q, setQ] = useState('');
  const box = useRef(null);
  useEffect(() => { const back = document.activeElement, f = (e) => e.key === 'Escape' && close(); box.current?.focus(); window.addEventListener('keydown', f); return () => { window.removeEventListener('keydown', f); back?.focus?.(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = skill ? levels[skill] || 1 : 1;
  const top = skill ? skillMax(curGame(), skill) : 99;
  const sugg = [...new Set([Math.ceil((cur + 1) / 10) * 10, Math.ceil((cur + 11) / 10) * 10, 99, top])].filter((x) => x > cur && x <= top).sort((a, b) => a - b);
  const find = q.trim().toLowerCase();
  const ql = (quests || []).filter((x) => plan?.missing && x.n in plan.missing && x.im && (!find || x.n.toLowerCase().includes(find)));
  const order = new Map((plan?.route || []).map((x, i) => [x.n, i]));
  const list = [...ql].sort((a, b) => (order.get(a.n) ?? 99) - (order.get(b.n) ?? 99) || a.n.localeCompare(b.n)).slice(0, 12);
  const submit = (e) => { e.preventDefault(); if (addSkill(skill, to)) close(); };
  return createPortal(
    <div className="gw-dlg" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div role="dialog" aria-modal="true" aria-label="Nieuw goal" tabIndex={-1} ref={box}>
        <div className="row between"><h2>Waar wil je naartoe?</h2><button type="button" className="btn" onClick={close}>Sluiten</button></div>
        <div className="wst-pick" role="group" aria-label="Soort goal">{['Skill', ...(curGame() === 'rs3' ? ['Boss'] : []), 'Quest', 'GP of item', 'Eigen plan'].map((k) => <button key={k} type="button" aria-pressed={k === tab} onClick={() => { setTab(k); setSkill(null); }}>{k}</button>)}</div>
        {tab === 'Skill' && !skill && <div className="gw-new">{cfg.skills.map((s) => <button key={s} type="button" onClick={() => { setSkill(s); const c = levels[s] || 1; setTo(String(Math.min(skillMax(curGame(), s), Math.ceil((c + 1) / 10) * 10))); }}><img {...pic(skillScene(s)?.img)} alt="" loading="lazy" onError={fallImg} /><span>{s}<small>nu {levels[s] ?? 1}</small></span></button>)}</div>}
        {tab === 'Skill' && skill && <form className="gw-lvl" onSubmit={submit}><img src={skillScene(skill)?.img} alt="" onError={fallImg} /><div><h3>{skill}, tot welk level?</h3><div className="wst-pick">{sugg.map((n) => <button key={n} type="button" aria-pressed={String(n) === to} onClick={() => setTo(String(n))}>{n}</button>)}</div>
          <label>Of zelf: level of XP<input className="input" value={to} onChange={(e) => setTo(e.target.value)} placeholder="85 of 50m" inputMode="decimal" /></label>
          <div className="row" style={{ gap: 10 }}><button type="submit" className="btn primary" disabled={!parseXp(to)}>Zet dit goal</button><button type="button" className="btn" onClick={() => setSkill(null)}>Andere skill</button></div></div></form>}
        {tab === 'Boss' && <div className="gw-new">{(ladder?.list || []).filter((x) => x.status !== 'done').slice(0, 16).map((x) => <button key={x.b.key} type="button" onClick={() => { bossGoal(x); close(); }}><img {...pic(bossScene(x.b.key).img)} alt="" loading="lazy" onError={fallImg} /><img className="fg" {...pic(`/api/art/rs3-boss-${x.b.key}`)} alt="" loading="lazy" onError={hideImg} /><span>{bossName(x.b)}</span></button>)}</div>}
        {tab === 'Quest' && <><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek een quest" aria-label="Zoek een quest" /><div className="gw-new">{list.map((x) => <button key={x.n} type="button" onClick={() => { addQuest(x.n); close(); }}><img {...pic(wikiFile(curGame(), x.im))} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallImg} /><span>{x.n}</span></button>)}{!list.length && <p>{quests ? 'Geen open quest gevonden.' : 'Quests ophalen…'}</p>}</div></>}
        {tab === 'GP of item' && <div className="gw-form">{gpForm(close)}</div>}
        {tab === 'Eigen plan' && <div className="gw-form">{planForm(close)}</div>}
      </div>
    </div>, document.body);
}

export default function GoalWall({ active, achieved, goalName, levels, wnow, gpRate, addSkill, addQuest, gpForm, planForm, onDone, onDelete, onReopen, renderMore, askButton }) {
  const { player, questMap } = useApp();
  const { brain, plan, questData: data } = useBrain();
  const training = useTraining(curGame());
  const [sel, setSel] = useState(null), [add, setAdd] = useState(false), [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), 60); return () => clearTimeout(t); }, []);
  const im = (t) => { const f = data.data?.quests?.find((x) => x.n === t)?.im; return f ? wikiFile(curGame(), f) : null; };
  const rows = useMemo(() => wallOrder(active.map((r) => {
    if (r.type !== 'quest') return r;
    const known = plan?.missing && r.title in plan.missing, miss = known ? plan.missing[r.title] : null;
    const ready = known && !!miss && !miss.levels.length && !miss.quests.length && !miss.qp;
    return { ...r, miss, known, ready, prog: ready ? 1 : r.prog };
  })), [active, plan]);
  const lead = wallLead(rows, brain?.order.find((x) => x.goal && brain.of(x.kind) === x)?.goal.id), cur = rows.find((r) => r.id === sel) || lead;
  const scenes = useMemo(() => new Map(rows.map((r) => [r.id, goalScene(r, r.type === 'quest' ? im(r.title) : null)])), [rows, data.data]); // eslint-disable-line react-hooks/exhaustive-deps
  useScene(cur ? scenes.get(cur.id) : placeScene(curGame(), 'avontuur'));

  // Wat is er nog nodig, en wat is de volgende stap?
  const info = (r) => {
    if (r.type === 'skill') {
      const xp = player.data?.skills?.find((x) => x.name === r.skill)?.xp, a = r.cur ? advise(training.data, { game: curGame(), skill: r.skill, level: r.cur, xp, levels, quests: questMap, iron: false })?.main : null;
      const h = a && xp != null ? hoursTo(a, xp, goalTargetXp(r)) : null;
      return { left: r.left == null ? 'Vul je RSN in' : r.left ? `Nog ${short(r.left)} XP` : 'Gehaald', text: `Nu level ${r.cur ?? '?'}.${a ? ` Nu het best: ${a.title}${a.xph ? `, ${fmtXph(a.xph, short)} XP per uur` : ''}.${h && a.to >= r.level ? ` Dat is ongeveer ${fmtHours(h)}.` : ''}` : ''}`, cta: 'Bekijk de route', to: href('skills', r.skill) };
    }
    if (r.type === 'gp' || r.type === 'item') return { left: r.left == null ? 'Vul je cash in bij Wealth' : r.left ? `Nog ${short(r.left)} gp` : 'Je hebt genoeg', text: r.have == null ? 'Dan telt tick. voor je mee.' : `Je hebt ${short(r.have)}${r.type === 'item' ? ' cash' : ''}.${r.eta ? ` In dit tempo ben je er rond ${new Date(r.eta).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}.` : gpRate != null && gpRate <= 0 && r.left ? ' Je wealth groeit nu niet.' : ''}`, cta: r.have == null ? 'Naar Wealth' : 'Bekijk Money making', to: r.have == null ? '#/wealth' : '#/money' };
    if (r.type === 'quest') return { left: r.ready ? 'Je kunt beginnen' : r.known ? missText({ miss: r.miss, ready: false }).replace(/^Je mist nog/, 'Nog nodig:') : r.reqs?.some((x) => !x.ok) ? `Nog nodig: ${r.reqs.filter((x) => !x.ok).slice(0, 2).map((x) => `${x.skill} ${x.level}`).join(' en ')}` : 'Controleer zelf de eisen', text: r.ready ? 'Je hebt alles wat je nodig hebt.' : '', cta: 'Open de quest', to: href('quests', r.title) };
    const steps = r.steps || [], next = steps.find((s) => !stepDone(s, levels));
    return { left: `${steps.filter((s) => stepDone(s, levels)).length} van ${steps.length} stappen klaar`, text: next ? `Hierna: ${next.text}.` : 'Alles is klaar.', cta: next?.skill ? `Naar ${next.skill}` : null, to: next?.skill ? href('skills', next.skill) : null };
  };
  const i = cur ? info(cur) : null;
  const label = (r) => (r.ready ? 'Nu' : `${Math.floor(r.prog * 100)}%`);
  return (
    <div className="page gw">
      <header className="nx-hd"><h1>{rows.length || !player.data ? wallTitle(rows, goalName, lead) : 'Drie dingen die nu bij je passen'}</h1><p>{rows.length ? 'Hoe dichter je bij een goal komt, hoe meer kleur het beeld krijgt.' : player.data ? 'Kies er een, of bedenk zelf iets. tick. houdt bij hoe ver je bent.' : 'Kies een skill, boss, quest of bedrag. tick. houdt bij hoe ver je bent.'}</p></header>
      {!rows.length && <Proposals {...{ plan, addSkill, addQuest }} quests={data.data?.quests} training={training.data} fall={fallImg} />}
      {rows.length > 0 && <div className="gw-wall" role="group" aria-label="Je goals">{rows.map((r) => { const s = scenes.get(r.id), x = info(r), n = goalName(r); return (
        <button key={r.id} type="button" aria-pressed={r === cur} aria-label={`${n}, ${label(r)}`} style={{ '--p': `${on ? Math.max(r.prog * 100, 0) : 0}%`, '--c': s.accent }} onClick={(e) => { setSel(r.id); e.currentTarget.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }); }}>
          <img src={s.img} alt="" referrerPolicy="no-referrer" onError={fallImg} /><span className="col" aria-hidden="true"><img src={s.img} alt="" referrerPolicy="no-referrer" onError={fallImg} /></span>{s.fig && r.type === 'plan' && <img className="fg" src={s.fig} alt="" onError={hideImg} />}
          <span className="pc">{label(r)}</span><span className="v">{n}</span><span className="o"><b>{n}</b><span><strong>{x.left}.</strong> {x.text}</span></span>
        </button>); })}</div>}
      <div className="row wrap gw-act">
        {cur && i.to && <a className="btn primary" href={i.to}>{i.cta}</a>}
        <button type="button" className={`btn ${cur || player.data ? '' : 'primary'}`} onClick={() => setAdd(true)}>{cur || !player.data ? 'Nieuw goal' : 'Zelf iets kiezen'}</button>
        {cur && <><button type="button" className="btn" onClick={() => onDone(cur.id)}>Vink af</button><button type="button" className="btn" onClick={() => onDelete(cur.id)}>Verwijder</button>{askButton(cur)}</>}
      </div>
      {cur && renderMore(cur)}
      {achieved.length > 0 && <details className="nx-more"><summary>Al gehaald: {achieved.length} {achieved.length === 1 ? 'goal' : 'goals'}</summary><ul className="gw-done">{achieved.map((r) => <li key={r.id}><b>{goalName(r)}</b> {date(r.doneAt)}<button type="button" className="btn sm ghost" onClick={() => onReopen(r.id)}>Heropenen</button><button type="button" className="btn sm ghost" onClick={() => onDelete(r.id)}>Verwijder</button></li>)}</ul></details>}
      {add && <NewGoal close={() => setAdd(false)} levels={levels} addSkill={addSkill} addQuest={addQuest} gpForm={gpForm} planForm={planForm} quests={data.data?.quests} plan={plan} wnow={wnow} />}
    </div>
  );
}
