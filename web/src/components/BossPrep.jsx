// De onderdelen van Boss prep: de pop met je gear, de checklist, hoe hij vecht, wat je meeneemt, wat hij jou oplevert
// en de collection log. Alles rekent met jouw account (lib/bossprep.js).
import { curGame } from '../lib/games.js';
import { KIT_SLOTS, KIT_LABEL, bagOld, missWear } from '../lib/oldprep.js';
import BarLink from './v3/BarLink.jsx';
import { useEffect, useMemo, useState } from 'react';
import { wikiFile } from '../lib/theme.js';
import { href, wikiHref } from '../lib/router.js';
import { nl, short } from '../lib/format.js';
import { bossName } from '../lib/bosses.js';
import { SLOT_LABEL, SALVE, bagFor, collName, guidePage } from '../lib/bossprep.js';
import { Icon, SkelRows } from './ui.jsx';

// Grote itemplaatjes heten op de wiki "<item> detail.png"; pets en een paar losse items heten anders
const good = new Map();
const tries = (n) => (/\(pet\)$/.test(n) ? [`${n}.png`] : [`${n} detail.png`, `${n} pet.png`, `${n}.png`]);
export function ItemPic({ name, className = '' }) {
  const files = tries(name);
  const [i, setI] = useState(good.get(name) ?? 0);
  useEffect(() => { setI(good.get(name) ?? 0); }, [name]);
  if (i >= files.length) return <span className={`bp-nopic ${className}`}><Icon name="shield" size={30} /></span>;
  return <img key={files[i]} className={className} src={wikiFile(curGame(), files[i])} alt="" loading="lazy" referrerPolicy="no-referrer" onLoad={() => good.set(name, i)} onError={() => { good.set(name, i + 1); setI(i + 1); }} />;
}
const andList = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}`);
const kills = (n) => `${nl(Math.max(1, Math.round(n)))} ${Math.round(n) <= 1 ? 'kill' : 'kills'}`;

// ---------- de pop ----------
const PLACE = { right: 'main', left: 'off', head: 'head', torso: 'torso', legs: 'legs', hands: 'hands', feet: 'feet' };
function Doll({ r, prep, undead }) {
  const [open, setOpen] = useState(null);
  const { doll, items, style } = r;
  const spots = Object.keys(PLACE).filter((k) => doll[k]?.it);
  const guess = spots.filter((k) => !doll[k].owned);
  const cur = open && doll[open] ? open : null;
  if (!spots.length) return <div className="bp-dollwrap"><p className="muted">Voor jouw levels vindt tick. nog geen {style}-gear. Zodra je genoeg getraind hebt, zie je hier een voorstel.</p></div>;
  const slotOf = (k) => (k === 'right' || k === 'left' ? doll[k].slot : k);
  return (
    <div className="bp-dollwrap">
      <div className="bp-doll">
        {spots.map((k) => { const x = doll[k]; return (
          <button key={k} type="button" className={`bp-slot ${PLACE[k]} ${x.owned ? '' : 'ask'} ${open === k ? 'on' : ''}`} onClick={() => setOpen(open === k ? null : k)} aria-expanded={open === k}
            title={`${SLOT_LABEL[slotOf(k)]}: ${x.it.n}, tier ${x.it.t}`} aria-label={`${SLOT_LABEL[slotOf(k)]}: ${x.it.n}, tier ${x.it.t}${x.owned ? '' : ', heb je dit?'}. Kies wat je draagt`}>
            <ItemPic name={x.it.n} />
          </button>
        ); })}
        {['right', 'left', 'hands'].filter((k) => doll[k]?.it).map((k) => <span key={k} className={`bp-lbl ${PLACE[k]} ${doll[k].owned ? '' : 'ask'}`}>{doll[k].it.n.replace(/ \(tier \d+\)$/, '')}<br />{doll[k].owned ? `tier ${doll[k].it.t}` : 'heb je dit?'}</span>)}
        {undead && <button type="button" className={`bp-slot neck ${prep.owned.has(SALVE) ? '' : 'ask'}`} aria-pressed={prep.owned.has(SALVE)} onClick={() => prep.toggleOwn([SALVE])} aria-label="Salve amulet (e): heb je die?"><ItemPic name="Salve amulet (e)" /></button>}
        {undead && <span className={`bp-lbl neck ${prep.owned.has(SALVE) ? '' : 'ask'}`}>Salve amulet (e)<br />{prep.owned.has(SALVE) ? 'heb je' : 'heb je die?'}</span>}
      </div>
      {cur ? <Picker key={`${style}${cur}`} slot={slotOf(cur)} weapon={cur === 'right' || cur === 'left' ? cur : null} items={items} prep={prep} close={() => setOpen(null)} /> : (
        <div className="bp-dollnote">
          {guess.length ? <><p>{guess.length === spots.length ? 'Dit is een voorstel dat past bij jouw levels en deze boss.' : `Van ${guess.length === 1 ? 'één stuk' : `${guess.length} stukken`} weet tick. nog niet of je het hebt.`} Klik op een stuk om te kiezen wat je zelf draagt.</p>
            <button type="button" className="btn" onClick={() => prep.toggleOwn(guess.map((k) => doll[k].it.n), true)}>{guess.length === spots.length ? 'Dit heb ik allemaal' : 'De rest heb ik ook'}</button></>
            : <p>Klik op een stuk om iets anders te kiezen. tick. kan je bank niet zien, dus dit is wat jij hebt afgevinkt.</p>}
        </div>
      )}
    </div>
  );
}
function Picker({ slot, weapon, items, prep, close }) {
  const [q, setQ] = useState('');
  const slots = weapon === 'right' ? ['mh', '2h'] : weapon === 'left' ? ['ohw', 'oh'] : [slot];
  const t = q.trim().toLowerCase();
  const list = useMemo(() => items.filter((x) => slots.includes(x.s) && !x.missing.length && (!t || x.n.toLowerCase().includes(t))).sort((a, b) => (prep.owned.has(b.n) - prep.owned.has(a.n)) || b.score - a.score), [items, slot, t, prep.owned]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="bp-pick">
      <div className="row between" style={{ gap: 10 }}><b className="bp-h">{weapon === 'right' ? 'Welk wapen heb je?' : weapon === 'left' ? 'Wat heb je in je off-hand?' : `Welke ${SLOT_LABEL[slot].toLowerCase()} heb je?`}</b><button type="button" className="btn sm ghost" onClick={close}>Sluiten</button></div>
      <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek een item" aria-label="Zoek een item" />
      <div className="bp-picklist">
        {list.slice(0, 40).map((x) => { const on = prep.owned.has(x.n), fixed = prep.crafted.has(x.n); return (
          <label key={x.n}><input type="checkbox" checked={on} disabled={fixed} onChange={() => prep.toggleOwn([x.n])} /><span>{x.n}</span><small>{fixed ? 'zelf gemaakt' : `tier ${x.t}`}</small></label>
        ); })}
        {!list.length && <p className="muted" style={{ margin: 0 }}>Niets gevonden dat je met jouw levels kunt dragen.</p>}
      </div>
      <p className="small muted" style={{ margin: 0 }}>Je ziet wat je nu kunt dragen, het sterkste eerst.{list.length > 40 ? ' Zoek op naam voor de rest.' : ''}</p>
    </div>
  );
}

// OSRS: je equipment-scherm. Per slot wat je hebt afgevinkt of een voorstel van de wiki dat je kunt dragen
function KitDoll({ r, prep, levels }) {
  const [open, setOpen] = useState(null), { kit, style } = r;
  const spots = KIT_SLOTS.filter((k) => kit?.[k]?.it), guess = spots.filter((k) => !kit[k].owned), cur = open && kit?.[open] ? open : null;
  if (!spots.length) return <div className="bp-dollwrap"><p className="muted">De wiki heeft voor deze boss geen {style}-gear op een rij staan. Kies een andere stijl of kijk op de wikipagina.</p></div>;
  const list = cur ? kit[cur].list : [];
  return (
    <div className="bp-dollwrap">
      <div className="bp-kit">{KIT_SLOTS.map((k) => { const x = kit[k]; if (!x) return <span key={k} className={`k-${k} none`} />; const n = x.it?.n; return (
        <button key={k} type="button" className={`k-${k} ${x.owned ? '' : 'ask'} ${open === k ? 'on' : ''}`} aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)} aria-label={n ? `${KIT_LABEL[k]}: ${n}${x.owned ? '' : ', heb je dit?'}. Kies wat je draagt` : `${KIT_LABEL[k]}: nog niets dat je kunt dragen`}>
          <span className="p">{n ? <ItemPic name={n} /> : <Icon name="lock" size={22} />}</span><small>{n || missWear(x.best.req, levels).join(', ')}</small></button>
      ); })}</div>
      {cur ? <div className="bp-pick">
        <div className="row between" style={{ gap: 10 }}><b className="bp-h">{KIT_LABEL[cur]} voor {style}</b><button type="button" className="btn sm ghost" onClick={() => setOpen(null)}>Sluiten</button></div>
        <div className="bp-picklist">{list.map((x) => { const miss = missWear(x.req, levels); return (
          <label key={x.n}><input type="checkbox" checked={x.own} onChange={() => prep.toggleOwn([x.n])} /><span>{x.n}</span><small className={miss.length ? 'down' : ''}>{miss.length ? miss.join(', ') : x.price != null ? short(x.price) : 'Niet op de GE'}</small></label>); })}</div>
        <p className="small muted" style={{ margin: 0 }}>Het beste staat bovenaan, volgens de wiki. Vink aan wat je hebt.</p>
      </div> : <div className="bp-dollnote">{guess.length ? <><p>{guess.length === spots.length ? 'Dit is een voorstel dat je kunt dragen en dat betaalbaar blijft.' : `Van ${guess.length === 1 ? 'één stuk' : `${guess.length} stukken`} weet tick. nog niet of je het hebt.`} Klik op een stuk om te kiezen wat je zelf draagt.</p>
        <button type="button" className="btn" onClick={() => prep.toggleOwn(guess.map((k) => kit[k].it.n), true)}>{guess.length === spots.length ? 'Dit heb ik allemaal' : 'De rest heb ik ook'}</button></> : <p>Klik op een stuk om iets anders te kiezen. tick. kan je bank niet zien, dus dit is wat jij hebt afgevinkt.</p>}
        {kit.special?.it && <p className="small">Special attack: {kit.special.it.n}</p>}</div>}
    </div>
  );
}

// ---------- ben je er klaar voor ----------
const MARK = { ok: '✓', no: '✕', soft: '!', ask: '?', info: 'i' };
const SAY = { ok: 'Gehaald', no: 'Mist', soft: 'Krap', ask: 'Weet tick. niet', info: 'Om te onthouden' };
export function Ready({ x, r, prep, levels }) {
  const undead = r.a.checks.some((c) => c.id === 'salve');
  const cur = r.options.find((o) => o.s === r.style);
  const offs = r.options.filter((o) => o.off);
  const n = bossName(x.b);
  const note = x.b.only ? `${n} kun je alleen met ${x.b.only} raken.`
    : x.b.o ? (cur.weak.length ? `${cur.s} werkt hier het best.` : cur.off ? null : `De meeste spelers nemen hier ${andList(x.b.best || [])}.`)
    : cur.weak.length ? `${n} is zwak voor ${andList(cur.weak)}, dus ${cur.s} werkt hier goed.`
      : cur.split ? `Met alleen ${cur.s} red je het niet: een van de twee vormen is er immuun voor. Neem een tweede stijl mee, of gebruik Necromancy.`
        : offs.length ? `${andList(offs.map((o) => o.s))} ${offs.length > 1 ? 'doen' : 'doet'} hem ${x.b.almost ? 'bijna ' : ''}niets.` : null;
  const skill = !!x.b.skill;
  return (
    <section className={`bp-ready ${skill ? 'solo' : ''}`}>
      {skill ? null : x.b.o ? <KitDoll r={r} prep={prep} levels={levels} /> : r.doll ? <Doll r={r} prep={prep} undead={undead} /> : prep.gearError ? <div className="bp-dollwrap"><p className="muted">De gear van de wiki laadt nu niet, dus dit deel rekent alleen met je levels.</p></div> : <div className="bp-dollwrap"><SkelRows n={5} h={70} /></div>}
      <div className="col" style={{ gap: 0, minWidth: 0 }}>
        <h2 className="h bp-h2">Ben je er klaar voor?</h2>
        {!skill && <div className="bp-styles" role="group" aria-label="Vechtstijl">
          {r.options.map(({ s }) => { const o = r.options.find((y) => y.s === s); return <button key={s} type="button" className={s === r.style ? 'on' : ''} disabled={o.off} aria-pressed={s === r.style} title={o.off ? `${n} is hier ${x.b.almost ? 'bijna ' : ''}immuun voor` : `Level ${o.level}`} onClick={() => prep.setStyle(s)}>{s}</button>; })}
        </div>}
        {!skill && note && <p className="muted" style={{ margin: '0 0 6px' }}>{note}</p>}
        <ul className="bp-chk">{r.a.checks.map((c) => (
          <li key={c.id} className={c.st}><i aria-label={SAY[c.st]}>{MARK[c.st]}</i><p><b className="bp-h">{c.title}</b><span>{c.text}</span></p>
            {c.toggle ? <button type="button" className="btn sm" aria-pressed={c.st === 'ok'} onClick={() => prep.toggleOwn([c.toggle])}>{c.st === 'ok' ? 'Toch niet' : 'Heb ik'}</button>
              : c.st === 'no' || c.st === 'soft' ? (c.quest ? <a className="btn sm" href={href('quests', c.quest)}>Bekijk quest</a> : c.gear ? <a className="btn sm" href={href('gear')}>Zoek gear</a> : c.skill ? <a className="btn sm" href={href('skills', c.skill)}>Train dit</a> : null)
                : c.st === 'ask' && c.quest ? <a className="btn sm" href={href('quests', c.quest)}>Bekijk quest</a> : null}
          </li>
        ))}</ul>
        <p className="small muted" style={{ margin: '12px 0 0' }}>{skill ? 'Dit gaat over je levels en quests.' : 'Dit gaat over je levels, prayer, quests en gear.'} De mechanics leer je op <a href={wikiHref(guidePage(x.b))}>de wiki</a>.</p>
      </div>
    </section>
  );
}

export function Alternative({ alt, art }) {
  return (
    <section className="bp-alt"><div><h2 className="h bp-h2">{alt ? `Doe tot die tijd ${bossName(alt.x.b)}` : 'Train eerst nog wat verder'}</h2>
      <p>{alt ? (alt.x.kills ? 'Die heb je al verslagen en kun je prima farmen terwijl je hiernaartoe werkt.' : `Je levels zijn hoog genoeg voor deze boss${alt.r.a.verdict === 'check' ? '. Vink op zijn pagina nog even je gear af' : ' en je gear ook'}.`) : 'Er is nog geen boss op de ladder waar je levels hoog genoeg voor zijn. Slayer is een goede manier om je combat levels omhoog te krijgen.'}</p>
      <a className="btn primary" href={alt ? href('bosses', alt.x.b.key) : href('skills', 'Slayer')}>{alt ? `Bekijk ${bossName(alt.x.b)}` : 'Bekijk Slayer'}</a></div>
      {alt && <img src={art(alt.x.b)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
    </section>
  );
}

// ---------- zo vecht hij, neem mee ----------
const LP = () => (curGame() === 'osrs' ? 'hitpoints' : 'life points');
function HitBar({ h, lp }) {
  const over = h.v >= lp;
  return <div className="bp-hit"><span>{h.label}</span><div className={`bp-bar ${over ? 'over' : ''}`}><i style={{ width: `${Math.min(100, (h.v / lp) * 100)}%` }} /></div><div className="row between muted"><span>{nl(h.v)} schade</span><span>{over ? `Meer dan je ${LP()}` : `${nl(lp)} ${LP()}`}</span></div></div>;
}
const STYLE_NAME = { melee: 'melee', ranged: 'ranged', magic: 'magic', necromancy: 'Necromancy', dragonfire: 'dragonfire' };
export function Fight({ x, r, levels, prep, book }) {
  const { hit, tip } = r.a;
  const bag = x.b.o ? bagOld({ b: x.b, rec: r.rec, prep: r.p, levels, style: r.style }) : bagFor({ rec: r.rec, prep: r.p, levels, style: r.style });
  if (x.b.skill) return tip ? <section className="col" style={{ gap: 12 }}><h2 className="h bp-h2">Zo werkt het</h2><p style={{ margin: 0 }}>{tip}</p><p className="small muted" style={{ margin: 0 }}><a href={wikiHref(guidePage(x.b))}>Alle mechanics op de wiki</a></p></section> : null;
  const how = hit.styles.map((s) => STYLE_NAME[s]).filter(Boolean);
  return (
    <section className="bp-fight">
      <div className="col" style={{ gap: 14, minWidth: 0 }}><h2 className="h bp-h2">Zo vecht hij</h2>
        {how.length > 0 && <p>{how.length === 1 ? `Valt alleen aan met ${how[0]}.` : `Valt aan met ${andList(how)}.`} {(hit.normal || hit.special) && `Zo hard kan dat aankomen tegenover jouw ${LP()}:`}</p>}
        {hit.normal && <HitBar h={hit.normal} lp={hit.lp} />}{hit.special && <HitBar h={hit.special} lp={hit.lp} />}
        {hit.kill && <p>Eén van de speciale aanvallen is altijd dodelijk, hoeveel {LP()} je ook hebt.</p>}
        {tip && <p>{tip}</p>}
        <p className="small muted" style={{ margin: 0 }}>{x.b.o ? `Dit is de hoogste schade zonder prayer. Jij hebt ${hit.lp} hitpoints.` : `Dit is de hoogste schade zonder prayer. Je life points zijn ${hit.lp / 100} Constitution × 100, je armour kan er nog wat bij doen.`} <a href={wikiHref(guidePage(x.b))}>Alle mechanics op de wiki</a></p>
      </div>
      <div className="col" style={{ gap: 14, minWidth: 0 }}><h2 className="h bp-h2">Neem mee</h2>
        <ul className="bp-bag">{bag.map((b) => { const row = book?.byName?.[b.n.toLowerCase()]; const p = row?.price; return (
          <li key={b.n}><ItemPic name={b.n} /><span><b>{b.q ? `${b.q}× ` : ''}{b.n}</b><small>{b.why}</small></span><em>{prep.iron ? b.self : p != null ? `${short(p * (b.q || 1))}${b.each ? ' per stuk' : ''}` : 'Niet op de GE'}</em></li>
        ); })}</ul>
        <BarLink style={r.style} />
      </div>
    </section>
  );
}

// ---------- dit levert hij jou op ----------
export function Loot({ u, r, prep, x }) {
  if (!u) return null;
  const need = u.missing.map((m) => m.quest ? `de quest ${m.quest}` : `${m.skill} ${m.level}`);
  const lock = u.unlock?.tasks?.length ? andList(u.unlock.tasks.slice(0, 1)) : null;
  const what = u.list.length === 1 ? u.list[0].it.n : u.set ? 'de hele set' : 'deze stukken';
  let line;
  if (u.via) line = <><b>{u.plates === 1 ? `Eén ${u.via}` : `${nl(u.plates)}× ${u.via}`} is genoeg.</b> Dat kost gemiddeld {kills(u.all)}{u.mats > 0 && !prep.iron ? `, plus ongeveer ${short(u.mats)} aan andere materials` : ''}.</>;
  else if (prep.iron) line = <><b>Zelf farmen dus.</b> {u.list.length > 1 ? `Gemiddeld krijg je om de ${kills(u.first)} een van deze stukken` : `Gemiddeld duurt het ${kills(u.first)}`}{u.all && u.list.length > 1 ? `, en na ${kills(u.all)} heb je alles` : ''}.</>;
  else if (u.total != null && u.buyKills != null && u.all) line = u.buyKills < u.all
    ? <><b>Kopen is sneller.</b> {u.list.length > 1 ? 'Samen kosten ze' : 'Hij kost'} ongeveer {short(u.total)}. Dat verdien je hier gemiddeld in {kills(u.buyKills)}, terwijl zelf farmen {kills(u.all)} duurt.</>
    : <><b>Zelf farmen is sneller.</b> Gemiddeld heb je {what} na {kills(u.all)}. Voor de aankoop van {short(u.total)} moet je hier {kills(u.buyKills)} doen.</>;
  else if (u.total != null) line = <><b>Je kunt ze ook kopen.</b> {u.list.length > 1 ? 'Samen kosten ze' : 'Hij kost'} ongeveer {short(u.total)}.{u.all ? ` Zelf farmen duurt gemiddeld ${kills(u.all)}.` : ''}</>;
  else line = <><b>Dit moet je zelf farmen.</b> {u.list.length > 1 ? `Gemiddeld krijg je om de ${kills(u.first)} een van deze stukken` : `Gemiddeld duurt het ${kills(u.first)}`}{u.all && u.list.length > 1 ? `, en na ${kills(u.all)} heb je alles` : ''}.</>;
  return (
    <section className="bp-loot">
      <div className="row between wrap" style={{ gap: 8 }}><h2 className="h bp-h2">{`Dit levert ${bossName(x.b)} jou op`}</h2><span className="muted">{u.set ? `Tier ${u.tier}, ` : ''}voor {r.style}</span></div>
      <ul className="bp-meet">{u.list.map((l) => <li key={l.it.n}><span className="p"><ItemPic name={l.it.n} /></span><b className="bp-h">{l.it.n.replace(/ \(tier \d+\)$/, '')}</b><small>{l.via ? `${l.need}× ${l.via}` : l.it.price != null && !prep.iron ? `${short(l.it.price)}, kans ${odds(l.p)}` : `Kans ${odds(l.p)}`}{l.now && l.now.t !== l.it.t ? `. Nu tier ${l.now.t}` : ''}</small></li>)}</ul>
      <p>{u.list.every((l) => l.now && l.now.t === l.it.t) && 'Zelfde tier als wat je draagt, maar met meer schade. '}{line}{need.length ? ` Je hebt er ${andList(need)} voor nodig.` : ''}{lock ? ` Je moet bij Kili ook ${lock} hebben gehaald.` : ''}</p>
      {u.thin && !prep.iron && u.total != null && <p className="small muted" style={{ margin: 0 }}>Richtprijs: van deze stukken worden er weinig verhandeld, dus de echte prijs kan afwijken.</p>}
    </section>
  );
}
export const odds = (p) => (p >= 1 ? 'altijd' : p > 0.5 ? `${Math.round(p * 100)}%` : `1 op ${nl(Math.round(1 / p))}`);

// ---------- collection log ----------
export function CollItem({ i, toggle }) {
  return (
    <button type="button" className={`bp-coll ${i.found ? 'found' : ''}`} aria-pressed={i.found} disabled={i.auto} onClick={() => toggle(i.id)} title={i.auto ? (curGame() === 'osrs' ? 'Staat in je collection log' : "Staat in je Adventurer's Log") : i.found ? 'Klik om dit weer uit te zetten' : 'Klik als je dit hebt'}>
      <span className="p"><ItemPic name={i.n} /></span><b className="bp-h">{collName(i.n)}</b>
      <small>{i.found ? (i.auto ? 'Gevonden, gezien door tick.' : 'Gevonden') : i.p ? `${i.via ? `Via ${i.via}, ` : 'Kans '}${odds(i.p)}${i.from ? ` bij ${i.from.replace('Dagannoth ', '')}` : ''}` : i.via ? `Via ${i.via}` : 'Kans staat niet op de wiki'}</small>
      {!i.found && i.k95 != null && <><span className="bp-prog"><i style={{ width: `${i.prog * 100}%` }} /></span><small className="muted">95% kans na {nl(i.k95)} kills</small></>}
    </button>
  );
}
export function Collection({ c, toggle, all = false }) {
  const [more, setMore] = useState(all);
  if (!c.total) return null;
  const big = c.total > 24, list = more || !big ? c.items : c.items.slice(0, 24); // alleen de heel lange logs inkorten
  return (
    <section className="col" style={{ gap: 16 }}>
      <div className="row between wrap" style={{ gap: 8 }}><h2 className="h bp-h2">Collection log</h2><span className="muted">{c.found} van {c.total} gevonden</span></div>
      <div className="bp-colls">{list.map((i) => <CollItem key={i.id} i={i} toggle={toggle} />)}</div>
      <div className="row between wrap" style={{ gap: 10 }}><p className="small muted" style={{ margin: 0 }}>{curGame() === 'osrs' ? 'Klik op een item als je het hebt. Met de WikiSync-plugin in RuneLite vinkt tick. zelf af wat in je collection log staat.' : "Klik op een item als je het hebt. Drops die in je Adventurer's Log staan vinkt tick. zelf af."}</p>
        <span className="row wrap" style={{ gap: 10 }}>{big && !all && <button type="button" className="btn sm" onClick={() => setMore(!more)}>{more ? 'Toon minder' : `Toon alle ${c.total}`}</button>}<a className="btn sm" href={href('bosses', 'collection')}>Je hele collection</a></span></div>
    </section>
  );
}
