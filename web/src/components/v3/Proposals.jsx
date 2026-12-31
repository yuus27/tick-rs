// Goals zonder goals (RS3): drie voorstellen die bij je account passen. Eén klik en hij staat erbij.
import { curGame } from '../../lib/games.js';
import { artUrl } from '../../lib/places.js';
import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useBossBoard } from '../../lib/usePrep.js';
import { useBosses } from '../../lib/useBosses.js';
import { useBossGoal } from '../../lib/useBossGoal.js';
import { useAch } from '../../lib/useAch.js';
import { capeGoals } from '../../lib/cape.js';
import { questStatus } from '../../lib/wiki.js';
import { propose } from '../../lib/propose.js';
import { skillScene, bossScene } from '../../lib/world.js';
import { wikiFile, skillCapeFile } from '../../lib/theme.js';
import { Skel } from '../ui.jsx';
import { hideImg } from './TopNav.jsx';

export default function Proposals({ plan, quests, training, addSkill, addQuest, fall }) {
  const { player, questMap, settings, update, toast, rsn, levels } = useApp();
  const bosses = useBosses(), ladder = bosses.plan, { next } = useBossBoard(bosses), bossGoal = useBossGoal(), { judged } = useAch();
  const [at, setAt] = useState([0, 0, 0]);
  const iron = settings.acct?.[curGame()]?.iron ?? player.data?.ironman ?? false;
  const rows = useMemo(() => (player.data?.skills?.length && training ? propose({ next, skills: player.data.skills, training, ladder, route: plan?.route || [], quests: quests || [], questMap, iron, judged, cape: judged ? capeGoals(judged) : null, kills: Object.fromEntries((ladder?.list || []).map((x) => [x.b.key, x.kills || 0])), questDone: (n) => { const s = questStatus(questMap, n); return s == null ? null : s === 'done'; } }) : null), [player.data, training, ladder, next, plan, quests, questMap, iron, judged]);
  if (!rsn || (!player.data && player.error)) return null;
  if (!rows) return <Skel h={420} />;
  const take = (g) => {
    if (g.type === 'skill') { if (addSkill(g.skill, String(g.level))) toast(`${g.name} staat bij je Goals`, 'ok'); }
    else if (g.type === 'quest') { addQuest(g.title); toast(`${g.title} staat bij je Goals`, 'ok'); }
    else if (g.type === 'boss') bossGoal(g.x);
    else { const id = Date.now().toString(36); update('goals', (l) => [...(l || []), { id, type: 'plan', game: curGame(), title: g.title, steps: g.steps.map((t, i) => ({ id: `${id}${i}`, text: t })), createdAt: Date.now() }]); toast(`${g.title} staat bij je Goals`, 'ok'); }
  };
  const fig = (g) => (g.cape ? wikiFile(curGame(), skillCapeFile(curGame(), g.cape).replace('.png', ' detail.png')) : g.capeGoal ? wikiFile(curGame(), 'Completionist cape detail.png') : g.boss ? bossScene(g.boss).fig : g.skill ? skillScene(g.skill)?.fig : null);
  const img = (g) => (g.img ? wikiFile(curGame(), g.img) : g.boss ? bossScene(g.boss).img : g.skill ? skillScene(g.skill)?.img : artUrl(curGame(), 'avontuur'));
  return (
    <ul className="pr" key={acctKey(curGame(), rsn)}>{rows.map((l, i) => { const g = l[at[i] % l.length], f = fig(g); return (
      <li key={i}><img className="ph" key={img(g)} src={img(g)} alt="" referrerPolicy="no-referrer" onError={fall} />{f && <img className={`it ${g.cape || g.capeGoal ? 'cape' : ''}`} key={f} src={f} alt="" referrerPolicy="no-referrer" onError={hideImg} />}
        <span className="w">{g.when}</span><h2>{g.name}</h2><p>{g.why}</p>{g.prog >= 0.02 && levels && <i className="bar"><i style={{ width: `${Math.min(100, g.prog * 100)}%` }} /></i>}
        <div className="row wrap" style={{ gap: 8 }}><button type="button" className="btn primary" onClick={() => take(g)}>Doe ik</button>{l.length > 1 && <button type="button" className="btn" onClick={(e) => { if (e.detail) e.currentTarget.blur(); setAt((x) => x.map((n, j) => (j === i ? n + 1 : n))); }}>Iets anders</button>}</div></li>); })}</ul>
  );
}
