// De bossladder: alleen wat jij echt aankunt staat vooraan. Daarna de kortste weg naar een nieuwe boss, waar je nog te zwak voor bent
// en (achter een klik) waar je nog niet in mag. Het oordeel komt uit lib/bossboard.js, hetzelfde als op de bosspagina.
import { curGame } from '../lib/games.js';
import { useMemo } from 'react';
import { useApp } from '../lib/store.jsx';
import { useBack } from '../lib/scroll.js';
import { useBossBoard } from '../lib/usePrep.js';
import { nextSteps, needsOf, stepName } from '../lib/bossboard.js';
import { bossName, killText } from '../lib/bosses.js';
import { STYLES, styleLevel, whyText, ARMOUR_SLOTS } from '../lib/bossprep.js';
import { href } from '../lib/router.js';
import { nl, short } from '../lib/format.js';
import { ErrorBox, Skel } from './ui.jsx';
import { pic } from '../lib/pic.js';

const hide = (e) => { e.currentTarget.style.visibility = 'hidden'; };
const art = (b) => `/api/art/${curGame()}-boss-${b.key}`;
const LABEL = { now: 'Dit kun je aan', tight: 'Kan, maar krap', later: 'Nog niet sterk genoeg', locked: 'Je mag nog niet naar binnen', done: 'Verslagen' };
const TONE = { now: 'up', tight: 'acc', later: 'down', locked: 'down', done: 'up' };
const tierOf = (y) => (y.x.b.o ? y.x.b.t : y.r?.rec?.weapon || y.r?.rec?.armour || 0);
const GROUPS = [['Tot tier 70', 0, 79], ['Vanaf tier 80', 80, 89], ['Vanaf tier 90', 90, 999]], OLD_GROUPS = [['Voor beginners', 0, 0], ['Mid game', 1, 1], ['Late game', 2, 2], ['Endgame', 3, 9]];

function label(g, { x, a }) {
  if (x.b.need && a?.ask.some((r) => r.id === 'need')) return x.b.need;
  if (x.b.team) return 'Met een team';
  if (g === 'now' && x.b.skill) return 'Skilling boss';
  if (g === 'now' && a?.ask.some((r) => r.gear)) return 'Je levels kloppen, check je gear';
  return LABEL[g];
}
const needText = (y) => { const n = needsOf(y); return [...n.skills.map((s) => `${s.skill} ${s.level}`), ...n.quests, ...(n.gear.weapon ? [`tier ${n.gear.weapon} weapon`] : []), ...(n.gear.armour ? [`tier ${n.gear.armour} armour`] : [])]; };

// Wat de goedkoopste gear van die tier kost, als alles een prijs heeft
function gearCost(items, gear, style) {
  if (!items || (!gear.weapon && !gear.armour)) return null;
  const low = (s, t) => items.filter((i) => i.s === s && i.t >= t && i.t < t + 10 && i.c === style.toLowerCase() && i.cost != null).reduce((a, i) => Math.min(a, i.cost), Infinity);
  let sum = gear.armour ? ARMOUR_SLOTS.reduce((a, s) => a + low(s, gear.armour), 0) : 0;
  if (gear.weapon) sum += Math.min(low('2h', gear.weapon), low('mh', gear.weapon) + low('ohw', gear.weapon));
  return Number.isFinite(sum) ? sum : null;
}

function Meter({ label, have, need, max, fmt = String, tone, note }) {
  const ok = tone || (!need || have >= need ? 'up' : 'down');
  return (
    <div className={`bb-meter ${ok}`}>
      <p><b>{label}</b><span>{need ? `${fmt(have)} van ${fmt(need)}` : fmt(have)}</span></p>
      <div className="bb-bar"><i style={{ width: `${Math.min(100, (have / max) * 100)}%` }} />{need > 0 && <u style={{ left: `${Math.min(99.3, (need / max) * 100)}%` }} />}</div>
      {note && <p className="bb-note">{note}</p>}
    </div>
  );
}
const tier = (n) => `tier ${n}`;

function Detail({ y, g, levels, addGoal, value }) {
  const { x, r, a } = y, { b } = x, rec = r?.rec || {}, d = r?.doll, ev = value(b).ev;
  const w = d ? d.weaponTier ?? d.canWeapon : null, m = d ? d.armourTier ?? d.canArmour : null, hit = a?.hit;
  return (
    <aside className="bb-det" aria-live="polite">
      <img src={art(b)} alt="" onError={hide} />
      <h2>{bossName(b)}</h2>
      <p className={TONE[g]}><b>{label(g, y)}</b></p>
      {a && <p>{whyText(a, x)}</p>}
      {!b.skill && r && <div className="col" style={{ gap: 14 }}>
        {rec.combat > 0 && <Meter label={r.style} have={styleLevel(levels, r.style)} need={rec.combat} max={r.style === 'Necromancy' ? 120 : 99} />}
        {rec.weapon > 0 && w != null && <Meter label={d.weaponTier == null ? 'Weapon dat je kunt dragen' : 'Weapon'} have={w} need={rec.weapon} max={100} fmt={tier} />}
        {rec.armour > 0 && m != null && <Meter label={d.armourTier == null ? 'Armour die je kunt dragen' : 'Armour'} have={m} need={rec.armour} max={100} fmt={tier} />}
        {rec.prayer > 0 && <Meter label="Prayer" have={levels.Prayer ?? 1} need={rec.prayer} max={99} />}
        {hit?.big && <Meter label="Zwaarste klap" have={hit.big.v} max={hit.lp} fmt={nl} tone={hit.big.v >= hit.lp ? 'down' : hit.big.v >= hit.lp * 0.7 ? 'acc' : 'up'} note={hit.big.v >= hit.lp ? `Zonder de juiste prayer ben je in één klap dood. Je hebt ${nl(hit.lp)} ${b.o ? 'hitpoints' : 'life points'}.` : `Je hebt ${nl(hit.lp)} ${b.o ? 'hitpoints' : 'life points'}.`} />}
      </div>}
      {ev != null && <p className="muted">Gemiddeld {short(ev)} gp per kill</p>}
      <div className="row wrap" style={{ gap: 8 }}><a className="btn primary" href={href('bosses', b.key)}>Open Boss prep</a>{g !== 'done' && <button type="button" className="btn" onClick={() => addGoal(x, a)}>Zet als goal</button>}</div>
    </aside>
  );
}

export default function BossBoard({ bosses, addGoal }) {
  const { levels, wealth, rsn } = useApp(), { plan, value } = bosses;
  const { prep, board, next, xp, error } = useBossBoard(bosses), [sel, setSel] = useBack('Bosses.pick', null);
  const steps = useMemo(() => (board ? nextSteps(board, (s) => xp[s], 3) : []), [board, xp]);
  if (error && !board) return <ErrorBox error={error} onRetry={prep.retry} />;
  if (!board) return <><header className="bb-top"><div><h1>Even kijken wat jij aankunt</h1><p>tick. haalt je gear en het advies van de wiki op. De eerste keer duurt dat even.</p></div></header><Skel h={460} /></>;
  const all = Object.entries(board).flatMap(([g, l]) => l.map((y) => ({ g, y }))), can = [...board.now.map((y) => ({ g: 'now', y })), ...board.tight.map((y) => ({ g: 'tight', y }))];
  const cur = all.find((r) => r.y.x.b.key === sel) || (next && all.find((r) => r.y.x === next.x)) || can[0] || all[0];
  const pick = (y) => { setSel(y.x.b.key); if (window.innerWidth < 1100) requestAnimationFrame(() => document.querySelector('.bb-det')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })); };
  const old = curGame() === 'osrs', noGear = !prep.owned.size && !prep.gearError, cash = wealth?.[`${curGame()}:${String(rsn || '').trim().toLowerCase()}`]?.cash;
  const Name = ({ y, sub }) => <button type="button" aria-pressed={cur.y === y} onClick={() => pick(y)}>{bossName(y.x.b)}{sub && <span> {sub}</span>}</button>;
  return (
    <>
      <header className="bb-top">
        <div>
          <h1>{can.length ? board.now.length ? 'Deze bosses kun je echt aan' : 'Deze bosses kunnen, maar het wordt krap' : board.done.length ? 'Je volgende boss vraagt nog training' : 'Nog even trainen voor je eerste boss'}</h1>
          <p>{old ? 'tick. vergelijkt je levels, Prayer, quests en hitpoints met wat een boss vraagt.' : 'tick. vergelijkt je levels, gear, Prayer, quests en life points met wat de wiki aanraadt.'}{noGear && !old ? ' Je hebt nog geen gear afgevinkt, dus tick. kijkt nu alleen of je hem kunt dragen.' : ''}</p>
          <div className="row wrap" style={{ gap: 10, marginTop: 16 }}><a className="btn" href={href('bosses', 'collection')}>Je boss collection</a>{noGear && !old && <a className="btn" href={href('gear')}>Vink je gear af</a>}</div>
        </div>
        <p className="bb-count"><b>{board.done.length}</b> van {plan.list.length} verslagen</p>
      </header>
      <div className="bb-duo">
        <div className="col" style={{ gap: 34 }}>
          {can.length > 0 && <div className="bb-cards">{can.map(({ g, y }) => (
            <button key={y.x.b.key} type="button" className={g} aria-pressed={cur.y === y} onClick={() => pick(y)}><img {...pic(art(y.x.b))} alt="" loading="lazy" onError={hide} /><strong>{bossName(y.x.b)}</strong><span className={TONE[g]}>{label(g, y)}</span></button>
          ))}</div>}
          {steps.length > 0 && <section className="col" style={{ gap: 12 }}><h2 className="h">Wat opent voor jou de volgende boss?</h2>
            <ol className="bb-steps">{steps.map((s) => { const y = s.list[0], gp = gearCost(y.r?.items, s.gear, y.r?.style || STYLES[0]), l = needText(y); return (
              <li key={s.key}><button type="button" aria-pressed={cur.y === y} onClick={() => pick(y)}><h3>{stepName(s)}</h3><p>{l.slice(0, 4).join(', ')}{l.length > 4 ? ` en ${l.length - 4} meer` : ''}</p>{s.xp > 0 && <p>Nog <b>{nl(Math.round(s.xp / 1000) * 1000 || Math.round(s.xp))} XP</b></p>}
                {gp != null ? <p>Gear vanaf <b>{short(gp)} gp</b>{cash > 0 && gp > cash ? ', meer dan je cash' : ''}</p> : !old && !s.gear.weapon && !s.gear.armour && !noGear && !y.x.b.skill && <p>Je gear is al goed</p>}<img src={art(y.x.b)} alt="" loading="lazy" onError={hide} /></button></li>); })}</ol></section>}
          {board.later.length > 0 && <section className="col" style={{ gap: 12 }}><h2 className="h">Hier ben je nog niet sterk genoeg voor</h2>
            {(curGame() === 'osrs' ? OLD_GROUPS : GROUPS).map(([t, lo, hi]) => { const l = board.later.filter((y) => !y.x.b.skill && tierOf(y) >= lo && tierOf(y) <= hi); return l.length > 0 && <div key={t} className="bb-row"><h3>{t}</h3><div className="bb-names">{l.map((y) => <Name key={y.x.b.key} y={y} />)}</div></div>; })}
            {board.later.some((y) => y.x.b.skill) && <div className="bb-row"><h3>Skilling bosses</h3><div className="bb-names">{board.later.filter((y) => y.x.b.skill).map((y) => <Name key={y.x.b.key} y={y} />)}</div></div>}
          </section>}
          {board.locked.length > 0 && <details className="bb-more"><summary>{board.locked.length === 1 ? 'Toon ook de boss waar je nog niet in mag' : `Toon ook de ${board.locked.length} bosses waar je nog niet in mag`}</summary><div className="bb-names">{board.locked.map((y) => { const l = y.x.miss; return <Name key={y.x.b.key} y={y} sub={`${l.slice(0, 2).join(', ')}${l.length > 2 ? ' en meer' : ''}`} />; })}</div></details>}
          {board.done.length > 0 && <section className="col" style={{ gap: 12 }}><h2 className="h">Al verslagen</h2>
            <ol className="bl-line">{board.done.map((y) => { const e = value(y.x.b).ev; return <li key={y.x.b.key}><a href={href('bosses', y.x.b.key)}><span className="bl-pic"><img src={art(y.x.b)} alt="" loading="lazy" onError={hide} /></span><b>{bossName(y.x.b)}</b><span className="muted">{killText(y.x)}{e != null ? `, ${short(e)} per kill` : ''}</span></a></li>; })}</ol></section>}
        </div>
        <Detail y={cur.y} g={cur.g} levels={levels} addGoal={addGoal} value={value} />
      </div>
      <p className="small dim" style={{ margin: 0 }}>Hoe goed je een gevecht kent, kan tick. niet meten. Het advies van de wiki is hier de maatstaf. Heb je een boss eerder verslagen, vink hem dan af op zijn eigen pagina.</p>
    </>
  );
}
