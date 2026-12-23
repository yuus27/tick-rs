// Gear (RS3, nieuw ontwerp): je personage met je set aan. Klik op een stuk en zie de volgende stap.
import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { usePriceBook } from '../../lib/pricebook.js';
import { rs3Data, gePrice, recipeCost } from '../../lib/rs3cost.js';
import { enrichGear, gearPlan, reqOf } from '../../lib/rs3gear.js';
import { ownedBest, weaponSlots, nextSet, setCost, setImage, CORE, DOLL } from '../../lib/gearset.js';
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
const LABEL = { '2h': 'wapen', mh: 'main hand', ohw: 'off-hand', oh: 'shield', head: 'helm', torso: 'body', legs: 'legs', hands: 'gloves', feet: 'boots', back: 'cape', ring: 'ring', ammo: 'ammo' };
const POS = { head: [84, 9], torso: [88, 30], legs: [88, 53], feet: [84, 76], back: [15, 9], mh: [11, 31], '2h': [11, 31], ohw: [11, 54], oh: [11, 54], hands: [15, 77], ring: [28, 94], ammo: [70, 95] };
const ALL = { ge: true, make: true, drop: true, shop: true, quest: true };
const req = (l) => l.map((r) => (r.quest ? r.quest : `${r.skill} ${r.level}`));
const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}` : l[0] || '');

export function ItemImg({ name }) {
  const [n, setN] = useState(0);
  useEffect(() => setN(0), [name]);
  const src = [`${name} detail.png`, `${name}.png`][n];
  return src ? <img src={wikiFile('rs3', src)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setN(n + 1)} /> : <span className="noimg" aria-hidden="true">?</span>;
}
// Hoe kom je eraan? Eén zin, de makkelijkste weg eerst.
function how(x) {
  if (x.price != null) return `Te koop op de GE voor ${short(x.price)} GP.`;
  const mk = x.make.filter((r) => r.sk?.length)[0];
  if (mk) return `Zelf te maken met ${and(mk.sk.map(([s, l]) => `${s} ${l}`))}.`;
  if (x.shops[0]) return `Te koop bij ${x.shops[0].w}.`;
  if (x.quests[0]) return `Je krijgt hem van de quest ${x.quests[0]}.`;
  if (x.drops[0]) return `Drop van ${x.drops[0].m}.`;
  return '';
}

export default function Mannequin({ children }) {
  const { gear, update, levels: lv, questMap, rsn, rs3log, goals, toast } = useApp();
  const levels = lv || {}, cfg = gear?.rs3 || {}, key = acctKey('rs3', rsn);
  const best = bestStyle(levels)[0].toLowerCase();
  const [pick, setPick] = useState(null);
  const style = pick || (cfg.tab === 'necro' ? 'necromancy' : null) || (STYLES.some(([k]) => k === cfg.style) ? cfg.style : best);
  const armour = ['power', 'tank', 'hybrid'].includes(cfg.armour) ? cfg.armour : style === 'necromancy' ? 'tank' : 'power';
  const set = (patch) => update('gear', (g) => ({ ...(g || {}), rs3: { ...((g || {}).rs3 || {}), ...patch } }));
  const data = useAsync(() => rs3Data('gear'), []), book = usePriceBook('rs3');
  const own = rs3log?.[key]?.own, crafted = rs3log?.[key]?.necroCrafted;
  const owned = useMemo(() => new Set([...(own || []), ...(crafted || [])]), [own, crafted]);
  const [view, setView] = useState('nu'), [sel, setSel] = useState(null);
  const m = useMemo(() => {
    if (!data.data || !book.data) return null;
    const done = (q) => questStatus(questMap, q) === 'done';
    const e = enrichGear(data.data, { style, armour, srcOn: ALL, levels, questDone: done, price: (n) => gePrice(book.data, n), cost: (r) => recipeCost(r, book.data), upkeep: () => null });
    const plan = gearPlan(e), mine = ownedBest(data.data.items, style, owned, (it) => reqOf(it, style).every((r) => (levels[r.skill] || 1) >= r.level));
    const at = {};
    for (const k of Object.keys(LABEL)) at[k] = mine[k] || plan[k]?.now || null;
    return { plan, mine, at, next: nextSet(e, at, style) };
  }, [data.data, book.data, style, armour, levels, questMap, owned]);
  useScene(skillScene(style === 'melee' ? 'Attack' : STYLES.find(([k]) => k === style)[1]) || placeScene('rs3', 'avontuur'));
  const empty = m && !CORE.some((k) => m.at[k]);
  useEffect(() => { setSel(null); setView(empty ? 'volgende' : 'nu'); }, [style, armour, empty]);

  const pickers = (
    <div className="row wrap" style={{ gap: '10px 34px' }}>
      <div className="wst-pick" role="group" aria-label="Stijl">{STYLES.map(([k, l]) => <button key={k} type="button" aria-pressed={k === style} onClick={() => { setPick(k); set({ style: k, tab: 'advisor' }); }}>{l}</button>)}</div>
      <div className="wst-pick" role="group" aria-label="Soort armour">{['power', 'tank', 'hybrid'].map((k) => <button key={k} type="button" aria-pressed={k === armour} onClick={() => set({ armour: k })}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
    </div>);
  if (data.error) return <div className="page mq">{pickers}<ErrorBox error={data.error} onRetry={data.reload} /></div>;
  if (!m) return <div className="page mq">{pickers}<Skel h={560} /></div>;

  const show = {};
  for (const k of Object.keys(LABEL)) show[k] = (view === 'volgende' && m.next?.items[k]) || m.at[k];
  const slots = [...weaponSlots(show), ...DOLL].filter((k) => show[k]);
  const cur = slots.includes(sel) ? sel : slots[0], x = show[cur], p = m.plan[cur];
  // Heb je zelf iets afgevinkt terwijl je al beter kunt dragen, dan is dat de volgende stap
  const mine = x && m.mine[cur]?.n === x.n, better = mine && p?.now && p.now.t > x.t ? p.now : null;
  const up = view === 'nu' && x ? better || m.next?.items[cur] || p?.ups.find((u) => u.t > x.t && !/ \+ ?\d/.test(u.n)) || null : null;
  const full = view === 'volgende' ? m.next?.items[cur] : null;
  const list = m.next ? Object.entries(m.next.items).filter(([k]) => CORE.includes(k) || weaponSlots({ ...m.at, ...m.next.items }).includes(k)).map(([, v]) => v) : [];
  const cost = setCost(list, levels), low = cost.need.filter((r) => r.have < r.level), craft = cost.craft.filter((r) => r.have < r.level);
  const img = setImage(show.torso?.n);
  const toggleOwn = (n) => update('rs3log', (all) => { const c = (all || {})[key] || {}, l = c.own || []; return { ...(all || {}), [key]: { ...c, own: l.includes(n) ? l.filter((y) => y !== n) : [...l, n] } }; });
  const setGoal = () => {
    const title = `Tier ${m.next.tier} gear voor ${STYLES.find(([k]) => k === style)[1]}`;
    if ((goals || []).some((g) => g.game === 'rs3' && g.type === 'plan' && g.title === title && !g.doneAt)) { toast('Dit doel staat al bij je Goals', 'info'); return; }
    const id = Date.now().toString(36);
    const steps = [...cost.need.map((r) => ({ skill: r.skill, level: r.level, text: `${r.skill} ${r.level}` })), ...cost.quests.map((q) => ({ text: `Quest: ${q}` })), ...list.map((i) => ({ text: i.n }))].map((s, i) => ({ id: `${id}${i}`, ...s }));
    update('goals', (g) => [...(g || []), { id, type: 'plan', game: 'rs3', title, steps, createdAt: Date.now() }]); toast(`${title} staat bij je Goals`, 'ok');
  };
  return (
    <div className="page mq">
      {pickers}
      <div className="mq-grid">
        <div className="mq-doll">
          {img && <img key={img} className="who" src={wikiFile('rs3', img)} alt={`Personage met ${show.torso.n} aan`} referrerPolicy="no-referrer" onError={hideImg} />}
          {slots.map((k) => <button key={k} type="button" aria-pressed={k === cur} aria-label={`${LABEL[k]}: ${show[k].n}`} title={show[k].n} style={{ left: `${POS[k][0]}%`, top: `${POS[k][1]}%` }} onClick={() => setSel(k)}><ItemImg name={show[k].n} />{owned.has(show[k].n) && <i aria-hidden="true">✓</i>}</button>)}
        </div>
        <div className="mq-info">
          {m.next && <div className="wst-pick" role="group" aria-label="Welke set">{!empty && <button type="button" aria-pressed={view === 'nu'} onClick={() => setView('nu')}>{Object.keys(m.mine).length ? 'Wat je nu draagt' : 'Wat je nu kunt dragen'}</button>}<button type="button" aria-pressed={view === 'volgende'} onClick={() => setView('volgende')}>Tier {m.next.tier}</button></div>}
          {x ? <><h1>{x.n}</h1>
            {view === 'nu' && <p>{mine ? `Dit heb je, tier ${x.t}.` : up ? `Tier ${x.t}, het beste wat je nu kunt dragen.` : `Tier ${x.t}. Beter bestaat er niet in deze stijl.`}</p>}
            {full && <p>{full.missing.length ? `Je mist nog ${and(req(full.missing))}.` : 'Je kunt hem nu al dragen.'} {how(full)}</p>}
            {up && <div className="mq-up"><ItemImg name={up.n} /><div><span>{better ? 'Dit kun je nu al dragen' : 'Hierna'}</span><b>{up.n}</b><p>{up.missing.length ? `Je mist nog ${and(req(up.missing))}. ` : ''}{how(up)}</p></div></div>}
            <div className="row wrap" style={{ gap: 10 }}><button type="button" className="btn" aria-pressed={owned.has(x.n)} onClick={() => toggleOwn(x.n)}>{owned.has(x.n) ? '✓ Heb ik' : 'Dit heb ik'}</button><a className="btn" href={href('wiki', x.n)}>Open op de wiki</a></div></>
            : <h1>Nog geen gear gevonden</h1>}
          {m.next && list.length > 0 && <div className="mq-set"><h2>De hele tier {m.next.tier} set</h2>
            <p>{cost.buy != null ? <><strong>Kopen kost {short(cost.buy)} GP.</strong> </> : cost.make == null ? 'Niet van elk stuk is een prijs bekend. Een deel is een drop of beloning. ' : ''}{cost.make != null && <>Zelf maken kost {short(cost.make)} GP aan materialen{craft.length ? `, met ${and(craft.map((r) => `${r.skill} ${r.level}`))}` : ', en je hebt de levels'}. </>}{low.length || cost.quests.length ? `Om hem te dragen mis je ${and([...low.map((r) => `${r.skill} ${r.level} (nu ${r.have})`), ...cost.quests])}.` : 'Je kunt hem al dragen.'}</p>
            <button type="button" className="btn primary" onClick={setGoal}>Zet tier {m.next.tier} als goal</button></div>}
        </div>
      </div>
      {children(style)}
    </div>
  );
}
