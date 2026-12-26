// Action bars (RS3): je bar op je eigen level, wat Revolution doet en wat je zelf drukt. Met een gevecht om te oefenen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useBars } from '../lib/useBars.js';
import { useScene } from '../lib/scene.js';
import { skillScene } from '../lib/world.js';
import { openMini } from '../lib/questmini.js';
import { reducedMotion } from '../lib/motion.js';
import { href } from '../lib/router.js';
import { wikiFile } from '../lib/theme.js';
import { WHAT, whenShort, CLIP_MS } from '../lib/barwords.js';
import { ABILITIES, CAMERA, STYLES, clipSlug, setKey, shown, simulate, styleSkill } from '../../../server/shared/actionbars.js';
import BarStage, { Icon } from '../components/v3/BarStage.jsx';
import BarWall from '../components/v3/BarWall.jsx';
import { Empty, PageHead } from '../components/ui.jsx';

const HEAD = ['', 'Eén toets, de rest gaat vanzelf', 'Twee toetsen, de rest gaat vanzelf', 'Drie toetsen, de rest gaat vanzelf', 'Vier toetsen, de rest gaat vanzelf', 'Vijf toetsen, de rest gaat vanzelf'];
const SELF = ['', 'Eén toets zelf', 'Twee toetsen zelf', 'Drie toetsen zelf', 'Vier toetsen zelf', 'Vijf toetsen zelf'], YOURS = ['', 'Jouw toets', 'Jouw twee toetsen', 'Jouw drie toetsen', 'Jouw vier toetsen', 'Jouw vijf toetsen'];

// De opname is één vel van 5 bij 3; hij loopt alleen als je hem ziet
function Clip({ n }) {
  const box = useRef(null), [ok, setOk] = useState(null), src = `/api/clip/${clipSlug(n)}`;
  useEffect(() => {
    if (!ok || !box.current) return undefined;
    const el = box.current, pose = (f) => { el.style.backgroundPosition = `${(f % 5) * 25}% ${Math.floor(f / 5) * 50}%`; };
    pose(6);
    if (reducedMotion()) return undefined;
    let i = 0; const ms = CLIP_MS[n] || 3000, o = new IntersectionObserver((e) => { clearInterval(i); if (e[0].isIntersecting) i = setInterval(() => pose(Math.floor((performance.now() % ms) / ms * 15)), 90); });
    o.observe(el); return () => { clearInterval(i); o.disconnect(); };
  }, [ok, n]);
  return <div className={`ab-clip${ok === null ? ' wait' : ''}`} ref={box} style={ok ? { backgroundImage: `url(${src})` } : undefined}><img src={src} alt="" loading="lazy" onLoad={() => setOk(true)} onError={() => setOk(false)} /></div>;
}
function When({ k, bar, lantern }) {
  const row = (file, n) => Array.from({ length: n }, (_, i) => <img key={i} src={wikiFile('rs3', file)} alt="" referrerPolicy="no-referrer" />);
  if (k.name === 'Finger of Death') return <>{'Bij 6'} {row('Necrosis.png', 6)}</>;
  if (k.role === 'e') return <>{lantern ? 'Bij 5' : 'Bij 3'} {row('Residual Soul.png', lantern ? 5 : 3)}</>;
  return <span>{whenShort(k, bar)}</span>;
}
function Graph({ sim, bar, own, title, sub, auto }) {
  const y = (v) => 200 - v * 1.28, X = (t) => t / 120 * 1000, d = `M0 200${sim.log.map((e) => ` L${X(e.t).toFixed(1)} ${y(e.ad).toFixed(1)}`).join('')} L1000 ${y(sim.S.ad)}`;
  const ult = new Set(bar.keys.filter((k) => k.role[0] === 'u').map((k) => k.name)), main = bar.keys.find((k) => k.role === 'q')?.name, pos = (t) => `${Math.min(97, Math.max(2.5, t / 1.2))}%`;
  return (
    <figure className={`ab-graph${auto ? ' auto' : ''}`}><figcaption><b>{title}</b>{sub}</figcaption>
      <svg viewBox="0 0 1000 210" preserveAspectRatio="none" aria-hidden="true"><path className="a" d={`${d} L1000 210 L0 210Z`} /><path className="l" d={d} /></svg>
      {ult.size > 0 && <span className="ln" style={{ top: y(60) }} />}
      {sim.log.filter((e) => ult.has(e.n)).map((e) => <Icon key={e.t} n={e.n} own={own} style={{ left: pos(e.t), top: y(ABILITIES[e.n].a === -100 ? 78 : 62) }} />)}
      {sim.log.filter((e) => e.n === main && e.c > 0).map((e) => <Icon key={e.t} className="s" n={e.n} own={own} style={{ left: pos(e.t), top: 190 }} />)}
    </figure>);
}
const times = (sim, own) => sim.ults.map((k) => `${k.n} keer ${shown(k.name, own)}`).join(' en ');

export default function ActionBars({ query }) {
  const { game, rsn } = useApp(), [look, setLook] = useState(null), b = useBars(look), { style, level, mine, own, wasd, keys, bar, set, lantern, mode, setMode } = b, [pick, setPick] = useState('q');
  // Voor het spiekbriefje: wat tick. zelf zag, want dat venster laadt je gear en quests niet
  const saw = JSON.stringify({ hands: b.hands, lack: bar.quest.map((q) => q.quest) }), kept = b.saw;
  useEffect(() => { if (game === 'rs3' && mine != null && look == null && saw !== JSON.stringify(kept)) set({ saw: JSON.parse(saw) }); }, [saw, mine != null, look]); // eslint-disable-line react-hooks/exhaustive-deps
  // Kom je van Gear of een boss, dan staat die style meteen klaar
  useEffect(() => { if (STYLES.includes(query?.s)) { setLook(null); set({ style: query.s }); } }, [query?.s]); // eslint-disable-line react-hooks/exhaustive-deps
  useScene(game === 'rs3' ? skillScene(style === 'Melee' ? 'Attack' : style) : null);
  const auto = useMemo(() => simulate(bar, 'auto', 120, lantern), [bar, lantern]), self = useMemo(() => simulate(bar, 'you', 120, lantern), [bar, lantern]);
  const n = bar.keys.length, sel = bar.keys.some((k) => k.role === pick) ? pick : bar.keys[0]?.role, board = useRef(null), seen = useRef(false);
  const give = (role, c) => { if (wasd && CAMERA.includes(c)) return; set({ keys: setKey(keys, role, c, wasd) }); const i = bar.keys.findIndex((k) => k.role === role); setPick(bar.keys[(i + 1) % n].role); };
  const giveRef = useRef(null); giveRef.current = (c) => sel && give(sel, c);
  // Op je eigen toetsenbord kiezen kan zolang het getekende in beeld is
  useEffect(() => {
    if (!board.current) return undefined;
    const o = new IntersectionObserver((e) => { seen.current = e[0].isIntersecting; }, { threshold: 0.6 }); o.observe(board.current);
    const f = (e) => { if (!seen.current || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || document.querySelector('[role="dialog"], .ab-stage.play')) return; const c = e.key.toUpperCase(); if (/^[A-Z0-9-]$/.test(c)) giveRef.current(c); };
    window.addEventListener('keydown', f); return () => { o.disconnect(); window.removeEventListener('keydown', f); };
  }, [game, n > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  if (game !== 'rs3') return <div className="page"><PageHead title="Action bars" /><Empty icon="bolt" title="Alleen voor RS3">OSRS heeft geen action bars.</Empty></div>;
  const never = auto.ults.length > 0 && auto.ults.every((k) => !k.n), skill = styleSkill(style), isAuto = mode === 'auto' || !n;
  const [head, sub] = !n ? ['Revolution doet alles', `Op level ${level} is er nog niets om zelf te drukken.`] : isAuto ? never ? ['Alles automatisch mist je beste klappen', `Prima voor zwakke monsters. ${shown(auto.ults[0].name, own)} komt er zo bijna nooit uit.`] : ['Alles gaat vanzelf', 'Prima voor zwakke monsters. Bij een boss haal je meer uit je bar als je meedrukt.'] : [HEAD[n], 'Revolution bouwt op. Jij drukt als een ability oplicht.'];
  const controls = (
    <div className="ab-ctl">
      <div className="ab-seg" role="group" aria-label="Combat style">{STYLES.map((s) => <button key={s} type="button" className="btn" aria-pressed={s === style} onClick={() => { setLook(null); set({ style: s }); }}>{s}</button>)}</div>
      {style === 'Melee' && <div className="ab-seg" role="group" aria-label="Wapen">{[['2h', 'Two-handed'], ['dual', 'Dual wield']].map(([k, l]) => <button key={k} type="button" className="btn" aria-pressed={b.hands === k} onClick={() => set({ hands: k })}>{l}</button>)}</div>}
      <div className="ab-seg" role="group" aria-label="Tegen wie vecht je">{[[false, 'Eén monster'], [true, 'Een groep']].map(([k, l]) => <button key={l} type="button" className="btn" aria-pressed={b.group === k} onClick={() => set({ group: k })}>{l}</button>)}</div>
      <label className="ab-lv"><span>{skill} <b>{level}</b></span><input type="range" min="1" max="99" value={Math.min(99, level)} aria-label={`${skill} level`} style={{ '--v': `${(Math.min(99, level) - 1) / 98 * 100}%` }} onChange={(e) => setLook(+e.target.value === mine ? null : +e.target.value)} /></label>
      {look != null && mine != null && <button type="button" className="btn" onClick={() => setLook(null)}>{`Terug naar jouw level ${mine}`}</button>}
      {n > 0 && <div className="ab-seg" role="group" aria-label="Wie drukt er">{[['auto', 'Alles automatisch'], ['you', SELF[n]]].map(([k, l]) => <button key={k} type="button" className="btn" aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}</div>}
    </div>);
  const gift = bar.next && `${skill} ${ABILITIES[bar.next].l}`;
  return (
    <div className="page ab">
      <BarStage bar={bar} style={style} level={level} mode={isAuto ? 'auto' : 'you'} keys={keys} own={own} lantern={lantern} controls={controls}>
        <div><h1>{head}</h1><p>{b.group && !bar.group ? style === 'Melee' && b.hands === 'dual' ? 'Voor een groep kun je beter een two-handed wapen pakken.' : 'Op dit level is je bar voor een groep hetzelfde.' : sub}</p>{mine == null && <p>{rsn ? 'Je levels zijn er nog niet, dus dit is een voorbeeld.' : 'Stel je RSN in, dan klopt de bar met jouw levels.'}</p>}</div>
      </BarStage>
      <BarWall b={b} auto={isAuto} />
      {(bar.next || bar.quest.length > 0) && <ul className="ab-next">
        {bar.next && <li><Icon n={bar.next} own={own} /><span><b>{shown(bar.next, own)}</b> {`komt erbij op ${gift}.`}</span><a className="btn" href={href('skills', skill)}>Zo train je het</a></li>}
        {bar.quest.map((q) => <li key={q.name}><Icon n={q.name} own={own} /><span><b>{shown(q.name, own)}</b> {`krijg je van de quest ${q.quest}.`}</span><a className="btn" href={href('quests', q.quest)}>Bekijk de quest</a></li>)}</ul>}

      {n > 0 && <section><h2 className="h">{YOURS[n]}</h2>
        <ul className={`ab-cards n${n}`}>{bar.keys.map((k) => <li key={k.name}><Clip n={k.name} /><div><Icon n={k.name} own={own} /><h3>{shown(k.name, own)}</h3><p className="w"><kbd>{keys[k.role]}</kbd><When k={k} bar={bar} lantern={lantern} /></p><p>{WHAT[k.name]}</p></div></li>)}</ul>
        {bar.build.length > 0 && <ul className="ab-small">{bar.build.map((x) => <li key={x}><Icon n={x} own={own} /><span><b>{shown(x, own)}</b>{WHAT[x] ? `${WHAT[x]}, gaat vanzelf` : ABILITIES[x].a > 0 ? 'Bouwt adrenaline op, gaat vanzelf' : 'Kost niets, gaat vanzelf'}</span></li>)}</ul>}
      </section>}

      {n > 0 && <section className="ab-keys"><div><h2 className="h">{wasd ? 'Jouw toetsen, naast WASD' : 'Jouw toetsen'}</h2><p>Klik een ability aan en kies een toets, hier of op je eigen toetsenbord. Ze gelden voor al je styles.</p>
        <ul>{bar.keys.map((k) => <li key={k.role}><button type="button" aria-pressed={sel === k.role} onClick={() => setPick(k.role)}><Icon n={k.name} own={own} />{shown(k.name, own)}<kbd>{keys[k.role]}</kbd></button></li>)}</ul></div>
        <div><div className="ab-board" ref={board}>{['1234567890-', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r) => <div key={r}>{[...r].map((c) => { const k = bar.keys.find((x) => keys[x.role] === c), cam = wasd && CAMERA.includes(c); return <button key={c} type="button" className={cam ? 'cam' : k ? 'mi' : ''} aria-disabled={cam || undefined} aria-label={cam ? `${c}, camera` : k ? `${c}, ${shown(k.name, own)}` : c} onClick={() => sel && give(sel, c)}>{k && !cam && <Icon n={k.name} own={own} />}<span>{c}</span></button>; })}</div>)}</div>
          <label className="ab-check"><input type="checkbox" checked={wasd} onChange={(e) => set({ wasd: e.target.checked })} />Ik beweeg de camera met WASD</label></div>
      </section>}

      {n > 0 && auto.ults.length > 0 && <section><h2 className="h">Waarom zelf drukken helpt</h2><p>Revolution schiet een ability af zodra het kan, niet zodra het slim is. Zo blijft er weinig adrenaline over voor je ultimate.</p>
        <Graph auto sim={auto} bar={bar} own={own} title="Alles automatisch" sub={times(auto, own)} /><Graph sim={self} bar={bar} own={own} title={SELF[n]} sub={times(self, own)} />
        <p className="muted">Twee minuten vechten, nagerekend met de kosten en cooldowns van de wiki. In de game kan het iets anders lopen. Hoeveel damage het scheelt is niet gemeten.</p></section>}

      <section><h2 className="h">Zet hem in je game</h2>
        <ol className="ab-set">
          <li><h3>{isAuto ? `Zet Revolution op ${Math.max(1, bar.full.length)} slots` : `Zet Revolution op ${Math.max(1, bar.build.length)} slots`}</h3><p>Sleep de abilities in deze volgorde op je bar. Het aantal slots staat in Combat Settings.</p><div className="ab-row">{(isAuto ? bar.full : bar.build).map((x) => <Icon key={x} n={x} own={own} title={shown(x, own)} />)}{!isAuto && <><u />{bar.keys.map((k) => <Icon key={k.name} n={k.name} own={own} title={shown(k.name, own)} />)}</>}</div></li>
          <li><h3>Koppel de bar aan je wapen</h3><p>Dat doe je in de Action Bar Settings. Pak je een ander wapen, dan wisselt je bar vanzelf mee.</p><p>Zet daarna het gouden slotje erop, dan sleep je er niets meer af.</p></li>
          {n > 0 && <li><h3>Hou je spiekbriefje open</h3><p>Een klein venster boven je game. Het leest je scherm niet mee.</p><div><button type="button" className="btn primary" onClick={() => openMini(`bars:${style}`)}>Open het spiekbriefje</button></div></li>}
        </ol>
      </section>
      <p className="muted">Volgorde, levels, kosten en opnames: RuneScape Wiki. De verdeling tussen Revolution en jouw toetsen is van tick.</p>
    </div>
  );
}
