// Onderdelen van de House planner: de kamers per skill, de jewellery box met zijn toetsen en de checklist.
import { useState } from 'react';
import { nl, short } from '../../lib/format.js';
import { ABOUT, CAPE, CAT, GOAL, NOROOM, SOURCE, ZONE } from '../../lib/housewords.js';
import { GOOD_KEYS, KEYS, ZONES } from '../../../../server/shared/house.js';
import { HousePic as Pic } from './HouseMap.jsx';
import { SkillIcon } from '../ui.jsx';

const gp = (n) => `${short(n)} gp`;
const need = (w) => (w.cape ? 'Eerst een cape met teleports' : w.quest ? `Eerst ${w.quest}` : `Vanaf ${w.skill} ${w.level}`);
const costOf = (f, plan) => Object.entries(f.mats).reduce((a, [n, q]) => a + (plan.shop.find((b) => b.n === n)?.each || 0) * q, 0);

// Rechts van de kaart: wat er in de aangeklikte kamer staat
export function RoomInfo({ z, plan, onPick }) {
  const list = plan.items.filter((f) => f.zone === z.id), sum = list.filter((f) => f.use).reduce((a, f) => a + costOf(f, plan), 0);
  return (
    <aside className="hp-info" aria-live="polite"><h3>{z.skill && <SkillIcon skill={z.skill} size={36} />}{ZONE[z.id][0]}</h3><p>{ZONE[z.id][1]}</p>{sum > 0 && <p className="gp">{gp(sum)}</p>}
      <ul className="hp-in">{list.map((f) => <li key={f.id}><button type="button" onClick={() => onPick(f.id)}><Pic file={f.img} w={200} /><span><b>{f.q > 1 ? `${f.q}× ` : ''}{f.n}</b><small>{f.why ? need(f.why) : f.done ? 'Staat er al' : ABOUT[f.id](f.tier)}</small></span></button></li>)}</ul>
      <p className="dim">{`Vakken ${z.x} t/m ${z.x + z.w - 1} van links, ${z.y} t/m ${z.y + z.h - 1} van boven.`}</p></aside>);
}

export function Rooms({ plan, onTick, onShow }) {
  const [wide] = useState(() => window.innerWidth > 700); // op een telefoon klap je de kamer open die je wilt zien
  return (
    <section><h2 className="h">De kamers</h2><p>De skills staan bij elkaar zoals RS3 ze indeelt. Vink af wat er al staat, de boodschappenlijst rekent mee.</p>
      <div className="hp-rooms">{Object.entries(CAT).flatMap(([c, [color, name]]) => ZONES.filter((z) => z.cat === c).map((z) => { const list = plan.build.filter((f) => f.zone === z.id), done = list.filter((f) => f.done).length; return list.length ? (
        <details key={z.id} open={wide} style={{ '--k': color }}><summary>{z.skill && <SkillIcon skill={z.skill} size={30} />}<span><b>{ZONE[z.id][0]}</b><small>{name}</small></span><em>{`${done} van ${list.length}`}</em></summary>
          <div className="hp-ck">{list.map((f) => <label key={f.id}><input type="checkbox" checked={f.done} onChange={() => onTick(f)} /><Pic file={f.img} w={200} /><span>{f.q > 1 ? `${f.q}× ` : ''}{f.n}<small>{f.upgrade ? `Beter dan je ${f.was}` : `Construction ${f.l}`}</small></span></label>)}</div>
          <button type="button" className="btn" onClick={() => onShow(z.id)} aria-label={`Toon ${ZONE[z.id][0]} op de plattegrond`}>Op de plattegrond</button></details>) : null; }))}</div>
      <div className="hp-cat"><h3>Geen eigen kamer</h3><p>Voor deze skills bestaat er geen meubel dat iets doet, of het staat al ergens anders.</p><ul className="hp-lock">{NOROOM.map(([s, w]) => <li key={s}><b>{s}</b>{w ? ` ${w}` : ''}</li>)}</ul></div>
    </section>);
}

export function BoxSteps({ plan, level, onTick }) {
  if (plan.boxes.every((b) => b.done)) return <p>Je hebt de beste al. Deze toetsen maken hem nog sneller.</p>;
  return <><p>Je bouwt hem in drie stappen, en elke stap gebruikt de vorige box. Vink af wat je al in je bank hebt.</p>
    <ul className="hp-steps">{plan.boxes.map((b) => <li key={b.n} className={b.done ? 'done' : ''}><div className="hd"><Pic file={`${b.n} (scenery).png`} w={200} /><div><h3>{b.n}</h3><p>{b.done ? 'Staat er al' : level < b.l ? `Vanaf Construction ${b.l}` : `Construction ${b.l}`}</p></div></div>
      {!b.done && <div className="hp-ck">{b.mats.map((m) => <label key={m.id}><input type="checkbox" checked={m.have} onChange={() => onTick(m.id)} /><Pic file={`${m.n}.png`} className="s" /><span>{nl(m.q)}× {m.n}{m.each == null && SOURCE[m.n] ? <small>{SOURCE[m.n]}</small> : null}</span>{m.each != null && <em>{gp(m.each * m.q)}</em>}</label>)}</div>}</li>)}</ul></>;
}

// Het toetsenbord van de box, met wat voor jouw doel handig is
export function BoxKeys({ goal, tier }) {
  const [pick, setPick] = useState(null), g = pick || (goal === 'alles' ? 'pvm' : goal);
  return <><h3 className="hp-h3">Deze toetsen wil je kennen</h3><p>Open de box en druk de toets, dan hoef je niet te zoeken. Met Teleport last destination ga je naar je vorige plek.</p>
    <div className="hp-seg" role="group" aria-label="Doel van de toetsen">{Object.keys(GOOD_KEYS).map((k) => <button key={k} type="button" className="btn" aria-pressed={k === g} onClick={() => setPick(k)}>{GOAL[k]}</button>)}</div>
    <ul className="hp-kb">{KEYS.map((k) => <li key={k.n} className={`${GOOD_KEYS[g].includes(k.k) ? 'y' : ''}${tier >= 0 && k.b > tier ? ' later' : ''}`}><kbd>{k.k || 'Klik'}</kbd>{k.n}</li>)}</ul></>;
}

const Bar = ({ title, n, of }) => <><h3>{title}<span>{`${n} van ${of}`}</span></h3><div className="bar"><i style={{ width: `${of ? (n / of) * 100 : 0}%` }} /></div></>;
export function Checklist({ plan, h, level }) {
  const nexus = plan.portals, inIt = nexus.filter((p) => h.portals[p.n]).length, todo = nexus.filter((p) => !h.portals[p.n]).slice(0, 6), mats = plan.boxes.flatMap((b) => b.mats), step = plan.boxes.find((b) => !b.done), s = plan.single;
  const furn = ['box', 'fairy', 'tree', 'seren', 'marker'].map((id) => plan.items.find((f) => f.id === id)).filter(Boolean).map((f) => ({ id: f.id, n: f.n, img: f.img, sub: f.why ? need(f.why) : ABOUT[f.id](f.tier), on: f.done, off: !!f.why, tick: () => h.tick(f) }));
  const other = [...furn, { id: 'watchtower', n: 'Watchtower portal', img: 'Teak portal (scenery).png', sub: `Een losse portal kost ${gp(s.cost)} aan runes. In je nexus is dat tien keer zoveel.` }, ...plan.capes.map((c) => ({ id: `cape-${c.id}`, n: c.n, img: c.f, sub: c.have === false ? `Nog nodig: ${CAPE[c.id][1]}` : CAPE[c.id][1], off: c.have === false || level < 85 }))].map((o) => (o.tick ? o : { ...o, on: !!h.other[o.id], tick: () => h.tickOther(o.id) }));
  return (
    <div className="hp-chk">
      <div><Bar title="Portal nexus" n={inIt} of={nexus.length} />{plan.slots === 0 ? <p>Je eerste nexus bouw je op Construction 74.</p> : todo.length ? <><p>Dit is wat je hierna het best kunt toevoegen.</p><div className="hp-ck">{todo.map((p) => <label key={p.n}><input type="checkbox" checked={false} onChange={() => h.tickPortal(p.n)} /><span>{p.n}</span><em>{short(p.cost)}</em></label>)}</div><button type="button" className="btn" onClick={() => document.getElementById('hp-nexus')?.scrollIntoView({ behavior: 'smooth' })}>Hele lijst</button></> : <p>Alles voor dit doel zit erin.</p>}</div>
      <div><Bar title="Jewellery box" n={mats.filter((m) => m.have).length} of={mats.length} />{step ? <><p>{`Nog nodig voor je ${step.n}:`}</p><div className="hp-ck">{step.mats.filter((m) => !m.have).map((m) => <label key={m.id}><input type="checkbox" checked={false} onChange={() => h.tickMat(m.id)} /><Pic file={`${m.n}.png`} className="s" /><span>{nl(m.q)}× {m.n}</span></label>)}</div>{step.mats.every((m) => m.have) && <p><b>Alles is binnen. Je kunt hem bouwen.</b></p>}</> : <p>Je hebt de Ornate jewellery box.</p>}</div>
      <div><Bar title="Andere portals" n={other.filter((o) => o.on).length} of={other.length} /><div className="hp-ck">{other.map((o) => <label key={o.id} className={o.off && !o.on ? 'off' : ''}><input type="checkbox" checked={o.on} disabled={o.off && !o.on} onChange={o.tick} /><Pic file={o.img} w={100} className="s" /><span>{o.n}<small>{o.sub}</small></span></label>)}</div></div>
    </div>);
}
