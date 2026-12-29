// Wat heb jij? Alle abilities van je style, zoals in je ability book. Aan of uit, en tick. zoekt er de sterkste twee bars bij.
import { useEffect, useRef, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { usePriceBook } from '../../lib/pricebook.js';
import { short } from '../../lib/format.js';
import { GIVES, NOTE } from '../../lib/barwords.js';
import { href } from '../../lib/router.js';
import { nextUnlock, shown, statOf, styleSkill, GROUPS, SPEC, SPECIALS, UNLOCKS, LANTERN } from '../../../../server/shared/actionbars.js';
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
const names = (bar, own, auto) => (bar ? (auto || !bar.keys.length ? bar.full : [...bar.build, ...bar.keys.map((k) => k.name).filter((n) => n !== SPEC), ...bar.safe.map((k) => k.name)]).map((n) => shown(n, own)) : []);

const pct = (d) => `${d < 0 ? '-' : '+'}${Math.max(1, Math.round(Math.abs(d) * 100))}%`;
const Row = ({ title, from, cls, children, n }) => <><p className={`cap ${cls}`}><b>{title}</b>{n > 1 ? `Slot ${from} t/m ${from + n - 1}` : `Slot ${from}`}</p><ol className={`ab-row ${cls}`}>{children}</ol></>;

// Je twee bars, zo kaal mogelijk: wat sleep je erop, en als je wilt één ding erbij
export function TwoBars({ b, keys, play }) {
  const { single, aoe, own, group, busy, count, setCount, toggleSafe } = b, most = Math.max(single?.steps.at(-1).n || 0, aoe?.steps.at(-1).n || 0), pressed = count ?? most, offer = (single?.offer || []).slice(0, 5), on = single?.safe || [];
  const say = busy ? 'tick. zoekt de sterkste volgorde bij wat jij hebt.' : !most ? 'Revolution doet alles. Zelf drukken levert hier niets extra op.' : !pressed ? 'Revolution doet alles. Je hoeft niets te drukken.' : pressed >= most ? 'De meeste damage die tick. voor jou kan vinden. Hieronder zie je precies wanneer je drukt.' : 'Revolution doet het werk. Hieronder zie je precies wanneer je drukt.';
  return (
    <section className="ab-two"><div className="ab-wh"><div><h2 className="h">Jouw twee bars</h2><p>{say}</p></div>
      {most > 0 && <div className="ab-seg" role="group" aria-label="Hoeveel toetsen druk je zelf">{Array.from({ length: most + 1 }, (_, n) => n).filter((n) => !n || [single, aoe].some((x) => x?.steps.some((t) => t.n === n))).map((n) => <button key={n} type="button" className="btn" aria-pressed={pressed === n} onClick={() => setCount(n === most ? null : n)}>{!n ? 'Niets drukken' : n === 1 ? '1 toets' : `${n} toetsen`}{n === most && <em>Sterkst</em>}</button>)}</div>}</div>
      <div className={`ab-pair${busy ? ' busy' : ''}`}>{[['Single target', 'Voor bosses en losse monsters', single, false], ['AoE', 'Voor groepen, zoals Slayer', aoe, true]].map(([t, sub, bar, g]) => {
        const mine = bar?.keys || [], line = bar ? (mine.length ? bar.build : bar.full) : [], safe = bar?.safe || [];
        return (
          <article key={t} className={group === g ? 'on' : ''}><header><h3>{t}</h3><p>{sub}</p></header>
            {!bar ? <div className="ab-row wait" /> : <>
              {line.length > 0 && <Row title="Revolution" from={1} n={line.length} cls="">{line.map((n) => <li key={n}><Icon n={n} own={own} title={shown(n, own)} /><small>{clean(shown(n, own))}</small></li>)}</Row>}
              {mine.length > 0 && <Row title="Jij drukt" from={line.length + 1} n={mine.length} cls="mk">{mine.map((k) => <li key={k.role}><Icon n={k.name} own={own} title={k.label} /><kbd>{keys[k.role]}</kbd><small>{k.label}</small></li>)}</Row>}
              {safe.length > 0 && <Row title="Bescherming" from={line.length + mine.length + 1} n={safe.length} cls="sf">{safe.map((k) => <li key={k.role}><Icon n={k.name} title={k.name} /><kbd>{keys[k.role]}</kbd><small>{clean(k.name)}</small></li>)}</Row>}
              <footer>{mine.length > 0 && bar.gain >= 0.01 && <span>{`Ongeveer ${Math.round(bar.gain * 100)}% meer damage dan niets drukken`}</span>}<button type="button" className="btn" aria-pressed={group === g} onClick={() => play(g)}>{group === g ? 'Staat klaar' : 'Bekijk deze'}</button></footer></>}
          </article>);
      })}</div>
      {offer.length > 0 && <div className="ab-safe"><p><b>Ga je vaak dood?</b> Zet dan één van deze erbij. Anders heb je ze niet nodig.</p><div>{offer.map((k) => <button key={k.name} type="button" className="btn" aria-pressed={on.some((x) => x.name === k.name)} onClick={() => toggleSafe(k.name)}><Icon n={k.name} />{clean(k.name)}</button>)}</div></div>}
    </section>);
}

// Voor wie verder wil: je special kiezen en zelf bepalen wat er op een toets komt
export function Tune({ b }) {
  const { style, bar, own, spec, special, setSpecial, pin, setPin, shield, set } = b, away = bar ? bar.out.filter((x) => x.diff > -0.2).slice(0, 4) : [];
  return (
    <div className="ab-tune"><div className="ab-pick"><label><span>De special van je wapen</span><select value={special === 'geen' ? 'geen' : spec?.n || 'geen'} onChange={(e) => setSpecial(e.target.value)}>
      <option value="geen">Geen special</option>{SPECIALS[style].map((s) => <option key={s.n} value={s.n}>{`${s.w[0].replace(/ \(tier 70\)/, ' vanaf tier 70')}: ${s.n}`}</option>)}</select></label>
      <label className="ab-check"><input type="checkbox" checked={shield} onChange={(e) => set({ shield: e.target.checked })} />Ik heb een shield bij me</label></div>
      {(away.length > 0 || pin.length > 0) && <div className="ab-away"><p><b>Zelf iets op een toets zetten</b> en wat het scheelt:</p><ul>{away.map((x) => <li key={x.name}><button type="button" onClick={() => { setPin(x.name, true); }}><Icon n={x.name} own={own} /><span>{x.name === SPEC ? spec?.n : shown(x.name, own)}<b>{x.idle ? 'Geen adrenaline voor over' : Math.abs(x.diff) < 0.005 ? 'Maakt niets uit' : `${pct(x.diff)} damage`}</b></span></button></li>)}
        {pin.map((n) => <li key={n}><button type="button" className="pin" onClick={() => setPin(n, false)}><Icon n={n} own={own} /><span>{shown(n, own)}<b>Weer aan tick. overlaten</b></span></button></li>)}</ul></div>}</div>);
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
      <div className="ab-wh"><div><p>Klik aan of uit. Goud heb je, grijs niet. tick. rekent je bars meteen opnieuw uit.</p></div>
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
