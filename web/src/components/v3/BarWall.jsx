// Wat heb jij? Alle abilities van je style, zoals in je ability book. Aan of uit, en tick. zoekt er de sterkste twee bars bij.
import { useEffect, useRef, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { usePriceBook } from '../../lib/pricebook.js';
import { short } from '../../lib/format.js';
import { GIVES, NOTE } from '../../lib/barwords.js';
import { href } from '../../lib/router.js';
import { nextUnlock, shown, statOf, styleSkill, GROUPS, UNLOCKS, LANTERN } from '../../../../server/shared/actionbars.js';
import { Icon } from './BarStage.jsx';

const TITLE = { basic: 'Basic abilities', enhanced: 'Enhanced abilities', ultimate: 'Ultimates', other: 'Los te gebruiken', shared: 'Constitution', defence: 'Defence' };
const clean = (n) => n.replace(' (ability)', '');
function info(w) {
  if (NOTE[w.name]) return NOTE[w.name];
  const a = statOf(w.name), out = [];
  if (w.name === 'Volley of Souls') out.push('150% per soul'); else if (a.d) out.push(a.conj ? `${a.d}% damage per minuut` : `${a.d}% damage`);
  if (a.x || a.x2h) out.push('raakt een groep');
  if (a.a < 0) out.push(`kost ${-a.a}%`);
  return out.join(', ');
}
const names = (bar, own, auto) => (bar ? (auto || !bar.keys.length ? bar.full : [...bar.build, ...bar.keys.map((k) => k.name)]).map((n) => shown(n, own)) : []);

// Je twee bars naast elkaar: tegen één monster en tegen een groep
export function TwoBars({ b, auto, keys, play }) {
  const { single, aoe, own, group, busy } = b;
  return (
    <section className="ab-two"><div><h2 className="h">Jouw twee bars</h2><p>{busy ? 'tick. zoekt de sterkste volgorde bij wat jij hebt.' : 'De sterkste volgorde van alles wat jij hebt aangezet. Staat een ability er niet bij, dan levert je bar zonder hem evenveel of meer op.'}</p></div>
      <div className={`ab-pair${busy ? ' busy' : ''}`}>{[['Single target', 'Voor bosses en losse monsters', single, false], ['AoE', 'Voor groepen, zoals Slayer', aoe, true]].map(([t, sub, bar, g]) => {
        const all = auto || !bar?.keys.length, line = bar ? (all ? bar.full : bar.build) : [];
        return (
          <article key={t} className={group === g ? 'on' : ''}><header><h3>{t}</h3><p>{sub}</p></header>
            {!bar ? <div className="ab-row wait" /> : <>
              <p className="cap"><b>Revolution</b>{line.length === 1 ? '1 slot' : `${line.length} slots`}</p>
              <ol className="ab-row">{line.map((n) => <li key={n}><Icon n={n} own={own} title={shown(n, own)} /><small>{clean(shown(n, own))}</small></li>)}</ol>
              {!all && <><p className="cap mk"><b>Zelf drukken</b></p><ol className="ab-row mk">{bar.keys.map((k) => <li key={k.role}><Icon n={k.name} own={own} title={shown(k.name, own)} /><kbd>{keys[k.role]}</kbd><small>{shown(k.name, own)}</small></li>)}</ol></>}
              <footer>{!auto && bar.keys.length > 0 && bar.gain >= 0.02 && <span>{`Zelf drukken geeft ongeveer ${Math.round(bar.gain * 100)}% meer damage`}</span>}{!bar.keys.length && !auto && <span>Hier doet Revolution het net zo goed als jij.</span>}
                <button type="button" className="btn" aria-pressed={group === g} onClick={() => play(g)}>{group === g ? 'Staat klaar' : 'Bekijk deze'}</button></footer></>}
          </article>);
      })}</div>
    </section>);
}

export default function BarWall({ b, auto }) {
  const { style, level, single, aoe, wall, own, put, weapon, mine, busy } = b, { rsn, wealth, settings, player } = useApp(), book = usePriceBook('rs3');
  const iron = settings.acct?.rs3?.iron ?? player.data?.ironman ?? false, cash = wealth?.[acctKey('rs3', rsn)]?.cash ?? null;
  const price = (n) => (iron || !n ? null : book.data?.byName?.[n.toLowerCase()]?.price ?? null);
  const one = names(single, own, auto), many = names(aoe, own, auto), sig = `${one}|${many}`;
  // Laat na een klik zien wat er op je bars veranderde
  const before = useRef(null), [diff, setDiff] = useState(null);
  useEffect(() => {
    if (busy || !before.current) return; const [a, c] = before.current; before.current = null;
    setDiff([['Single target', a, one], ['AoE', c, many]].map(([t, x, y]) => ({ t, add: y.filter((n) => !x.includes(n)), gone: x.filter((n) => !y.includes(n)) })).filter((x) => x.add.length + x.gone.length));
  }, [sig, busy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setDiff(null); before.current = null; }, [style, level, auto]);
  const change = (list, on) => { before.current = [one, many]; setDiff(null); put(list, on); };
  const best = nextUnlock(wall, { price, cash }), open = wall.filter((w) => w.st !== 'lock'), off = open.filter((w) => w.st === 'no'), onn = open.filter((w) => w.st === 'have');
  const sub = (w) => (w.st === 'lock' ? `Vanaf ${w.skill} ${w.l}` : w.kind === 'quest' && w.st === 'no' ? w.quest : w.st === 'no' && price(UNLOCKS[w.name]?.item) != null ? `Codex, ${short(price(UNLOCKS[w.name].item))} GP` : info(w));
  const saw = [...new Set([mine != null && `${styleSkill(style)} ${mine}`, weapon && weapon.n, ...wall.filter((w) => w.kind === 'quest' && w.sure).map((w) => w.quest)].filter(Boolean))];
  return (
    <section className="ab-wall" id="ab-wall">
      <div className="ab-wh"><div><h2 className="h">Wat heb jij?</h2><p>Klik aan of uit. Goud heb je, grijs niet. tick. rekent je bars meteen opnieuw uit.</p></div>
        <div className="ab-seg">{off.length > 0 && <button type="button" className="btn" onClick={() => change(off.map((w) => w.name), true)}>Ik heb alles</button>}{onn.length > 0 && <button type="button" className="btn" onClick={() => change(onn.map((w) => w.name), false)}>Alles uit</button>}</div></div>
      {saw.length > 0 && <p className="ab-saw"><b>Dit weet tick. al:</b> {saw.map((x) => <span key={x}>{x}</span>)}</p>}
      <p className="ab-diff" aria-live="polite">{busy && before.current ? 'tick. zoekt de sterkste volgorde.' : diff && (!diff.length ? 'Opgeslagen. Je bars zijn al zo sterk als ze kunnen.' : diff.map((x) => <span key={x.t}><b>{x.t}</b>{x.add.map((n) => <Icon key={n} n={n} title={n} />)}{x.add.length > 0 && `${x.add.join(', ')} erbij`}{x.gone.length > 0 && <em>{`${x.gone.join(', ')} eraf`}</em>}</span>))}</p>
      {GROUPS.map((g) => { const list = wall.filter((w) => w.group === g); return list.length > 0 && (
        <div key={g} className="ab-grp"><h3>{TITLE[g]}</h3><ul>{list.map((w) => { const s1 = w.st === 'have' && one.includes(w.name), s2 = w.st === 'have' && many.includes(w.name); return (
          <li key={w.name}><button type="button" className={w.st} aria-pressed={w.st === 'have'} disabled={w.st === 'lock'} onClick={() => change([w.name], w.st !== 'have')}>
            <span className="pic"><Icon n={w.name} loading="lazy" />{w.st === 'lock' && <em>{w.l}</em>}</span>
            <span><b>{w.name === LANTERN ? w.name : clean(w.name)}</b><small>{sub(w)}</small>{(s1 || s2) && <i>{s1 && s2 ? 'Op allebei' : s1 ? 'Single target' : 'AoE'}</i>}{w.st === 'have' && w.shield && <i className="sh">Met shield</i>}</span>
          </button></li>); })}</ul></div>); })}
      {best && <div className="ab-best"><Icon n={best.name} /><div><p>Slim om hierna te halen</p><h3>{best.name}</h3><p>{GIVES[best.name]}</p></div>
        <div className="r">{best.price != null && <b>{`${short(best.price)} GP`}</b>}<span>{best.can ? 'Kun je nu betalen' : best.price != null && cash != null ? `Je hebt ${short(cash)} GP` : `Komt van ${best.from}`}</span>{best.item && <a className="btn" href={href('wiki', best.item)}>Bekijk de codex</a>}</div></div>}
    </section>
  );
}
