// Skill guide (RS3, nieuw ontwerp): één keuze tegelijk, met de plek erbij, en daaronder je weg naar boven.
import { curGame } from '../../lib/games.js';
import { useBack } from '../../lib/scroll.js';
import { useEffect, useMemo } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useTraining, advise, fmtXph, fmtHours, hoursTo, EFFORT } from '../../lib/training.js';
import { skillPath } from '../../lib/methodart.js';
import { artOf } from '../../lib/trainnow.js';
import { fine } from '../../lib/stages.js';
import { useScene } from '../../lib/scene.js';
import { skillScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { xpFor } from '../../lib/xp.js';
import { nl, short } from '../../lib/format.js';
import { Skel } from '../ui.jsx';
import ShowOnMap from '../ShowOnMap.jsx';
import { hideImg } from './TopNav.jsx';
import TrainPanel from './TrainPanel.jsx';

const NAME = { best: 'Beste keuze', afk: 'Rustig', cheap: 'Goedkoop', iron: 'Ironman', alt: 'Ook goed' };
const missList = (l) => l.filter((x) => !x.unknown).map((x) => (x.quest ? `${x.partial ? 'een deel van ' : ''}${x.quest}` : `${x.skill} ${x.need}`));

export default function SkillPath({ skill, level, xp, target, actions, children, fallback }) {
  const { player, questMap, settings } = useApp();
  const t = useTraining(curGame());
  const levels = useMemo(() => Object.fromEntries((player.data?.skills || []).map((s) => [s.name, s.level])), [player.data]);
  const iron = settings.acct?.[curGame()]?.iron ?? player.data?.ironman ?? false;
  const a = useMemo(() => (t.data ? advise({ ...t.data, skills: { ...t.data.skills, [skill]: t.data.skills?.[skill] && { ...t.data.skills[skill], methods: fine(skill, t.data.skills[skill].methods) } } }, { game: curGame(), skill, level, xp, levels, quests: questMap, iron }) : null), [t.data, skill, level, xp, levels, questMap, iron]);
  const opts = useMemo(() => (a ? [...(a.main ? [['best', NAME.best, a.main]] : []), ...a.picks.filter((p) => p.kind !== 'best').map((p) => [p.kind, NAME[p.kind], p.m]), ...(a.blocked ? [['goal', 'Speel dit vrij', a.blocked]] : [])] : []), [a]);
  const [k, setK] = useBack('SkillPath.k', 'best');
  useEffect(() => setK('best'), [skill]);
  const m = (opts.find((o) => o[0] === k) || opts[0])?.[2], art = artOf(skill, m), base = skillScene(skill);
  useScene(art.bg && base ? { ...base, key: `plek:${art.bg}`, img: wikiFile(curGame(), art.bg), remote: true } : base);
  const path = useMemo(() => (a ? skillPath(a.s.methods, a.level, a.cap, iron) : []), [a, iron]);
  if (t.loading && !t.data) return <div className="page"><Skel h={520} /></div>;
  if (!m) return fallback;
  const nx = level && level < a.cap ? xpFor(level + 1, skill) - (xp ?? 0) : null, miss = missList(m.missing), go = target && xp != null ? Math.min(target, m.to >= a.cap ? a.cap : m.to) : null;
  const h = go > (level || 1) ? hoursTo(m, xp, xpFor(go, skill)) : null;
  return (
    <div className="page sp">
      <section className="sp-hero">
        {art.fig && <img key={art.fig} className={`fg ${/detail\.png$/.test(art.fig) ? 'item' : ''}`} src={wikiFile(curGame(), art.fig)} alt="" referrerPolicy="no-referrer" onError={hideImg} />}
        <p className="sp-top"><a href={href('skills')}>Skills</a><strong>{skill} {level ?? ''}</strong>{nx > 0 && <span>Nog {nl(nx)} XP tot level {level + 1}</span>}</p>
        <h1>{m.title}</h1>
        <p className="x">{m.xph ? `${fmtXph(m.xph, short)} XP per uur` : EFFORT[m.effort]}</p>
        <p>{m.where && m.where !== 'n.v.t.' ? `${m.where.charAt(0).toUpperCase()}${m.where.slice(1)}. ` : ''}{m.how || m.why.split(/(?<=[.!?]) (?=[A-Z])/).slice(0, 2).join(' ')}{h ? ` Zo ben je in ongeveer ${fmtHours(h)} level ${go}.` : ''}</p>
        {miss.length > 0 && <p className="miss">Je mist nog {miss.join(' en ')}.</p>}
        {opts.length > 1 && <div className="wst-pick" role="group" aria-label="Hoe wil je trainen?">{opts.map(([key, l]) => <button key={key} type="button" aria-pressed={(opts.find((o) => o[0] === k) || opts[0])[0] === key} onClick={() => setK(key)}>{l}</button>)}</div>}
        <div className="row wrap" style={{ gap: 10 }}>{art.page && <ShowOnMap page={art.page} label={m.title} className="btn primary">Breng me naar {art.page.replace(/ \(.*/, "")}</ShowOnMap>}{level < a.cap && <a className="btn" href={`${href('tools')}?skill=${encodeURIComponent(skill)}`}>Reken uit tot {level < 99 ? 99 : a.cap}</a>}{actions}</div>
      </section>
      <TrainPanel skill={skill} level={level} xp={xp} />
      {path.length > 1 && <section className="col" style={{ gap: 14 }}><h2 className="h">Je weg naar boven</h2><ol className="sp-road">{path.map((s) => { const v = artOf(skill, s.m); return <li key={s.m.id} className={s.now ? 'nu' : a.level >= s.to ? 'oud' : ''} style={{ '--m': Math.max(11, s.to - s.from) }} title={`${s.from} tot ${s.to}: ${s.m.title}`}><img src={v.bg ? wikiFile(curGame(), v.bg) : base?.img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { const i = e.currentTarget; if (!base || i.dataset.f) i.style.visibility = 'hidden'; else { i.dataset.f = '1'; i.src = base.img; } }} /><b>{s.m.title.replace(/ \(.*/, '')}</b><span>{s.from} tot {s.to}{s.now ? ', hier ben je nu' : ''}</span></li>; })}</ol></section>}
      {children}
    </div>
  );
}
