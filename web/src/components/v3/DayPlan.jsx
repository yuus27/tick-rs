// Je plan voor vandaag op het startscherm: een paar grote platen, en per stap waarom die bij jouw account past
import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { loadMethods } from '../../lib/intel.js';
import { useJudgedMethods } from '../../lib/mmg.js';
import { methodsFor } from '../../lib/purse.js';
import { useRealMethods } from '../../lib/realprofit.js';
import { useTravel } from '../../lib/useTravel.js';
import { useLodes } from '../../lib/useLodes.js';
import { lodePlan } from '../../../../server/shared/lodestones.js';
import { wealthNow } from '../../lib/wealth.js';
import { dayPlan } from '../../lib/dayplan.js';
import { blockScene } from '../../lib/today.js';
import { bossScene, questScene, skillScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { pic } from '../../lib/pic.js';

const picOf = (s) => (s.kind === 'boss' ? bossScene(s.boss) : s.kind === 'quest' ? questScene(s.quest, s.im ? wikiFile('rs3', s.im) : null) : s.kind === 'money' ? blockScene({ kind: 'money', title: s.name, category: s.category }) : skillScene('Agility')) || {};
export default function DayPlan({ bosses, board, next, quest }) {
  const { cfg, rsn, levels, questMap, wealth, journal, settings } = useApp(), key = acctKey('rs3', rsn), w = wealth?.[key], book = bosses.book?.data;
  const { teleports, ctx } = useTravel(), { mine } = useLodes(), [at, setAt] = useState(0);
  const methods = useAsync(() => loadMethods('rs3', cfg), [rsn], { enabled: !!rsn });
  const J = useJudgedMethods('rs3', methods.data?.methods, levels, questMap, { limit: 30 });
  const cash = useMemo(() => (w?.cash != null && book ? Math.max(0, wealthNow(w, journal, 'rs3', key, settings, book).cashNow) : null), [w, book, journal, key, settings]);
  const weak = useMemo(() => new Set(board ? [...board.later, ...board.locked].map((y) => y.x.b.key) : []), [board]);
  const R = useRealMethods(J.judged, { book, cash, settings, weak });
  const busy = (methods.loading && !methods.data) || R.loading;
  const plan = useMemo(() => (board ? dayPlan({ lodes: lodePlan(teleports.filter((t) => t.kind === 'lodestone'), mine, ctx.questOf), knownLodes: !!mine, quest, money: busy ? [] : methodsFor(R.list), next, board, cash }) : null), [board, teleports, mine, ctx, quest, busy, R.list, next, cash]);
  if (!plan || plan.steps.length < 2) return null;
  const cur = plan.steps[Math.min(at, plan.steps.length - 1)];
  return (
    <section className="dp" aria-label="Je plan voor vandaag">
      <div className="col" style={{ gap: 4 }}><h2 className="h">Je plan voor vandaag</h2><p className="muted" style={{ margin: 0 }}>Elke stap is gecontroleerd op je levels, cash, gear en quests.</p></div>
      <div className="dp-row" style={{ '--n': plan.steps.length + (busy ? 1 : 0) }}>
        {plan.steps.map((s, i) => { const p = picOf(s); return <button key={s.id} type="button" aria-pressed={s === cur} onClick={() => setAt(i)}>{p.img && <img {...pic(p.img)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}{s.kind === 'boss' && p.fig && <img className="fig" {...pic(p.fig)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}<strong>{s.title}</strong><span>{s.sub}</span></button>; })}
        {busy && <div className="dp-wait skel" aria-hidden="true" />}
      </div>
      <div className="dp-why" aria-live="polite"><div className="col" style={{ gap: 12, alignItems: 'flex-start' }}><h3>Waarom {cur.title}?</h3><a className="btn primary" href={href(...cur.to)}>{cur.btn}</a></div><dl>{cur.why.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
      {plan.skip.length > 0 && <details className="bb-more"><summary>Dit slaat tick. voor je over</summary><ul className="pu-off">{plan.skip.map(([n, t]) => <li key={n}><b>{n}</b><span>{t}</span></li>)}</ul></details>}
    </section>
  );
}
