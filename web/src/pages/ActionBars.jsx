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
import { NOTE, WHAT, WHEN, whenShort, CLIP_MS } from '../lib/barwords.js';
import { ABILITIES, bestKeys, CAMERA, reachOf, STYLES, clipSlug, setKey, shown, simulate, SPEC, styleSkill } from '../../../server/shared/actionbars.js';
import BarStage, { Icon } from '../components/v3/BarStage.jsx';
import BarWall, { TwoBars } from '../components/v3/BarWall.jsx';
import { Empty, PageHead, Skel } from '../components/ui.jsx';

const HEAD = ['', 'Eén toets, de rest gaat vanzelf', 'Twee toetsen, de rest gaat vanzelf', 'Drie toetsen, de rest gaat vanzelf', 'Vier toetsen, de rest gaat vanzelf', 'Vijf toetsen, de rest gaat vanzelf', 'Zes toetsen, de rest gaat vanzelf', 'Zeven toetsen, de rest gaat vanzelf'];
const SELF = ['', 'Eén toets zelf', 'Twee toetsen zelf', 'Drie toetsen zelf', 'Vier toetsen zelf', 'Vijf toetsen zelf', 'Zes toetsen zelf', 'Zeven toetsen zelf'], YOURS = ['', 'Jouw toets', 'Jouw twee toetsen', 'Jouw drie toetsen', 'Jouw vier toetsen', 'Jouw vijf toetsen', 'Jouw zes toetsen', 'Jouw zeven toetsen'];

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
  const { game, rsn } = useApp(), [look, setLook] = useState(null), b = useBars(look), { style, level, mine, own, wasd, keys, bar, set, lantern, mode, setMode } = b, [pick, setPick] = useState('q'), [peek, setPeek] = useState(false), [undo, setUndo] = useState(null);
  // Voor het spiekbriefje: wat tick. zelf zag, want dat venster laadt je gear en quests niet
  const saw = JSON.stringify({ hands: b.hands, weapons: { ...(b.saw?.weapons || {}), ...(b.weapon ? { [style]: b.weapon.n } : {}) }, lack: Object.keys(b.me.quests).filter((q) => b.me.quests[q] === false) }), kept = b.saw;
  useEffect(() => { if (game === 'rs3' && mine != null && look == null && saw !== JSON.stringify(kept)) set({ saw: JSON.parse(saw) }); }, [saw, mine != null, look]); // eslint-disable-line react-hooks/exhaustive-deps
  // Kom je van Gear of een boss, dan staat die style meteen klaar
  useEffect(() => { if (STYLES.includes(query?.s)) { setLook(null); set({ style: query.s }); } }, [query?.s]); // eslint-disable-line react-hooks/exhaustive-deps
  useScene(game === 'rs3' ? skillScene(style === 'Melee' ? 'Attack' : style) : null);
  const auto = useMemo(() => bar && simulate(bar, 'auto', 120), [bar, lantern]), self = useMemo(() => bar && simulate(bar, 'you', 120), [bar, lantern]);
  const n = bar?.keys.length || 0, bind = bar ? [...bar.keys, ...bar.safe] : [], sel = bind.some((k) => k.role === pick) ? pick : bind[0]?.role, board = useRef(null), seen = useRef(false);
  // De handigste plek hangt af van wat jij drukt, bij een enkel doelwit en bij groepen samen
  const tip = useMemo(() => (bar && b.single && b.aoe && b.single.style === style && b.aoe.style === style ? bestKeys([b.single, b.aoe], keys, wasd) : null), [bar, b.single, b.aoe, style, keys, wasd]);
  const show = peek && tip ? tip.keys : keys, lay = (next) => { setUndo({ keys: b.savedKeys }); setPeek(false); set({ keys: next }); };
  const why = (k) => { if (k.role[0] === 'g') return k.role === 'g1' || k.role === 'g2' ? 'Moet je in nood blind kunnen vinden' : ''; const v = tip?.per[k.role] || 0, s = v >= 1.5 ? `${Math.round(v)} keer per minuut` : v >= 0.75 ? 'Ongeveer 1 keer per minuut' : v > 0 ? 'Minder dan 1 keer per minuut' : ''; return s; };
  const give = (role, c) => { if (wasd && CAMERA.includes(c)) return; setPeek(false); setUndo(null); set({ keys: setKey(keys, role, c, wasd) }); const i = bind.findIndex((k) => k.role === role); setPick(bind[(i + 1) % bind.length].role); };
  const giveRef = useRef(null); giveRef.current = (c) => sel && give(sel, c);
  // Op je eigen toetsenbord kiezen kan zolang het getekende in beeld is
  useEffect(() => {
    if (!board.current) return undefined;
    const o = new IntersectionObserver((e) => { seen.current = e[0].isIntersecting; }, { threshold: 0.6 }); o.observe(board.current);
    const f = (e) => { if (!seen.current || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || document.querySelector('[role="dialog"], .ab-stage.play')) return; const c = e.key.toUpperCase(); if (/^[A-Z0-9-]$/.test(c)) giveRef.current(c); };
    window.addEventListener('keydown', f); return () => { o.disconnect(); window.removeEventListener('keydown', f); };
  }, [game, bind.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  if (game !== 'rs3') return <div className="page"><PageHead title="Action bars" /><Empty icon="bolt" title="Alleen voor RS3">OSRS heeft geen action bars.</Empty></div>;
  if (!bar) return <div className="page ab"><Skel h={620} /></div>;
  const never = auto.ults.length > 0 && auto.ults.every((k) => !k.n), skill = styleSkill(style), isAuto = mode === 'auto' || !n;
  const [head, sub] = !n ? ['Revolution doet alles', 'Met deze bar haal je er zelf niets extra uit. Zet je Revolution aan en kijk mee.'] : isAuto ? never ? ['Alles automatisch mist je beste klappen', `Prima voor zwakke monsters. ${shown(auto.ults[0].name, own)} komt er zo bijna nooit uit.`] : ['Alles gaat vanzelf', 'Prima voor zwakke monsters. Bij een boss haal je meer uit je bar als je meedrukt.'] : [HEAD[n], 'Revolution bouwt op. Jij drukt als een ability oplicht.'];
  const controls = (
    <div className="ab-ctl">
      <div className="ab-seg" role="group" aria-label="Combat style">{STYLES.map((s) => <button key={s} type="button" className="btn" aria-pressed={s === style} onClick={() => { setLook(null); set({ style: s }); }}>{s}</button>)}</div>
      {style === 'Melee' && <div className="ab-seg" role="group" aria-label="Wapen">{[['2h', 'Two-handed'], ['dual', 'Dual wield']].map(([k, l]) => <button key={k} type="button" className="btn" aria-pressed={b.hands === k} onClick={() => set({ hands: k })}>{l}</button>)}</div>}
      <div className="ab-seg" role="group" aria-label="Tegen wie vecht je">{[[false, 'Single target'], [true, 'AoE']].map(([k, l]) => <button key={l} type="button" className="btn" aria-pressed={b.group === k} onClick={() => set({ group: k })}>{l}</button>)}</div>
      <label className="ab-lv"><span>{skill} <b>{level}</b></span><input type="range" min="1" max="99" value={Math.min(99, level)} aria-label={`${skill} level`} style={{ '--v': `${(Math.min(99, level) - 1) / 98 * 100}%` }} onChange={(e) => setLook(+e.target.value === mine ? null : +e.target.value)} /></label>
      {look != null && mine != null && <button type="button" className="btn" onClick={() => setLook(null)}>{`Terug naar jouw level ${mine}`}</button>}
      {n > 0 && <div className="ab-seg" role="group" aria-label="Wie drukt er">{[['auto', 'Alles automatisch'], ['you', SELF[n]]].map(([k, l]) => <button key={k} type="button" className="btn" aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}</div>}
    </div>);
  const gift = bar.next && `${skill} ${ABILITIES[bar.next].l}`;
  return (
    <div className="page ab">
      <BarStage bar={bar} style={style} level={level} mode={isAuto ? 'auto' : 'you'} keys={keys} own={own} lantern={lantern} controls={controls}>
        <div><h1>{head}</h1><p>{sub}</p>{mine == null && <p>{rsn ? 'Je levels zijn er nog niet, dus dit is een voorbeeld.' : 'Stel je RSN in, dan klopt de bar met jouw levels.'}</p>}</div>
      </BarStage>
      <TwoBars b={b} auto={mode === 'auto'} keys={keys} play={(g) => { set({ group: g }); window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }} />
      <BarWall b={b} auto={mode === 'auto'} />
      {(bar.next || bar.quest.length > 0) && <ul className="ab-next">
        {bar.next && <li><Icon n={bar.next} own={own} /><span><b>{shown(bar.next, own)}</b> {`komt erbij op ${gift}.`}</span><a className="btn" href={href('skills', skill)}>Zo train je het</a></li>}
        {bar.quest.map((q) => <li key={q.name}><Icon n={q.name} own={own} /><span><b>{shown(q.name, own)}</b> {`krijg je van de quest ${q.quest}.`}</span><a className="btn" href={href('quests', q.quest)}>Bekijk de quest</a></li>)}</ul>}

      {n > 0 && <section><h2 className="h">{YOURS[n]}</h2>
        <ul className={`ab-cards n${n}`}>{bar.keys.map((k) => <li key={k.name}><Clip n={k.name === SPEC ? bar.spec.n : k.name} /><div><Icon n={k.name} own={own} /><h3>{k.label}</h3><p className="w"><kbd>{keys[k.role]}</kbd><When k={k} bar={bar} lantern={lantern} /></p><p>{k.name === SPEC ? `De special van je wapen: ${bar.spec.d}% damage voor ${bar.spec.a}% adrenaline.` : WHAT[k.name]}</p></div></li>)}</ul>
        {bar.build.length > 0 && <ul className="ab-small">{bar.build.map((x) => <li key={x}><Icon n={x} own={own} /><span><b>{shown(x, own)}</b>{WHAT[x] ? `${WHAT[x].replace(/\.$/, '')}. Gaat vanzelf.` : ABILITIES[x].a > 0 ? 'Bouwt adrenaline op, gaat vanzelf' : 'Gaat vanzelf'}</span></li>)}</ul>}
      </section>}

      {bind.length > 0 && <section className="ab-keys"><div><h2 className="h">{wasd ? 'Jouw toetsen, naast WASD' : 'Jouw toetsen'}</h2><p>Klik een ability aan en kies een toets, hier of op je eigen toetsenbord. Ze gelden voor al je styles.</p>
        {tip && <div className="ab-tip"><p aria-live="polite"><b>{tip.good ? 'Je toetsen liggen handig.' : peek ? 'Zo ligt alles het handigst.' : tip.far.length === 1 ? 'Eén ability kan handiger liggen.' : tip.far.length ? `${tip.far.length} abilities kunnen handiger liggen.` : 'Een paar abilities kunnen beter wisselen.'}</b> {tip.good ? 'Wat je vaak drukt, zit dichtbij.' : 'Wat je vaak drukt of in nood nodig hebt, komt dichtbij. Wat je na elkaar drukt, zit onder een andere vinger.'}</p>
          <div>{!tip.good && <button type="button" className="btn primary" onClick={() => lay(tip.keys)}>Leg ze handig neer</button>}{!tip.good && <button type="button" className="btn" aria-pressed={peek} onClick={() => setPeek(!peek)}>Bekijk eerst</button>}
            {undo && <button type="button" className="btn" onClick={() => { set({ keys: undo.keys || undefined }); setUndo(null); }}>Ongedaan maken</button>}<button type="button" className="btn" disabled={!b.savedKeys} onClick={() => lay(undefined)}>Reset toetsen</button></div></div>}
        <ul>{bind.map((k) => <li key={k.role}><button type="button" aria-pressed={sel === k.role} onClick={() => setPick(k.role)}><Icon n={k.name} own={own} /><span>{k.label || k.name.replace(' (ability)', '')}<small>{k.label ? whenShort(k, bar, lantern ? 5 : 3) : WHEN[k.name] || NOTE[k.name]}</small>{tip && why(k) && <small className="fq">{why(k)}</small>}</span><span className="ks"><kbd>{keys[k.role]}</kbd>{tip && !tip.good && tip.keys[k.role] !== keys[k.role] && (peek || tip.far.includes(k.role)) && <em>Handiger op <b>{tip.keys[k.role]}</b></em>}</span></button></li>)}</ul></div>
        <div><div className="ab-board" ref={board}>{['1234567890-', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r) => <div key={r}>{[...r].map((c) => { const k = bind.find((x) => show[x.role] === c), cam = wasd && CAMERA.includes(c), near = reachOf(c, wasd), aim = !peek && tip && !tip.good && sel && tip.keys[sel] === c && keys[sel] !== c; return <button key={c} type="button" className={`${cam ? 'cam' : k ? 'mi' : near <= 1.6 ? 'r1' : near <= 2.1 ? 'r2' : ''}${aim ? ' aim' : ''}${peek && k ? ' pk' : ''}`} aria-disabled={cam || undefined} aria-label={cam ? `${c}, camera` : k ? `${c}, ${k.label || k.name}` : c} onClick={() => sel && give(sel, c)}>{k && !cam && <Icon n={k.name} own={own} />}<span>{c}</span></button>; })}</div>)}</div>
          <p className="ab-leg"><span><i className="r1" />Dichtbij</span><span><i className="r2" />Even strekken</span><span><i />Ver weg</span>{sel && tip && !tip.good && !peek && tip.keys[sel] !== keys[sel] && <span><i className="aim" />Handigste plek</span>}</p>
          <label className="ab-check"><input type="checkbox" checked={wasd} onChange={(e) => set({ wasd: e.target.checked })} />Ik beweeg de camera met WASD</label></div>
      </section>}

      {n > 0 && bar.gain >= 0.02 && auto.ults.length > 0 && <section><h2 className="h">Waarom zelf drukken helpt</h2><p>Revolution schiet een ability af zodra het kan, niet zodra het slim is. Jij kunt sparen voor je sterkste klappen.</p>
        <Graph auto sim={auto} bar={bar} own={own} title="Alles automatisch" sub={times(auto, own)} /><Graph sim={self} bar={bar} own={own} title={SELF[n]} sub={times(self, own)} />
        <p className="muted">Twee minuten vechten, nagerekend met de damage, kosten en cooldowns van de wiki. Je gear, perks en prayers tellen niet mee, dus in de game kan het iets anders lopen.</p></section>}

      <section><h2 className="h">Zet hem in je game</h2>
        <ol className="ab-set">
          <li><h3>{isAuto ? `Zet Revolution op ${Math.max(1, bar.full.length)} slots` : `Zet Revolution op ${Math.max(1, bar.build.length)} slots`}</h3><p>Sleep de abilities in deze volgorde op je bar. Het aantal slots staat in Combat Settings.</p><p>Zet daar ook aan dat Revolution enhanced en ultimate abilities mag gebruiken. Staat dat uit, dan slaat hij je sterkste klappen over.</p><div className="ab-row">{(isAuto ? bar.full : bar.build).map((x) => <Icon key={x} n={x} own={own} title={shown(x, own)} />)}{!isAuto && <><u />{bar.keys.map((k) => <Icon key={k.name} n={k.name} own={own} title={k.label} />)}</>}{bar.safe.length > 0 && <><u className="sf" />{bar.safe.map((k) => <Icon key={k.name} n={k.name} title={k.name} />)}</>}</div></li>
          <li><h3>Koppel de bar aan je wapen</h3><p>Dat doe je in de Action Bar Settings. Pak je een ander wapen, dan wisselt je bar vanzelf mee.</p><p>Zet daarna het gouden slotje erop, dan sleep je er niets meer af.</p></li>
          {n > 0 && <li><h3>Hou je spiekbriefje open</h3><p>Een klein venster boven je game. Het leest je scherm niet mee.</p><div><button type="button" className="btn primary" onClick={() => openMini(`bars:${style}`)}>Open het spiekbriefje</button></div></li>}
        </ol>
      </section>
      <p className="muted">Levels, damage, kosten en opnames: RuneScape Wiki. De volgorde rekent tick. zelf uit, met gemiddelde damage. Bij AoE gaat hij uit van vijf monsters.</p>
    </div>
  );
}
