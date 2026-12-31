// Gear (RS3, nieuw ontwerp): je personage met je set aan. Klik op een stuk en zie de volgende stap.
import { curGame } from '../../lib/games.js';
import { useBack } from '../../lib/scroll.js';
import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { usePriceBook } from '../../lib/pricebook.js';
import { rs3Data } from '../../lib/rs3cost.js';
import { reqOf, fits, scoreOf, EXTRA, WEAPON, BONUS_IDX, usableHere } from '../../lib/rs3gear.js';
import { weaponSlots, setCost, setImage, CORE, DOLL } from '../../lib/gearset.js';
import { STATS, valueOf, statKeys, mainOf, topOf, setTotals } from '../../lib/gearstats.js';
import { gearState, armourOf } from '../../lib/gearstate.js';
import { rankBuys } from '../../lib/chain.js';
import { useBrain } from '../../lib/useBrain.js';
import { useChain } from '../../lib/useChain.js';
import BossChain from './BossChain.jsx';
import { bestStyle } from '../../lib/bosses.js';
import { questStatus } from '../../lib/wiki.js';
import { useScene } from '../../lib/scene.js';
import { skillScene, placeScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { short } from '../../lib/format.js';
import { ErrorBox, Skel } from '../ui.jsx';
import { hideImg } from './TopNav.jsx';

const STYLES = [['melee', 'Melee'], ['ranged', 'Ranged'], ['magic', 'Magic'], ['necromancy', 'Necromancy']];
const LABEL = { '2h': 'wapen', mh: 'main hand', ohw: 'off-hand', oh: 'shield', head: 'helm', torso: 'body', legs: 'legs', hands: 'gloves', feet: 'boots', back: 'cape', neck: 'necklace', ring: 'ring', pocket: 'pocket item', sigil: 'sigil', ammo: 'ammo' };
const HET = new Set(['2h', 'oh', 'pocket']);
const POS = { back: [10, 8], mh: [10, 29], '2h': [10, 29], ohw: [10, 50], oh: [10, 50], hands: [10, 71], ring: [10, 92], head: [90, 8], neck: [90, 29], torso: [90, 50], legs: [90, 71], feet: [90, 92], pocket: [30, 95], sigil: [50, 95], ammo: [70, 95] };
const req = (l) => l.map((r) => (r.other ? r.other : r.quest ? r.quest : `${r.skill} ${r.level}`));
const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}` : l[0] || '');

// Gestapelde items heten op de wiki anders (Rune arrow 5), en gear die slijt of oplaadt ook (Black mask (10))
const STACK = [' detail', '', ' 5', ' 4', ' 1'], CHARGED = [' detail', '', ' 5', ' (10)', ' (40)', ' (70)', ' 100'], isStack = (n) => /\b(?:arrows?|bolts?|brutal|darts?|kni(?:fe|ves)|javelins?|thrownaxes?)\b/i.test(n);
const found = new Map(); // wat al eens lukte (of niet), zodat een lijst niet opnieuw zoekt
export function ItemImg({ name }) {
  const id = `${curGame()}|${name}`;
  const [n, setN] = useState(found.get(id) || 0), ends = isStack(name) ? STACK : CHARGED;
  useEffect(() => setN(found.get(id) || 0), [id]);
  return n < ends.length ? <img src={wikiFile(curGame(), `${name}${ends[n]}.png`)} alt="" loading="lazy" referrerPolicy="no-referrer" onLoad={() => found.set(id, n)} onError={() => { if (n + 1 < ends.length) found.set(id, n + 1); else found.delete(id); setN(n + 1); }} /> : <span className="noimg" aria-hidden="true">?</span>;
}
// Hoe kom je eraan? Eén zin, de makkelijkste weg eerst.
function how(x) {
  if (x.price != null) return `Te koop op de GE voor ${short(x.price)} gp.`;
  const mk = x.make.filter((r) => r.sk?.length)[0];
  if (mk) return `Zelf te maken met ${and(mk.sk.map(([s, l]) => `${s} ${l}`))}.`;
  if (x.shops[0]) return `Te koop bij ${x.shops[0].w}.`;
  if (x.quests[0]) return `Je krijgt hem van de quest ${x.quests[0]}.`;
  if (x.drops[0]) return `Drop van ${x.drops[0].m}.`;
  return '';
}
const one = (v) => v.toLocaleString('nl-NL', { maximumFractionDigits: 1 });
// Wat doet hij? Sieraden en capes hebben geen tier die iets zegt, dus daar noemen we de bonussen.
const stats = (x, style) => [x.b?.[BONUS_IDX[style]] > 0 && `+${one(x.b[BONUS_IDX[style]])} damage bonus`, x.b?.[4] > 0 && `+${one(x.b[4])} prayer`, x.ar > 0 && `${one(x.ar)} armour`].filter(Boolean);

const whole = (v) => (v >= 100 ? Math.round(v).toLocaleString('nl-NL') : one(v));
// De stats van dit stuk als balken tegen het beste wat er voor dit slot bestaat. to = je volgende stap, die loopt door in een lichtere balk
function ItemStats({ x, to, top, style, shown = x }) {
  const a = valueOf(x, style), b = to ? valueOf(to, style) : null, keys = statKeys(a, b);
  if (!keys.length) return <p className="wst-small">Dit stuk heeft geen vaste stats. Je draagt hem om wat hij doet.</p>;
  return (
    <div className="mq-stats"><dl>{keys.map((k) => { const d = b ? b[k] - a[k] : 0, w = (v) => `${Math.min(100, (v / Math.max(top[k] || 1, a[k], b?.[k] || 0)) * 100)}%`; return (
      <div key={k} title={STATS[k].why}><dt>{STATS[k].label}<small>{STATS[k].why}</small></dt><dd><b>{whole(shown === to ? b[k] : a[k])}</b>{Math.abs(d) >= 0.05 && <em className={d > 0 ? 'up' : 'down'}>{`${d > 0 ? '+' : '-'}${whole(Math.abs(d))}`}</em>}</dd>
        <span className="bar" aria-hidden="true">{b && <u className={d < 0 ? 'less' : ''} style={{ width: w(Math.max(a[k], b[k])) }} />}<i style={{ width: w(b ? Math.min(a[k], b[k]) : a[k]) }} /></span></div>); })}</dl>
      <p className="wst-small">{b && <><u aria-hidden="true" />{shown === to ? `Verschil met je ${x.n}. ` : `Wat ${to.n} verandert. `}</>}Een volle balk is het beste voor dit slot.{shown.rg > 0 && WEAPON.has(x.s) ? ` Bereik: ${shown.rg} ${shown.rg === 1 ? 'tegel' : 'tegels'}.` : ''}{WEAPON.has(x.s) && style === 'magic' ? ` Gebruik een spell van tier ${shown.t} of hoger.` : ''}</p></div>);
}
// Wat je hele set samen doet, met het verschil als je naar de volgende set kijkt
function SetStats({ now, was, title }) {
  const keys = statKeys(now.sum, was?.sum);
  if (!keys.length) return null;
  return (
    <section className="mq-tot"><h2>{title}</h2><dl>{keys.map((k) => { const d = was ? now.sum[k] - was.sum[k] : 0; return <div key={k} title={STATS[k].why}><dd>{whole(now.sum[k])}{Math.abs(d) >= 0.05 && <em className={d > 0 ? 'up' : 'down'}>{`${d > 0 ? '+' : '-'}${whole(Math.abs(d))}`}</em>}</dd><dt>{STATS[k].label}</dt></div>; })}</dl>
      {now.weak && <p className="down">{`Je ammo is tier ${now.weak.ammo.t} en je wapen tier ${now.weak.weapon.t}. Met sterkere ammo haal je er meer uit.`}</p>}</section>);
}

// Kies wat je echt draagt: alles voor dit slot dat bij je stijl en levels past
function Choose({ slot, style, items, owned, levels, onPick, onClear, cur }) {
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase(), slots = slot === '2h' || slot === 'mh' ? ['2h', 'mh'] : slot === 'ohw' || slot === 'oh' ? ['ohw', 'oh'] : [slot];
  const list = useMemo(() => items.filter((x) => slots.includes(x.s) && ['power', 'tank', 'hybrid'].some((a) => fits(x, style, a)) && reqOf(x, style).every((r) => (levels[r.skill] || 1) >= r.level) && usableHere(x) && (t || !/\((?:red|blue|yellow|green|purple|pink|black|white|or)\)/.test(x.n)) && (t ? x.n.toLowerCase().includes(t) : !EXTRA.has(x.s) || slot === 'ammo' || slot === 'sigil' || x.b?.[BONUS_IDX[style]] > 0))
    .sort((a, b) => owned.has(b.n) - owned.has(a.n) || scoreOf(b, style) - scoreOf(a, style)), [items, slot, style, levels, owned, t]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mq-choose"><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Zoek je ${LABEL[slot]}`} aria-label={`Zoek je ${LABEL[slot]}`} />
      <ul>{list.slice(0, 40).map((x) => <li key={x.n}><button type="button" aria-pressed={cur === x.n} onClick={() => onPick(x)}><ItemImg name={x.n} /><b>{x.n}</b><small>{EXTRA.has(x.s) && slot !== 'ammo' ? stats(x, style)[0] || 'Geen damage bonus' : `Tier ${x.t}${mainOf(x, style) ? `, ${whole(mainOf(x, style).v)} ${STATS[mainOf(x, style).k].label.toLowerCase()}` : ''}`}</small></button></li>)}</ul>
      {!list.length && <p>Niets gevonden dat je met jouw levels kunt dragen.</p>}{onClear && <button type="button" className="btn sm" onClick={onClear}>Ik draag hier niets</button>}</div>
  );
}

export default function Mannequin({ children }) {
  const { gear, update, levels: lv, questMap, rsn, rs3log, goals, wealth, toast } = useApp();
  const levels = lv || {}, cfg = gear?.rs3 || {}, key = acctKey('rs3', rsn);
  const best = bestStyle(levels)[0].toLowerCase();
  const [pick, setPick] = useState(null);
  const style = pick || (cfg.tab === 'necro' ? 'necromancy' : null) || (STYLES.some(([k]) => k === cfg.style) ? cfg.style : best);
  const armour = armourOf(cfg, style);
  const set = (patch) => update('gear', (g) => ({ ...(g || {}), rs3: { ...((g || {}).rs3 || {}), ...patch } }));
  const data = useAsync(() => rs3Data('gear'), []), book = usePriceBook('rs3');
  const own = rs3log?.[key]?.own, crafted = rs3log?.[key]?.necroCrafted;
  const owned = useMemo(() => new Set([...(own || []), ...(crafted || [])]), [own, crafted]);
  const [view, setView] = useBack('Mannequin.view', 'nu'), [sel, setSel] = useBack('Mannequin.sel', null);
  const [choose, setChoose] = useState(false);
  const B = useBrain(!!rsn), chain = useChain(B, !!rsn);
  const wear = cfg.wear?.[style], cash = wealth?.[key]?.cash ?? null;
  const m = useMemo(() => {
    if (!data.data || !book.data) return null;
    return gearState({ data: data.data, book: book.data, style, armour, levels, questDone: (q) => questStatus(questMap, q) === 'done', owned, wear, cash });
  }, [data.data, book.data, style, armour, levels, questMap, owned, wear, cash]);
  useScene(skillScene(style === 'melee' ? 'Attack' : STYLES.find(([k]) => k === style)[1]) || placeScene('rs3', 'avontuur'));
  const empty = m && !CORE.some((k) => m.at[k]);
  useEffect(() => { setSel(null); setChoose(false); setView(empty ? 'volgende' : 'nu'); }, [style, armour, empty]);

  const pickers = (
    <div className="row wrap" style={{ gap: '10px 34px' }}>
      <div className="wst-pick" role="group" aria-label="Stijl">{STYLES.map(([k, l]) => <button key={k} type="button" aria-pressed={k === style} onClick={() => { setPick(k); set({ style: k, tab: 'advisor' }); }}>{l}</button>)}</div>
      <div className="wst-pick" role="group" aria-label="Soort armour">{['power', 'tank', 'hybrid'].map((k) => <button key={k} type="button" aria-pressed={k === armour} onClick={() => set({ armour: k })}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
    </div>);
  if (data.error) return <div className="page mq">{pickers}<ErrorBox error={data.error} onRetry={data.reload} /></div>;
  if (!m) return <div className="page mq">{pickers}<Skel h={560} /></div>;

  const show = {};
  for (const k of Object.keys(LABEL)) show[k] = (view === 'volgende' && m.next?.items[k]) || m.at[k];
  const hasAmmo = data.data.items.some((i) => i.s === 'ammo' && fits(i, style, armour));
  const slots = [...weaponSlots(show, view === 'nu' ? wear?.hand : null), ...DOLL.filter((k) => show[k] || (EXTRA.has(k) && (k !== 'ammo' || hasAmmo)))];
  const cur = slots.includes(sel) ? sel : slots[0], x = show[cur], p = m.plan[cur], extra = EXTRA.has(cur), now = extra || view === 'nu';
  // Heb je zelf iets afgevinkt terwijl je al beter kunt dragen, dan is dat de volgende stap
  const mine = x && m.mine[cur]?.n === x.n, better = mine && p?.now && p.now.t > x.t ? p.now : null;
  const up = view === 'nu' && x && !extra ? better || m.next?.items[cur] || p?.ups.find((u) => u.t > x.t && !/ \+ ?\d/.test(u.n)) || null : null;
  const ups = extra ? [...(!x && p?.fit ? [p.fit] : []), ...(p?.ups || [])].slice(0, 3) : up ? [up] : [];
  const full = view === 'volgende' && !extra ? m.next?.items[cur] : null;
  const list = m.next ? Object.entries(m.next.items).filter(([k]) => CORE.includes(k) || weaponSlots({ ...m.at, ...m.next.items }).includes(k)).map(([, v]) => v) : [];
  const cost = setCost(list, levels), low = cost.need.filter((r) => r.have < r.level), craft = cost.craft.filter((r) => r.have < r.level);
  const top = topOf(data.data.items.filter((i) => (WEAPON.has(cur) ? i.s === cur : i.s === (x?.s || cur)) && ['power', 'tank', 'hybrid'].some((a) => fits(i, style, a)) && usableHere(i)), style);
  const tot = setTotals(show, slots, style), was = view === 'volgende' && m.next ? setTotals(m.at, [...weaponSlots(m.at, wear?.hand), ...DOLL], style) : null;
  const start = Object.keys(levels || {}).length > 0 && (style === 'melee' ? Math.max(levels.Attack || 1, levels.Strength || 1) : levels[STYLES.find(([k]) => k === style)[1]] || 1) < 40;
  const img = setImage(show.torso?.n);
  const toggleOwn = (n) => update('rs3log', (all) => { const c = (all || {})[key] || {}, l = c.own || []; return { ...(all || {}), [key]: { ...c, own: l.includes(n) ? l.filter((y) => y !== n) : [...l, n] } }; });
  const pickWear = (it) => {
    set({ style, tab: 'advisor', wear: { ...(cfg.wear || {}), [style]: { ...(wear || {}), [it.s]: it.n, ...(WEAPON.has(it.s) || it.s === 'oh' ? { hand: it.s === '2h' ? '2h' : 'dual' } : {}) } } });
    if (!owned.has(it.n)) toggleOwn(it.n);
    setChoose(false); setSel(it.s);
  };
  // Leeg maken: alles wat je voor dit slot in deze stijl had aangevinkt gaat eraf
  const clearSlot = () => { const names = new Set(data.data.items.filter((i) => i.s === cur && owned.has(i.n) && ['power', 'tank', 'hybrid'].some((a) => fits(i, style, a))).map((i) => i.n)); update('rs3log', (all) => { const c = (all || {})[key] || {}; return { ...(all || {}), [key]: { ...c, own: (c.own || []).filter((n) => !names.has(n)) } }; }); setChoose(false); };
  const setGoal = () => {
    const title = `Tier ${m.next.tier} gear voor ${STYLES.find(([k]) => k === style)[1]}`;
    if ((goals || []).some((g) => g.game === 'rs3' && g.type === 'plan' && g.title === title && !g.doneAt)) { toast('Dit goal staat al bij je Goals', 'info'); return; }
    const id = Date.now().toString(36);
    const steps = [...cost.need.map((r) => ({ skill: r.skill, level: r.level, text: `${r.skill} ${r.level}` })), ...cost.quests.map((q) => ({ text: `Quest: ${q}` })), ...list.map((i) => ({ text: i.n }))].map((s, i) => ({ id: `${id}${i}`, ...s }));
    update('goals', (g) => [...(g || []), { id, type: 'plan', game: 'rs3', title, steps, createdAt: Date.now() }]); toast(`${title} staat bij je Goals`, 'ok');
  };
  return (
    <div className="page mq">
      <BossChain chain={chain} here="gear" />
      {pickers}
      {start && <section className="mq-now"><h2>Tot level 40 is goedkope gear genoeg</h2><p>{style === 'melee' ? 'Draag iron vanaf level 10, steel vanaf 20 en mithril vanaf 30. Je maakt het met Smithing of koopt het op de GE.' : style === 'necromancy' ? 'Na de quest Necromancy! krijg je je eerste set gratis in de City of Um. Koop verder nog niets.' : 'Koop op de GE wat past bij je level. Dat kost bijna niets.'} Hieronder zie je alvast je eerste echte set.</p></section>}
      {!start && m.better && <section className="mq-now">{!m.better.length ? <><h2>Koop nu even niets</h2><p>Je draagt al het beste wat je met je levels en quests in deze stijl mag dragen.{m.next ? ` De volgende stap is tier ${m.next.tier}.` : ''}</p></>
        : <><h2>{m.better.length === 1 ? 'Eén stuk kan nu al beter' : `${m.better.length} stukken kunnen nu al beter`}</h2><ul>{rankBuys(m.better, style, cash).slice(0, 4).map(({ slot, it, cost: c, gain }) => { const pc = c != null && cash > 0 ? Math.round((c / cash) * 100) : null; return <li key={slot}><button type="button" onClick={() => { setView('nu'); setSel(slot); setChoose(false); }}><ItemImg name={it.n} /><b>{it.n}</b><em>{gain.text}</em><span className={pc != null && pc > 50 ? 'down' : ''}>{c == null ? how(it) : `${short(c)} gp${pc != null ? pc > 100 ? ', meer dan je cash' : `, ${pc}% van je cash` : ''}${pc != null && pc > 50 ? '. Wacht hiermee' : ''}`}</span></button></li>; })}</ul></>}</section>}
      <div className="mq-grid">
        <div className="mq-doll">
          {img && <img key={img} className="who" src={wikiFile('rs3', img)} alt={`Personage met ${show.torso.n} aan`} referrerPolicy="no-referrer" onError={hideImg} />}
          {slots.map((k) => <button key={k} type="button" aria-pressed={k === cur} aria-label={show[k] ? `${LABEL[k]}: ${show[k].n}` : `${LABEL[k]}: kies wat je draagt`} title={show[k]?.n || `Kies je ${LABEL[k]}`} className={show[k] ? '' : 'leeg'} style={{ left: `${POS[k][0]}%`, top: `${POS[k][1]}%` }} onClick={() => { setSel(k); setChoose(false); }}>{show[k] ? <ItemImg name={show[k].n} /> : <span>{LABEL[k].replace(' item', '')}</span>}{show[k] && mainOf(show[k], style) && <small className="st" title={STATS[mainOf(show[k], style).k].label}>{whole(mainOf(show[k], style).v)}<span>{` ${STATS[mainOf(show[k], style).k].unit}`}</span></small>}{show[k] && owned.has(show[k].n) && <i aria-hidden="true">✓</i>}</button>)}
        </div>
        <div className="mq-info">
          {m.next && <div className="wst-pick" role="group" aria-label="Welke set">{!empty && <button type="button" aria-pressed={view === 'nu'} onClick={() => setView('nu')}>{Object.keys(m.mine).length ? 'Wat je nu draagt' : 'Wat je nu kunt dragen'}</button>}<button type="button" aria-pressed={view === 'volgende'} onClick={() => setView('volgende')}>Tier {m.next.tier}</button></div>}
          {x ? <><h1>{x.n}</h1>
            {extra && cur !== 'ammo' ? <p>Dit heb je. {stats(x, style).join(', ') || 'Geen damage bonus'}.</p> : now && <p>{mine ? `Dit heb je, tier ${x.t}.` : up ? `Tier ${x.t}, het beste wat je nu kunt dragen.` : `Tier ${x.t}. Beter bestaat er niet in deze stijl.`}</p>}
            {!choose && <ItemStats x={full ? m.at[cur] || x : x} to={full ? (m.at[cur] ? x : null) : ups[0]} shown={x} top={top} style={style} />}
            {full && <p>{full.missing.length ? `Je mist nog ${and(req(full.missing))}.` : 'Je kunt hem nu al dragen.'} {how(full)}</p>}
            <div className="row wrap" style={{ gap: 10 }}><button type="button" className="btn" aria-pressed={owned.has(x.n)} onClick={() => toggleOwn(x.n)}>{owned.has(x.n) ? '✓ Heb ik' : 'Dit heb ik'}</button>{now && <button type="button" className="btn" aria-expanded={choose} onClick={() => setChoose(!choose)}>Ik draag iets anders</button>}<a className="btn" href={href('wiki', x.n)}>Open op de wiki</a></div></>
            : extra ? <><h1>{`${HET.has(cur) ? 'Welk' : 'Welke'} ${LABEL[cur]} draag je?`}</h1><p>tick. kan niet zien wat je aan hebt. Kies hem één keer, dan rekent Gear daarmee.</p></> : <h1>Nog geen gear gevonden</h1>}
          {now && cur && (choose || !x) && <Choose key={`${style}${cur}`} slot={cur} style={style} items={data.data.items} owned={owned} levels={levels} onPick={pickWear} onClear={mine && extra ? clearSlot : null} cur={x?.n} />}
          {!choose && ups.map((u, i) => <div key={u.n} className={`mq-up ${i ? 'sm' : ''}`}><ItemImg name={u.n} /><div>{!i && <span>{better ? 'Dit kun je nu al dragen' : !x ? 'Een goede om mee te beginnen' : extra && cash != null && u.price != null && u.price <= cash ? 'Hierna, dit past bij je cash' : 'Hierna'}</span>}<b>{u.n}</b><p>{extra && cur !== 'ammo' ? `${stats(u, style)[0]}. ` : ''}{u.missing.length ? `Je mist nog ${and(req(u.missing))}. ` : ''}{how(u)}</p></div></div>)}
          {!choose && extra && x && !ups.length && cur !== 'ammo' && cur !== 'sigil' && <p>Beter dan deze vindt tick. niet op damage bonus.</p>}
          {extra && !choose && ['neck', 'ring', 'pocket', 'back'].includes(cur) && ups.length > 0 && <p className="wst-small">tick. vergelijkt op damage bonus. Speciale effecten tellen hierin niet mee.</p>}
          {m.next && list.length > 0 && <div className="mq-set"><h2>De hele tier {m.next.tier} set</h2>
            <p>{cost.buy != null ? <><strong>Kopen kost {short(cost.buy)} gp.</strong> </> : cost.make == null ? 'Niet van elk stuk is een prijs bekend. Een deel is een drop of beloning. ' : ''}{cost.make != null && <>Zelf maken kost {short(cost.make)} gp aan materialen{craft.length ? `, met ${and(craft.map((r) => `${r.skill} ${r.level}`))}` : ', en je hebt de levels'}. </>}{low.length || cost.quests.length ? `Om hem te dragen mis je ${and([...low.map((r) => `${r.skill} ${r.level} (nu ${r.have})`), ...cost.quests])}.` : 'Je kunt hem al dragen.'}</p>
            <button type="button" className="btn primary" onClick={setGoal}>Zet tier {m.next.tier} als goal</button></div>}
        </div>
      </div>
      <SetStats now={tot} was={was} title={view === 'volgende' && m.next ? `Je hele set op tier ${m.next.tier}` : 'Je hele set samen'} />
      {children(style)}
    </div>
  );
}
