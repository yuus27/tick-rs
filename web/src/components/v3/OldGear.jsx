// Gear (OSRS, nieuw ontwerp): je personage met je set aan, je DPS tegen een boss en welke wissel het meeste oplevert.
import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { getJSON, useAsync } from '../../lib/api.js';
import { useBack } from '../../lib/scroll.js';
import { gameData } from '../../lib/rs3cost.js';
import { usePriceBook } from '../../lib/pricebook.js';
import { SLOTS, calcDps, gearOf, fitsStyle, swap } from '../../lib/dps.js';
import { byNameOf, suggest, upgrades, bestBuys, levelOk, STYLE_NAME } from '../../lib/oldgear.js';
import { slotsOf, missWear } from '../../lib/oldprep.js';
import { caBoss } from '../../lib/combatach.js';
import { bestStyle } from '../../lib/bosses.js';
import { useScene } from '../../lib/scene.js';
import { bossScene, skillScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl, short } from '../../lib/format.js';
import { ErrorBox, Skel } from '../ui.jsx';
import { ItemImg } from './Mannequin.jsx';
import { hideImg } from './TopNav.jsx';

const DAY = 24 * 3600e3, low = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").trim();
const LABEL = { head: 'helm', cape: 'cape', neck: 'necklace', ammo: 'ammo', weapon: 'wapen', body: 'body', shield: 'shield', legs: 'legs', hands: 'gloves', feet: 'boots', ring: 'ring' };
const HET = new Set(['wapen', 'shield']);
const POS = { cape: [10, 8], weapon: [10, 29], ammo: [10, 50], hands: [10, 71], ring: [10, 92], head: [90, 8], neck: [90, 29], body: [90, 50], legs: [90, 71], feet: [90, 92], shield: [50, 95] };
const POT = { melee: 'Super combat', ranged: 'Ranging potion', magic: 'Imbued heart' }, PRAY = { melee: 'Piety', ranged: 'Rigour', magic: 'Augury' };
const d2 = (v) => v.toLocaleString('nl-NL', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const EMPTY = {};
// De stats die ertoe doen voor deze stijl
const statsOf = (it, style) => { const [st, sl, cr, mg, rg] = it.o, [str, rstr, mstr, pr] = it.b, best = style === 'melee' ? [['Stab', st], ['Slash', sl], ['Crush', cr]].sort((a, b) => b[1] - a[1])[0] : style === 'ranged' ? ['Ranged', rg] : ['Magic', mg]; return [best, style === 'melee' ? ['Strength', str] : style === 'ranged' ? ['Ranged strength', rstr] : ['Magic damage', mstr, '%'], ['Prayer', pr]].filter((x) => x[1]).map(([n, v, u = '']) => `${n} ${v > 0 ? '+' : ''}${n === 'Magic damage' ? (v / 10).toLocaleString('nl-NL') : v}${u}`); };

function Choose({ slot, style, items, rate, onPick, onClear, cur }) {
  const [q, setQ] = useState(''), t = low(q);
  const list = useMemo(() => { const seen = new Set(); return items.filter((x) => x.s === slot && (t ? low(x.n).includes(t) : fitsStyle(style, x) || slot === 'ammo')).map((x) => ({ x, r: rate(x) })).sort((a, b) => b.r - a.r).filter(({ x }) => !seen.has(x.n) && seen.add(x.n)); }, [items, slot, style, t, rate]);
  return (
    <div className="mq-choose"><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Zoek je ${LABEL[slot]}`} aria-label={`Zoek je ${LABEL[slot]}`} />
      <ul>{list.slice(0, 40).map(({ x, r }) => <li key={x.id}><button type="button" aria-pressed={cur === x.id} onClick={() => onPick(x)}><ItemImg name={x.n} /><b>{x.n}</b><small>{r > 0 ? `${d2(r)} DPS` : statsOf(x, style)[0] || 'Geen bonus'}</small></button></li>)}</ul>
      {!list.length && <p>Niets gevonden.</p>}{onClear && <button type="button" className="btn sm" onClick={onClear}>Ik draag hier niets</button>}</div>
  );
}

export default function OldGear({ children }) {
  const { gear, update, levels: lv0, player, rsn, wealth, settings } = useApp();
  const levels = lv0 || EMPTY, st = gear?.osrs || EMPTY, key = acctKey('osrs', rsn), cash = wealth?.[key]?.cash ?? null, iron = settings.acct?.osrs?.iron ?? player.data?.ironman ?? false;
  const best = bestStyle(levels)[0].toLowerCase(), fav = STYLE_NAME[best] ? best : 'melee';
  const boosts = useMemo(() => ({ pot: true, pray: true, task: false, spellbook: 'standard', ...(st.boosts || {}) }), [st.boosts]);
  const set = (patch) => update('gear', (g) => ({ ...(g || {}), osrs: { ...((g || {}).osrs || {}), ...patch } }));
  const eq = useAsync(() => getJSON('/api/osrs/dps/equipment', DAY), []), mons = useAsync(() => getJSON('/api/osrs/dps/monsters', DAY), []), prep = useAsync(() => gameData('prep', 'osrs'), []), book = usePriceBook('osrs');
  const items = eq.data || null, monsters = mons.data || null;
  const byId = useMemo(() => new Map((items || []).map((x) => [x.id, x])), [items]), byName = useMemo(() => byNameOf(items), [items]);
  const mine = useMemo(() => { const have = new Set((monsters || []).map((m) => m.n)); return (player.data?.activities || []).filter((a) => a.score > 0 && have.has(a.name)).sort((a, b) => b.score - a.score).slice(0, 5).map((a) => a.name); }, [player.data, monsters]);
  const target = useMemo(() => { if (!monsters?.length) return null; const f = (n, v) => monsters.find((m) => m.n === n && (v == null || m.v === v)); return (st.target && (f(st.target.n, st.target.v || '') || f(st.target.n))) || (mine[0] && f(mine[0])) || f('General Graardor') || monsters[0]; }, [monsters, st.target, mine]);
  const lv = useMemo(() => Object.fromEntries(['Attack', 'Strength', 'Defence', 'Ranged', 'Magic'].map((s) => [s, levels[s] || 1])), [levels]);
  const price = useMemo(() => (it) => book.data?.byId?.[it.id]?.price ?? null, [book.data]);
  const boss = target && caBoss(target.n), good = (boss?.best || []).map((x) => x.toLowerCase()), style = STYLE_NAME[st.style] ? st.style : good.length && !good.includes(fav) ? good[0] : fav;
  const setup = st.setups?.[style] || EMPTY, filled = Object.keys(setup).length > 0;
  const idea = useMemo(() => (items && prep.data ? suggest({ style, target, prep: prep.data, byName, levels, price: (n) => { const it = byName.get(low(n)); return it ? price(it) : null; }, cash, iron }) : EMPTY), [items, prep.data, style, target, byName, levels, price, cash, iron]);
  const own = useMemo(() => gearOf(setup, byId), [setup, byId]), g = filled ? own : idea;
  const rec = useMemo(() => { const s = boss && slotsOf(prep.data?.bosses?.[boss.key], STYLE_NAME[style]); return s ? new Set(Object.values(s).flat(2).map(low)) : null; }, [boss, prep.data, style]);
  const up = useMemo(() => (items && target ? upgrades({ style, gear: g, levels: lv, target, boosts, items, price, rec }) : null), [items, target, style, g, lv, boosts, price, rec]);
  const [reqs, setReqs] = useState({}), reqOf = useMemo(() => (n) => reqs[n] ?? prep.data?.reqs?.[n] ?? (reqs[n] === null ? {} : undefined), [reqs, prep.data]);
  const [sel, setSel] = useBack('OldGear.sel', 'weapon'), [choose, setChoose] = useState(false), [q, setQ] = useState(''), [ask, setAsk] = useState(false);
  const max = cash > 0 ? cash : null, buys = useMemo(() => (up?.cur ? bestBuys(up, { max, levels, reqOf }) : []), [up, max, levels, reqOf]);
  const here = useMemo(() => { if (!up?.cur) return []; const l = up.list.filter((u) => u.slot === sel).sort((a, b) => b.gain - a.gain), can = (u) => { const r = reqOf(u.it.n); return r === undefined || levelOk(r, levels); }, pay = l.find((u) => can(u) && u.price != null && (max == null || u.price <= max)), top = l.find(can), later = l[0]; return [pay, top, later].filter((x, i, a) => x && a.findIndex((y) => y?.it.n === x.it.n) === i); }, [up, sel, reqOf, levels, max]);
  // Welke levels je nodig hebt halen we op voor wat in beeld staat
  useEffect(() => {
    const names = [...new Set([...buys, ...here].map((u) => u.it.n))].filter((n) => reqOf(n) === undefined).slice(0, 10); if (!names.length) return undefined;
    let on = true; Promise.all(names.map((n) => getJSON(`/api/osrs/itemreq/${encodeURIComponent(n)}`, 7 * DAY).then((r) => [n, r.req || null]).catch(() => [n, null]))).then((l) => { if (on) setReqs((r) => ({ ...r, ...Object.fromEntries(l) })); });
    return () => { on = false; };
  }, [buys, here, reqOf]);
  const rate = useMemo(() => (it) => (target ? calcDps(style, swap(g, it.s, it), lv, target, boosts)?.dps || 0 : 0), [style, g, lv, target, boosts]);
  useScene(boss ? bossScene(boss.key) : skillScene(style === 'melee' ? 'Attack' : STYLE_NAME[style]));
  const hits = useMemo(() => { const t = low(q); return t && monsters ? monsters.filter((m) => low(m.n).includes(t)).sort((a, b) => (low(a.n).startsWith(t) ? 0 : 1) - (low(b.n).startsWith(t) ? 0 : 1) || b.lvl - a.lvl).slice(0, 8) : []; }, [q, monsters]);
  if (eq.error || mons.error) return <div className="page mq"><ErrorBox error={eq.error || mons.error} onRetry={() => { eq.reload?.(); mons.reload?.(); }} /></div>;
  if (!items || !monsters || (!prep.data && !prep.error)) return <div className="page mq"><Skel h={560} /></div>;
  const save = (slot, it) => { const base = Object.fromEntries(Object.entries(g).map(([s, x]) => [s, x.id])); if (it) base[slot] = it.id; else delete base[slot]; if (it && slot === 'weapon' && it.h) delete base.shield; if (it && slot === 'shield' && g.weapon?.h) delete base.weapon; set({ style, setups: { ...(st.setups || {}), [style]: base } }); setChoose(false); };
  const x = g[sel], cur = up?.cur, miss = (n) => missWear(reqOf(n), levels), pickT = (m) => { set({ target: { n: m.n, v: m.v } }); setAsk(false); setQ(''); };
  const toggle = (k, v, l) => <button key={k} type="button" aria-pressed={!!v} onClick={() => set({ boosts: { ...boosts, [k]: k === 'spellbook' ? (boosts.spellbook === 'ancient' ? 'standard' : 'ancient') : !boosts[k] } })}>{l}</button>;
  return (
    <div className="page mq og">
      <header className="og-top"><h1>{cur ? <><b>{d2(cur.dps)}</b> DPS tegen {target.n}</> : `Je gear tegen ${target.n}`}</h1>
        <div className="row wrap" style={{ gap: 10 }}>{mine.filter((n) => n !== target.n).slice(0, 4).map((n) => <button key={n} type="button" className="btn" onClick={() => pickT({ n, v: '' })}>{n}</button>)}<button type="button" className="btn" aria-expanded={ask} onClick={() => setAsk(!ask)}>Ander monster</button></div>
        {ask && <div className="mq-choose og-find"><input className="input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek een boss of monster" aria-label="Zoek een boss of monster" />{hits.length > 0 && <ul>{hits.map((m) => <li key={`${m.id}${m.v}`}><button type="button" className="kaal" onClick={() => pickT(m)}><b>{m.n}{m.v ? `, ${m.v}` : ''}</b><small>Combat {m.lvl}</small></button></li>)}</ul>}</div>}
      </header>
      <div className="row wrap" style={{ gap: '10px 34px' }}>
        <div className="wst-pick" role="group" aria-label="Stijl">{Object.entries(STYLE_NAME).map(([k, l]) => <button key={k} type="button" aria-pressed={k === style} onClick={() => { set({ style: k }); setChoose(false); }}>{l}</button>)}</div>
        <div className="wst-pick" role="group" aria-label="Boosts">{toggle('pot', boosts.pot, POT[style])}{toggle('pray', boosts.pray, PRAY[style])}{toggle('task', boosts.task, 'Slayer task')}{style === 'magic' && toggle('spellbook', boosts.spellbook === 'ancient', 'Ancients')}</div>
      </div>
      {!filled && <section className="mq-now"><h2>Is dit wat je draagt?</h2><p>tick. kan je gear niet zien. Dit is een voorstel dat past bij jouw levels{cash > 0 ? ' en je cash' : ''}. Klik op een slot om te kiezen wat je echt hebt.</p>{Object.keys(g).length > 0 && <button type="button" className="btn primary" style={{ marginTop: 12, display: 'inline-flex', width: 'auto', height: 'auto' }} onClick={() => save('head', g.head)}>Ja, dit draag ik</button>}</section>}
      {filled && cur && <section className="mq-now">{!buys.length ? <><h2>Koop nu even niets</h2><p>{max != null ? `Met ${short(max)} gp vindt tick. niets dat minstens 1% meer DPS geeft.` : 'Op de GE vindt tick. niets dat je kunt dragen en minstens 1% meer DPS geeft.'}</p></>
        : <><h2>Dit levert het meeste op</h2><ul>{buys.map((u) => <li key={u.slot}><button type="button" onClick={() => { setSel(u.slot); setChoose(false); }}><ItemImg name={u.it.n} /><b>{u.it.n}</b><em>+{d2(u.gain)} DPS, {Math.round((u.gain / cur.dps) * 100)}%</em><span>{short(u.price)} gp{cash > 0 ? `, ${Math.max(1, Math.round((u.price / cash) * 100))}% van je cash` : ''}</span></button></li>)}</ul></>}</section>}
      <div className="mq-grid">
        <div className="mq-doll">{g.body && <img key={g.body.n} className="who" src={wikiFile('osrs', `${g.body.n} equipped male.png`)} alt={`Personage met ${g.body.n} aan`} referrerPolicy="no-referrer" onError={hideImg} />}
          {SLOTS.filter((k) => !(k === 'shield' && g.weapon?.h)).map((k) => <button key={k} type="button" aria-pressed={k === sel} className={g[k] ? '' : 'leeg'} title={g[k]?.n || `Kies je ${LABEL[k]}`} aria-label={g[k] ? `${LABEL[k]}: ${g[k].n}` : `${LABEL[k]}: kies wat je draagt`} style={{ left: `${POS[k][0]}%`, top: `${POS[k][1]}%` }} onClick={() => { setSel(k); setChoose(false); }}>{g[k] ? <ItemImg name={g[k].n} /> : <span>{LABEL[k]}</span>}</button>)}</div>
        <div className="mq-info">
          <h1>{x ? x.n : `${HET.has(LABEL[sel]) ? 'Welk' : 'Welke'} ${LABEL[sel]} draag je?`}</h1>
          {x && <p>{statsOf(x, style).join(', ') || 'Geen bonus voor deze stijl'}.{price(x) != null ? ` ${short(price(x))} gp op de GE.` : ''}</p>}
          <div className="row wrap" style={{ gap: 10 }}><button type="button" className="btn" aria-expanded={choose || !x} onClick={() => setChoose(!choose)}>{x ? 'Ik draag iets anders' : 'Kies'}</button>{x && <a className="btn" href={href('wiki', x.n)}>Open op de wiki</a>}</div>
          {(choose || !x) && <Choose key={`${style}${sel}`} slot={sel} style={style} items={items} rate={rate} onPick={(it) => save(sel, it)} onClear={x ? () => save(sel, null) : null} cur={x?.id} />}
          {!choose && here.map((u, i) => { const m = miss(u.it.n); return <div key={u.it.id} className={`mq-up ${i ? 'sm' : ''}`}><ItemImg name={u.it.n} /><div>{!i && <span>{m.length ? 'Hierna' : max != null && u.price != null && u.price <= max ? 'Dit past bij je cash' : 'Dit kun je dragen'}</span>}<b>{u.it.n}</b><p>+{d2(u.gain)} DPS. {m.length ? `Je mist nog ${m.join(', ')}. ` : ''}{u.price != null ? `${short(u.price)} gp op de GE.` : 'Niet te koop, dit is een drop of beloning.'}</p></div></div>; })}
          {!choose && x && cur && !here.length && <p>Voor meer DPS hoef je dit slot niet te wisselen.</p>}
        </div>
      </div>
      {cur && <section className="mq-tot"><h2>Je hele set tegen {target.n}</h2><dl>{[[d2(cur.dps), 'DPS'], [cur.maxHit, 'Max hit'], [`${Math.round(cur.acc * 100)}%`, 'Raakkans'], [Number.isFinite(cur.ttk) ? `${Math.round(cur.ttk)}s` : '?', 'Per kill'], [nl(target.hp), 'Hitpoints van de boss']].map(([v, l]) => <div key={l}><dd>{v}</dd><dt>{l}</dt></div>)}</dl>
        <p className="wst-small">Zonder special attacks en zonder de meeste set-effecten{cur.notes?.length ? `. Wel meegeteld: ${cur.notes.join(', ')}` : ''}.{boss && <> <a href={href('bosses', boss.key)}>Boss prep voor {target.n}</a></>}</p></section>}
      {children}
    </div>
  );
}
