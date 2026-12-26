// Wat heb jij? Codexes, talents en items die je bar veranderen. tick. vult in wat hij al weet, de rest klik je aan.
import { useEffect, useRef, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { usePriceBook } from '../../lib/pricebook.js';
import { short } from '../../lib/format.js';
import { GIVES, WHAT } from '../../lib/barwords.js';
import { href } from '../../lib/router.js';
import { nextUnlock, shown, styleSkill, UNLOCKS, LANTERN } from '../../../../server/shared/actionbars.js';
import { Icon } from './BarStage.jsx';

const KIND = { talent: 'Talent uit de Well of Souls', codex: 'Codex', item: 'Off-hand', quest: 'Quest' };
const line = (bar, own, auto) => (auto ? bar.full : [...bar.build, ...bar.keys.map((k) => k.name)]).map((n) => shown(n, own));

export default function BarWall({ b, auto }) {
  const { style, level, bar, wall, own, put, weapon, seenLantern, mine } = b, { rsn, wealth, settings, player } = useApp(), book = usePriceBook('rs3');
  const iron = settings.acct?.rs3?.iron ?? player.data?.ironman ?? false, cash = wealth?.[acctKey('rs3', rsn)]?.cash ?? null;
  const price = (n) => (iron || !n ? null : book.data?.byName?.[n.toLowerCase()]?.price ?? null);
  // Laat na een klik zien wat er op je bar veranderde
  const now = line(bar, own, auto), sig = now.join('|'), before = useRef(null), [diff, setDiff] = useState(null);
  useEffect(() => { const was = before.current; before.current = null; if (was) setDiff({ add: now.filter((n) => !was.includes(n)), gone: was.filter((n) => !now.includes(n)) }); }, [sig, own, b.no]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setDiff(null), [style, level, auto, bar.group]);
  if (!wall.length) return null;
  const flip = (w) => { before.current = now; put([w.name], w.st !== 'have'); };
  const best = nextUnlock(wall, { price, cash }), open = wall.filter((w) => w.st !== 'lock'), missing = open.filter((w) => w.st === 'no' && !w.sure);
  const fixed = (w) => w.st === 'lock' || (w.kind === 'quest' && w.sure);
  const sub = (w) => (w.st === 'lock' ? `Vanaf ${w.kind === 'quest' || !/Sacrifice/.test(w.name) ? styleSkill(style) : 'Constitution'} ${w.l}` : w.kind === 'quest' ? w.quest : w.kind === 'codex' && w.st === 'no' && price(UNLOCKS[w.name]?.item) != null ? `Codex, ${short(price(UNLOCKS[w.name].item))} GP` : KIND[w.kind]);
  const saw = [mine != null && `${styleSkill(style)} ${mine}`, weapon && weapon.n, ...wall.filter((w) => w.kind === 'quest' && w.sure && w.st === 'have').map((w) => w.quest), seenLantern && style === 'Necromancy' && LANTERN !== weapon?.n && LANTERN].filter(Boolean);
  return (
    <section className="ab-wall" id="ab-wall">
      <div className="ab-wh"><div><h2 className="h">Wat heb jij?</h2><p>Klik aan wat je hebt. Je bar past zich meteen aan.</p></div>
        {missing.length > 1 && <button type="button" className="btn" onClick={() => { before.current = now; put(missing.map((w) => w.name), true); }}>Ik heb dit allemaal</button>}</div>
      {saw.length > 0 && <p className="ab-saw"><b>Dit weet tick. al:</b> {[...new Set(saw)].map((x) => <span key={x}>{x}</span>)}</p>}
      <ul>{wall.map((w) => (
        <li key={w.name}><button type="button" className={w.st} aria-pressed={w.st === 'have'} disabled={fixed(w)} onClick={() => flip(w)}>
          <span className="pic"><Icon n={w.name} />{w.st === 'have' && <i aria-hidden="true">✓</i>}{w.st === 'lock' && <em>{w.l}</em>}</span>
          <span><b>{w.name}</b><small>{sub(w)}</small><span>{GIVES[w.name] || `${WHAT[w.name] || ''}`}</span></span>
        </button></li>))}</ul>
      <p className="ab-diff" aria-live="polite">{diff && (diff.add.length + diff.gone.length === 0 ? 'Opgeslagen. De volgorde op je bar blijft gelijk.' : <>
        {diff.add.length > 0 && <span><b>Nieuw op je bar</b>{diff.add.map((n) => <Icon key={n} n={n} title={n} />)}{diff.add.join(', ')}</span>}
        {diff.gone.length > 0 && <span className="gone"><b>Eraf</b>{diff.gone.map((n) => <Icon key={n} n={n} title={n} />)}{diff.gone.join(', ')}</span>}</>)}</p>
      {best && <div className="ab-best"><Icon n={best.name} /><div><p>Slim om hierna te halen</p><h3>{best.name}</h3><p>{GIVES[best.name]}</p></div>
        <div className="r">{best.price != null && <b>{`${short(best.price)} GP`}</b>}<span>{best.can ? 'Kun je nu betalen' : best.price != null && cash != null ? `Je hebt ${short(cash)} GP` : `Komt van ${best.from}`}</span>{best.item && <a className="btn" href={href('wiki', best.item)}>Bekijk de codex</a>}</div></div>}
    </section>
  );
}
