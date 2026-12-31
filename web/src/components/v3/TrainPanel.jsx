// Trainen (RS3): onder de keuze van je skill guide. Meldt als er iets beters is, wat je meeneemt en hoe ver je bent.
import { curGame } from '../../lib/games.js';
import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useTraining, fmtHours } from '../../lib/training.js';
import { trainNow, useChoice, setChoice, artOf } from '../../lib/trainnow.js';
import { openMini } from '../../lib/questmini.js';
import { usePriceBook } from '../../lib/pricebook.js';
import { wikiFile } from '../../lib/theme.js';
import { nl, short } from '../../lib/format.js';
import { ItemImg } from './Mannequin.jsx';
import { fallImg } from './GoalWall.jsx';

export function useTrainNow(skill, level, xp) {
  const { player, questMap, settings, rsn } = useApp();
  const t = useTraining(curGame()), acct = acctKey(curGame(), rsn), chosen = useChoice(acct, skill);
  const levels = useMemo(() => Object.fromEntries((player.data?.skills || []).map((s) => [s.name, s.level])), [player.data]);
  const iron = settings.acct?.[curGame()]?.iron ?? player.data?.ironman ?? false;
  const now = useMemo(() => (t.data ? trainNow(t.data.skills?.[skill]?.methods, { skill, level, xp, levels, quests: questMap, iron, chosen }) : null), [t.data, skill, level, xp, levels, questMap, iron, chosen]);
  return { now, acct, choose: (id) => setChoice(acct, skill, id) };
}
export default function TrainPanel({ skill, level, xp }) {
  const { now, choose } = useTrainNow(skill, level, xp);
  const book = usePriceBook(curGame());
  const [got, setGot] = useState({});
  if (!now || level == null || now.top) return null;
  const { m, better } = now, art = artOf(skill, better || m);
  const pct = better && now.rate && now.betterRate ? Math.round((now.betterRate / now.rate - 1) * 100) : null;
  const mini = () => { if (!better) choose(m.id); openMini(`train:${skill}`); };
  return (
    <section className="tn">
      {better && <div className="tn-new" role="status">{art.bg && <img className="ph" src={wikiFile(curGame(), art.bg)} alt="" referrerPolicy="no-referrer" onError={fallImg} />}<div><h2>{better.title} is nu beter</h2><p>{now.betterRate ? `Rond ${nl(Math.round(now.betterRate))} XP per uur.` : ''}{pct > 4 ? ` Dat is ${pct}% meer dan wat je nu doet.` : ''} {better.how || (better.where && better.where !== 'n.v.t.' ? `Je vindt het hier: ${better.where}.` : '')}</p><button type="button" className="btn primary" onClick={(e) => { e.currentTarget.blur(); choose(better.id); }}>Hier ga ik mee verder</button></div>{art.fig && <img className="it" src={wikiFile(curGame(), art.fig)} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}</div>}
      <div className="tn-bar"><div><b>{level}</b><span>{better ? 'Klaar voor iets beters' : now.next ? `Nog ${now.hours != null ? fmtHours(now.hours) : `${short(now.left)} XP`} tot ${now.next.title} op ${now.to}` : `Nog ${now.hours != null ? fmtHours(now.hours) : `${short(now.left)} XP`} tot ${now.to}`}</span><button type="button" className="btn" onClick={mini}>Klein venster boven je game</button></div><i><i style={{ width: `${Math.max(1, now.prog * 100)}%` }} /></i>{m.tip && <p>{m.tip}</p>}</div>
      {now.bring.length > 0 && <div className="cp-sec"><h2>Neem mee</h2><ul className="tn-mee">{now.bring.map(([n, why]) => { const p = book.data?.byName?.[n.toLowerCase()]?.price; return <li key={n}><button type="button" aria-pressed={!!got[n]} onClick={(e) => { if (e.detail) e.currentTarget.blur(); setGot((g) => ({ ...g, [n]: !g[n] })); }}><i aria-hidden="true">✓</i><ItemImg name={n} /><b>{n}</b><span>{why}{p ? `. Kost ${short(p)}` : ''}</span></button></li>; })}</ul></div>}
    </section>
  );
}
