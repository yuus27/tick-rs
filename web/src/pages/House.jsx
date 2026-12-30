// House planner (RS3): wat je op jouw Construction level bouwt, waar het staat en wat je ervoor koopt.
import { useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useBack } from '../lib/scroll.js';
import { useHouse } from '../lib/useHouse.js';
import { useScene } from '../lib/scene.js';
import { skillScene } from '../lib/world.js';
import { href } from '../lib/router.js';
import { nl, short } from '../lib/format.js';
import { ABOUT, CAPE, EXTRA, GOAL, KIND, LAYOUT, MIXED, SIP, SKIP, SOURCE, WHERE } from '../lib/housewords.js';
import { fillFor, GOALS, LAYOUTS, MAX_LEVEL, POTIONS, ROOM_COST, ROOMS, SKILL_LEVEL, SKILL_ROOMS, ZONES, roomLimit } from '../../../server/shared/house.js';
import PageTabs from '../components/v3/PageTabs.jsx';
import HouseMap from '../components/v3/HouseMap.jsx';
import { BoxKeys, BoxSteps, Checklist, RoomInfo, Rooms } from '../components/v3/HouseParts.jsx';
import { Empty, ErrorBox, PageHead, Skel } from '../components/ui.jsx';

import { HousePic as Pic } from '../components/v3/HouseMap.jsx';
const gp = (n) => `${short(n)} gp`;
const need = (w) => (w.cape ? 'Eerst een cape met teleports' : w.quest ? <>Eerst <a href={href('quests', w.quest)}>{w.quest}</a></> : `Vanaf ${w.skill} ${w.level}`);
const times = (f) => (f.q > 1 ? `${f.q}× ` : '');

function Info({ f, plan }) {
  const mats = Object.entries(f.mats), row = (n) => plan.shop.find((b) => b.n === n), sum = mats.reduce((a, [n, q]) => a + (row(n)?.each || 0) * q, 0);
  return (
    <aside className="hp-info" aria-live="polite"><Pic key={f.img} file={f.img} w={400} className="big" />
      <h3>{times(f)}{f.n}</h3><p>{ABOUT[f.id](f.tier)}</p>
      {f.why ? <p className="gp">{need(f.why)}</p> : f.done ? <p className="gp">Staat er al</p> : <><p className="gp">{sum ? gp(sum) : 'Niet te koop op de GE'}</p>
        {f.upgrade && <p>{`Je hebt nu een ${f.was}.`}</p>}
        <ul className="hp-mats">{mats.map(([n, q]) => <li key={n}><Pic file={`${n}.png`} /><span>{nl(q)}× {n}</span><em>{row(n) ? gp(row(n).each * q) : 'zelf halen'}</em></li>)}</ul></>}
      {f.next && <p className="dim">{`Op Construction ${f.next.l} bouw je de ${f.next.n}.`}</p>}
      <p className="dim">{`Begint op vakje ${f.at[0][0]} van links en ${f.at[0][1]} van boven.`}</p><a className="btn" href={href('wiki', f.n)}>Op de wiki</a>
    </aside>);
}

export default function House() {
  const { game } = useApp(), [look, setLook] = useState(null), [all, setAll] = useState(false), h = useHouse(look), { plan, level, own, goal, book } = h, [sel, setSel] = useBack('House.sel', null), [view, setView] = useBack('House.view', 'huis'), [want, setTab] = useBack('House.tab', 'plan');
  useScene(game === 'rs3' ? { ...skillScene('Construction'), key: 'house', img: '/api/art/rs3-huis', name: null, fig: null } : null);
  if (game !== 'rs3') return <div className="page"><PageHead title="House planner" /><Empty icon="map" title="Alleen voor RS3">De House planner kent alleen het player-owned house van RS3.</Empty></div>;
  if (book.error && !book.data) return <div className="page"><div className="card"><ErrorBox error={book.error} onRetry={book.reload} /></div></div>;
  if (!plan || !book.data) return <div className="page hp" aria-busy="true"><Skel h={380} /><Skel h={520} /></div>;
  const { build, cost } = plan, cur = plan.items.find((f) => f.id === sel) || build.find((f) => !f.done) || build[0] || plan.items[0], left = build.filter((f) => !f.done), soon = plan.next.slice(0, 6), portalsOn = plan.slots > 0, sips = plan.potions, big = h.layout === 'skill', count = big ? SKILL_ROOMS : ROOMS.length, zone = big && ZONES.find((z) => `zone:${z.id}` === sel);
  const has = { plan: true, build: true, shop: true, tele: (portalsOn && plan.portals.length + plan.later.length > 0) || plan.box >= 0 || level >= 81, pots: sips.length > 0, capes: true, check: level >= 50 }, tab = has[want] ? want : 'plan'; // een lager level kan een onderdeel weghalen
  const pots = sips.map((k) => { const f = fillFor(k, h.hours), each = book.data.byName[f.ge.toLowerCase()]?.buy ?? null; return { k, ...f, cost: each == null || !POTIONS[k].buy ? null : each * f.n }; }), potSum = pots.reduce((a, x) => a + (x.cost || 0), 0);
  const showRoom = (id) => { setSel(`zone:${id}`); setTab('plan'); requestAnimationFrame(() => document.getElementById('hp-plan')?.scrollIntoView({ block: 'start', behavior: 'smooth' })); };
  return (
    <div className="page hp">
      <header className="hp-top"><h1>{!build.length ? 'Je huis begint klein' : !left.length ? 'Je huis is klaar voor elke trip' : 'Je huis, klaar voor elke trip'}</h1>
        <p>{big ? 'Je portal in het midden, je pets links, je tuin rechts. Loop naar het zuiden voor een kamer per skill.' : 'Vijf kamers rond één binnenplaats. Je teleports staan buiten naast je portal, je refill is één deur verder.'}</p>
        <div className="hp-seg" role="group" aria-label="Waar gebruik je je huis voor">{GOALS.map((g) => <button key={g} type="button" className="btn" aria-pressed={g === goal} onClick={() => h.setGoal(g)}>{GOAL[g]}</button>)}</div>
        <label className="hp-lv"><span>Construction</span><input type="range" min={1} max={MAX_LEVEL} value={level} style={{ '--v': `${((level - 1) / (MAX_LEVEL - 1)) * 100}%` }} onChange={(e) => setLook(Number(e.target.value))} /><b>{level}</b></label>
        {look != null && own != null && look !== own ? <button type="button" className="btn" onClick={() => setLook(null)}>{`Terug naar jouw level ${own}`}</button> : <p className="hint">{own == null ? 'Schuif naar jouw level.' : 'Dit is jouw level. Schuif om vooruit te kijken.'}</p>}
        <div className="hp-sum"><div><b>{gp(cost.total)}</b>nog te kopen op de GE</div><div><b>{gp(ROOM_COST * count)}</b>{big ? 'voor zestien kamers' : 'voor de vijf kamers'}</div>{plan.next[0] && <div><b>{plan.next[0].l}</b>{`Construction voor je ${plan.next[0].n}`}</div>}</div>
      </header>
      {h.start != null && h.start !== 'done' && <p className="hp-note"><b>Begin hier:</b> doe eerst de korte quest <a href={href('quests', "There's No Place Like Home...")}>{"There's No Place Like Home..."}</a> in Rimmington. Daarmee krijg je je plot gratis.</p>}

      <PageTabs label="Onderdelen van je huis" cur={tab} set={setTab} tabs={[['plan', 'Plattegrond', 'Waar alles staat'], ['build', big ? 'Kamers' : 'Bouwen', left.length ? `Nog ${left.length} te gaan` : 'Alles staat er'], ['shop', 'Boodschappen', cost.total ? gp(cost.total) : 'Niets nodig'], has.tele && ['tele', 'Teleports', 'Nexus en jewellery box'], has.pots && ['pots', 'Potions', 'Voor je cauldrons'], ['capes', 'Capes en tips', 'Wat je wel en niet neemt'], has.check && ['check', 'Checklist', 'Alles om aan te sluiten']]} />
      {tab === 'plan' && <>
      <section id="hp-plan"><h2 className="h">De plattegrond</h2>
        <div className="hp-seg" role="group" aria-label="Hoeveel kamers">{LAYOUTS.map((l) => <button key={l} type="button" className="btn" aria-pressed={l === h.layout} onClick={() => { h.setLayout(l); setSel(null); setView('huis'); }}>{LAYOUT[l]}</button>)}</div>
        {big && level < SKILL_LEVEL && <p className="hp-note"><b>{`Nu passen er ${roomLimit(level)} kamers.`}</b> {`Alle ${SKILL_ROOMS} kamers kun je plaatsen vanaf Construction ${SKILL_LEVEL}. Begin bij Portal en huis.`}</p>}
        <p>Eén vakje is één tegel op je plot van 48 bij 48. Klik op een meubel of een kamer. Wat je hiervoor niet gebruikt of nog niet kunt bouwen, is vervaagd.</p>
        <div className="hp-seg" role="group" aria-label="Zoom">{(big ? [['huis', 'Hele plot'], ['hub', 'Portal en huis'], ['skill', 'Skilling rooms']] : [['huis', 'Alleen het huis'], ['plot', 'Hele plot']]).map(([k, n]) => <button key={k} type="button" className="btn" aria-pressed={k === view} onClick={() => setView(k)}>{n}</button>)}</div>
        <div className="hp-plan"><div><HouseMap plan={plan} layout={h.layout} view={view} sel={zone ? sel : cur.id} onPick={setSel} />
          <div className="hp-key">{Object.entries(KIND).filter(([k]) => big || k !== 'bu').map(([k, [c, n]]) => <span key={k}><i style={{ background: c }} />{n}</span>)}<span><i style={{ background: '#ffc861' }} />Doorgang</span></div></div>{zone ? <RoomInfo z={zone} plan={plan} onPick={setSel} /> : <Info f={cur} plan={plan} />}</div>
        <p className="wst-small">De wiki geeft geen maten van meubels. De vakken zijn een schatting met speling, dus schuif in build mode gerust een tegel. Verplaatsen is gratis.</p></section>
      </>}

      {tab === 'build' && <>
      {big ? <Rooms plan={plan} onTick={h.tick} onShow={showRoom} /> : build.length > 0 && <section><h2 className="h">Wat je bouwt</h2><p>Vink af wat er al staat. De boodschappenlijst rekent mee.</p>
        <div className="hp-build">{build.map((f) => <label key={f.id} className={f.done ? 'done' : ''}><Pic file={f.img} w={200} /><span><b>{times(f)}{f.n}</b><small>{f.upgrade ? `Beter dan je ${f.was}` : `Construction ${f.l}`}</small></span><input type="checkbox" checked={f.done} onChange={() => h.tick(f)} aria-label={`${f.n} staat er al`} /></label>)}</div></section>}

      {soon.length > 0 && <section><h2 className="h">Wat er hierna bij komt</h2><ul className="hp-soon">{soon.map((x) => <li key={x.n}><Pic file={x.img} w={200} /><b>{x.l}</b><span>{x.n}</span></li>)}</ul></section>}
      {plan.locked.some((f) => f.why.skill !== 'Construction') && <ul className="hp-lock">{plan.locked.filter((f) => f.why.skill !== 'Construction').map((f) => <li key={f.id}><b>{f.n}</b> {need(f.why)}</li>)}</ul>}
      </>}

      {tab === 'shop' && <>
      {(plan.shop.length > 0 || plan.self.length > 0) && <section><h2 className="h">Boodschappenlijst</h2><p>{cost.runes ? `${gp(cost.furniture)} aan meubels en ${gp(cost.runes)} aan runes voor je nexus.` : `${gp(cost.furniture)} aan meubels.`}</p>
        <ul className="hp-shop">{(all ? plan.shop : plan.shop.slice(0, 14)).map((b) => <li key={b.n}><Pic file={`${b.n}.png`} /><span>{nl(b.q)}× {b.n}<small>{`${gp(b.each)} per stuk`}{book.data.byName[b.n.toLowerCase()]?.rel === 'onbetrouwbaar' ? ', prijs onzeker' : ''}</small></span><em>{gp(b.total)}</em></li>)}</ul>{plan.shop.length > 14 && <button type="button" className="btn hp-more" onClick={() => setAll(!all)}>{all ? 'Toon minder' : `Toon alle ${plan.shop.length}`}</button>}
        {plan.self.length > 0 && <div className="hp-note"><b>Dit staat niet op de GE</b><ul className="hp-mats">{plan.self.map((b) => <li key={b.n}><Pic file={`${b.n}.png`} /><span>{nl(b.q)}× {b.n}{SOURCE[b.n] ? `. ${SOURCE[b.n]}.` : ''}</span></li>)}</ul></div>}</section>}
      </>}

      {tab === 'tele' && <>
      {(plan.box >= 0 || level >= 81) && <section><h2 className="h">Je jewellery box</h2><BoxSteps plan={plan} level={level} onTick={h.tickMat} /><BoxKeys goal={goal} tier={plan.box} /></section>}
      </>}

      {tab === 'check' && <>
      {level >= 50 && <section><h2 className="h">Je checklist</h2><p>Alles wat je kunt aansluiten op één plek. tick. onthoudt wat je afvinkt.</p><Checklist plan={plan} h={h} level={level} /></section>}
      </>}

      {tab === 'tele' && <>
      {portalsOn && plan.portals.length + plan.later.length > 0 && <section id="hp-nexus"><h2 className="h">Je portal nexus</h2><p>{plan.portals.length ? `Er passen ${plan.slots} teleports in. Begin met deze, in deze volgorde. Vink af wat er al in zit.` : 'Je kunt deze spells nog niet. Hieronder zie je wat je ervoor nodig hebt.'}</p>
        {plan.portals.length > 0 && <ol className="hp-nex">{plan.portals.map((p, i) => <li key={p.n} className={h.portals[p.n] ? 'done' : ''}><label><i>{i + 1}</i><span><b>{p.n}</b><small>{WHERE[p.n]}{p.x ? `. ${EXTRA[p.x]}` : ''}</small></span><em>{short(p.cost)}</em><input type="checkbox" checked={!!h.portals[p.n]} onChange={() => h.tickPortal(p.n)} aria-label={`${p.n} zit er al in`} /></label></li>)}</ol>}
        {plan.later.length > 0 && <details className="bb-more"><summary>{`Later (${plan.later.length})`}</summary><ul className="hp-lock">{plan.later.map((p) => <li key={p.n}><b>{p.n}</b> {p.why ? need(p.why) : 'Past er pas in met een grotere nexus'}</li>)}</ul></details>}
        {plan.free.length > 0 && <p className="hp-note"><b>{`Sla deze over en bespaar ${gp(plan.saved)}:`}</b> {plan.free.map((x) => x.n).join(', ')}. Daar kom je al met een lodestone of je jewellery box.</p>}</section>}
      </>}

      {tab === 'pots' && <>
      {sips.length > 0 && <section><h2 className="h">Deze potions in je cauldrons</h2><p>{MIXED[goal]} Vol hoeft niet: schuif naar hoeveel uur je vooruit wilt.</p>
        <label className="hp-lv hp-hr"><span>Genoeg voor</span><input type="range" min={1} max={25} value={h.hours} style={{ '--v': `${((h.hours - 1) / 24) * 100}%` }} onChange={(e) => h.setHours(Number(e.target.value))} aria-label="Aantal uur" /><b>{`${h.hours} uur`}</b></label>
        <ul className="hp-pots">{pots.map((x) => { const k = x.k, p = POTIONS[k]; return <li key={k}><Pic file={plan.items.find((f) => f.id === 'cauldron').img} w={200} className="c" /><Pic file={p.f} className="p" /><h3>{p.n}</h3><strong>{nl(x.n)}×</strong><b>{x.d === 6 ? 'flasks met 6 doses' : 'potions met 4 doses'}</b><p>{SIP[k]}</p><small>{x.full ? 'Helemaal vol.' : `${nl(x.doses)} van de 250 doses.`} {p.buy ? (x.cost ? `${gp(x.cost)} op de GE.` : 'Te koop op de GE.') : `Maak je zelf, Herblore ${p.h}.`}</small></li>; })}</ul>
        {potSum > 0 && <p>{`Wat je op de GE koopt, kost samen ${gp(potSum)}. Je mag potions noted in de cauldron doen.`}</p>}</section>}
      </>}

      {tab === 'capes' && <>
      {!plan.items.find((f) => f.id === 'stand').why && <section><h2 className="h">Welke cape op welke stand</h2><p>Je kunt zoveel stands bouwen als je wilt. Zet ze in deze volgorde. Een cape met hood past er niet op, dus gebruik de losse.</p>
        <ul className="hp-capes">{plan.capes.map((c) => <li key={c.id} className={c.have === false ? 'no' : ''}><Pic file={c.f} w={300} /><h3>{c.n}</h3><p>{CAPE[c.id][0]}</p><b>{c.have === false ? `Nog nodig: ${CAPE[c.id][1]}` : CAPE[c.id][1]}</b></li>)}</ul></section>}

      <section><h2 className="h">Laat dit staan</h2><p>Dit staat in veel huizen, maar je hebt er weinig aan.</p><ul className="hp-skip">{SKIP.filter(([, n]) => !big || n === SKIP[1][1]).map(([f, n, t]) => <li key={n}><Pic file={f} w={200} /><span><b>{n}</b>{t}</span></li>)}</ul></section>
      </>}

      <p className="wst-small">Levels, materialen en teleports van de RuneScape Wiki. Prijzen zijn instant buy op de GE.</p>
    </div>
  );
}
