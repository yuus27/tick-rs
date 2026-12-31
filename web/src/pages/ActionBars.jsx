// Action bars (RS3): je bar op je eigen level, wat Revolution doet en wat je zelf drukt. Met een gevecht om te oefenen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useBars } from '../lib/useBars.js';
import { useScene } from '../lib/scene.js';
import { skillScene } from '../lib/world.js';
import { openMini } from '../lib/questmini.js';
import { href } from '../lib/router.js';
import { wikiFile } from '../lib/theme.js';
import { moment, NOTE, WHEN, whenShort } from '../lib/barwords.js';
import { ABILITIES, bestKeys, CAMERA, reachOf, STYLES, setKey, shown, simulate, styleSkill } from '../../../server/shared/actionbars.js';
import { useBack } from '../lib/scroll.js';
import PageTabs from '../components/v3/PageTabs.jsx';
import BarStage, { Icon } from '../components/v3/BarStage.jsx';
import BarWall, { TwoBars, Tune } from '../components/v3/BarWall.jsx';
import { Empty, PageHead, Skel } from '../components/ui.jsx';

const HEAD = ['', 'Eén toets, de rest gaat vanzelf', 'Twee toetsen, de rest gaat vanzelf', 'Drie toetsen, de rest gaat vanzelf', 'Vier toetsen, de rest gaat vanzelf', 'Vijf toetsen, de rest gaat vanzelf', 'Zes toetsen, de rest gaat vanzelf', 'Zeven toetsen, de rest gaat vanzelf'];

// Volgorde waarin je drukt als er meer dan één klaarstaat
const order = (bar) => ['u100', 'x', 'b', 's', 'u60', 'q', 'e'].map((r) => bar.keys.find((k) => k.role === r)).filter(Boolean);
// Twee minuten vechten: hier druk je, de rest gaat vanzelf
function Minute({ sim, bar, own, keys }) {
  const list = sim.log.filter((e) => bar.keys.some((k) => k.name === e.n));
  return <figure className="ab-min"><figcaption><b>Zo ziet twee minuten eruit</b>{`Je drukt ongeveer ${list.length} keer. De rest doet Revolution.`}</figcaption><div aria-hidden="true">{[0, 30, 60, 90, 120].map((t) => <i key={t} style={{ left: `${t / 1.2}%` }}>{t ? `${t}s` : 'start'}</i>)}{list.map((e) => { const k = bar.keys.find((x) => x.name === e.n); return <span key={e.t} style={{ left: `${Math.min(97.5, Math.max(1.5, e.t / 1.2))}%`, top: `${order(bar).indexOf(k) * 58}px` }}><Icon n={e.n} own={own} /><kbd>{keys[k.role]}</kbd></span>; })}<u style={{ height: order(bar).length * 58 }} /></div></figure>;
}
export default function ActionBars({ query }) {
  const { game, rsn } = useApp(), [look, setLook] = useState(null), b = useBars(look), { style, level, mine, own, wasd, keys, bar, set, lantern } = b, [pick, setPick] = useState('q'), [peek, setPeek] = useState(false), [undo, setUndo] = useState(null), [want, setTab] = useBack('ActionBars.tab', 'when');
  // Voor het spiekbriefje: wat tick. zelf zag, want dat venster laadt je gear en quests niet
  const saw = JSON.stringify({ hands: b.hands, weapons: { ...(b.saw?.weapons || {}), ...(b.weapon ? { [style]: b.weapon.n } : {}) }, lack: Object.keys(b.me.quests).filter((q) => b.me.quests[q] === false) }), kept = b.saw;
  useEffect(() => { if (game === 'rs3' && mine != null && look == null && saw !== JSON.stringify(kept)) set({ saw: JSON.parse(saw) }); }, [saw, mine != null, look]); // eslint-disable-line react-hooks/exhaustive-deps
  // Kom je van Gear of een boss, dan staat die style meteen klaar
  useEffect(() => { if (STYLES.includes(query?.s)) { setLook(null); set({ style: query.s }); } }, [query?.s]); // eslint-disable-line react-hooks/exhaustive-deps
  useScene(game === 'rs3' ? skillScene(style === 'Melee' ? 'Attack' : style) : null);
  const self = useMemo(() => bar && simulate(bar, 'you', 120), [bar, lantern]);
  const n = bar?.keys.length || 0, isAuto = !n, bind = bar ? [...(isAuto ? [] : bar.keys), ...bar.safe] : [], sel = bind.some((k) => k.role === pick) ? pick : bind[0]?.role, board = useRef(null), seen = useRef(false), tab = (want === 'when' && isAuto) || (want === 'keys' && !bind.length) ? 'set' : want;
  // De handigste plek hangt af van wat jij drukt, bij een enkel doelwit en bij groepen samen
  const tip = useMemo(() => (bar && b.single && b.aoe && b.single.style === style && b.aoe.style === style ? bestKeys([b.single, b.aoe], keys, wasd) : null), [bar, b.single, b.aoe, style, keys, wasd]);
  const show = peek && tip ? tip.keys : keys, lay = (next) => { setUndo({ keys: b.savedKeys }); setPeek(false); set({ keys: next }); };
  const why = (k) => { if (k.role[0] === 'g') return k.role === 'g1' || k.role === 'g2' ? 'Moet je in nood blind kunnen vinden' : ''; const v = tip?.per[k.role] || 0, s = v >= 1.5 ? `${Math.round(v)} keer per minuut` : v >= 0.75 ? 'Ongeveer 1 keer per minuut' : v > 0 ? 'Minder dan 1 keer per minuut' : ''; return s; };
  const give = (role, c) => { if (wasd && CAMERA.includes(c)) return; setPeek(false); setUndo(null); set({ keys: setKey(keys, role, c, wasd) }); const i = bind.findIndex((k) => k.role === role); setPick(bind[(i + 1) % bind.length].role); };
  const giveRef = useRef(null); giveRef.current = (c) => sel && give(sel, c);
  // Op je eigen toetsenbord kiezen kan zolang het getekende in beeld is
  useEffect(() => {
    seen.current = false; if (!board.current) return undefined;
    const o = new IntersectionObserver((e) => { seen.current = e[0].isIntersecting; }, { threshold: 0.6 }); o.observe(board.current);
    const f = (e) => { if (!seen.current || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || document.querySelector('[role="dialog"], .ab-stage.play')) return; const c = e.key.toUpperCase(); if (/^[A-Z0-9-]$/.test(c)) giveRef.current(c); };
    window.addEventListener('keydown', f); return () => { o.disconnect(); window.removeEventListener('keydown', f); };
  }, [game, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  if (game !== 'rs3') return <div className="page"><PageHead title="Action bars" /><Empty icon="bolt" title="Alleen voor RS3">OSRS heeft geen action bars.</Empty></div>;
  if (!bar) return <div className="page ab"><Skel h={620} /></div>;
  const skill = styleSkill(style);
  const [head, sub] = isAuto ? ['Je hoeft niets te drukken', 'Zet deze bar in je game en Revolution doet alles.'] : [HEAD[n], 'Revolution bouwt op. Jij drukt als een ability oplicht.'];
  const controls = (
    <div className="ab-ctl">
      <div className="ab-seg" role="group" aria-label="Combat style">{STYLES.map((s) => <button key={s} type="button" className="btn" aria-pressed={s === style} onClick={() => { setLook(null); set({ style: s }); }}>{s}</button>)}</div>
      {style === 'Melee' && <div className="ab-seg" role="group" aria-label="Wapen">{[['2h', 'Two-handed'], ['dual', 'Dual wield']].map(([k, l]) => <button key={k} type="button" className="btn" aria-pressed={b.hands === k} onClick={() => set({ hands: k })}>{l}</button>)}</div>}
      <div className="ab-seg" role="group" aria-label="Tegen wie vecht je">{[[false, 'Single target'], [true, 'AoE']].map(([k, l]) => <button key={l} type="button" className="btn" aria-pressed={b.group === k} onClick={() => set({ group: k })}>{l}</button>)}</div>
      <label className="ab-lv"><span>{skill} <b>{level}</b></span><input type="range" min="1" max="99" value={Math.min(99, level)} aria-label={`${skill} level`} style={{ '--v': `${(Math.min(99, level) - 1) / 98 * 100}%` }} onChange={(e) => setLook(+e.target.value === mine ? null : +e.target.value)} /></label>
      {look != null && mine != null && <button type="button" className="btn" onClick={() => setLook(null)}>{`Terug naar jouw level ${mine}`}</button>}
    </div>);
  const gift = bar.next && `${skill} ${ABILITIES[bar.next].l}`;
  return (
    <div className="page ab">
      <BarStage bar={bar} style={style} level={level} mode={isAuto ? 'auto' : 'you'} keys={keys} own={own} lantern={lantern} controls={controls}>
        <div><h1>{head}</h1><p>{sub}</p>{mine == null && <p>{rsn ? 'Je levels zijn er nog niet, dus dit is een voorbeeld.' : 'Stel je RSN in, dan klopt de bar met jouw levels.'}</p>}</div>
      </BarStage>
      <TwoBars b={b} keys={keys} play={(g, stay) => { set({ group: g }); if (stay) return; window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }} />
      <PageTabs label="Meer over je bar" cur={tab} set={setTab} tabs={[!isAuto && ['when', 'Wanneer druk je', 'Het moment per toets'], ['set', 'In je game', 'Zo zet je hem klaar'], bind.length > 0 && ['keys', 'Toetsen', tip ? tip.good ? 'Liggen handig' : 'Kunnen handiger' : 'Jouw toetsenbord'], ['own', 'Aanpassen', 'Wat je hebt en zelf sleutelen']]} />
      {tab === 'when' && <section className="ab-when"><h2 className="h">Wanneer druk je?</h2><p>{n > 1 && !(bar.keys.some((k) => k.name === 'Threads of Fate') && bar.keys.some((k) => k.role === 's')) ? `Kan er meer dan één tegelijk? Druk dan eerst ${order(bar)[0].label}.` : n > 1 ? 'Deze horen bij elkaar: eerst sparen, dan achter elkaar drukken.' : 'De rest van de tijd laat je Revolution zijn werk doen.'}</p>
        <ol className={`n${n}`}>{order(bar).map((k) => { const m = moment(k, bar, lantern ? 5 : 3); return <li key={k.name}><div className="hd"><Icon n={k.name} own={own} /><kbd>{keys[k.role]}</kbd><h3>{k.label}</h3></div>
          {(m.pips || m.ad > 0) && <div className="cue">{m.pips && <span title={`${m.pips[1]}`}>{Array.from({ length: m.pips[1] }, (_, i) => <img key={i} src={wikiFile('rs3', m.pips[0])} alt="" referrerPolicy="no-referrer" />)}</span>}{(m.need || m.ad) > 0 && <span className="ad"><i style={{ width: `${m.need || m.ad}%` }} /><b>{`${m.need || m.ad}% adrenaline`}</b></span>}</div>}
          <p className="go"><b>Drukken</b>{m.see}</p><p className="no"><b>Wachten</b>{m.not}</p></li>; })}</ol>
        <Minute sim={self} bar={bar} own={own} keys={keys} /></section>}
      {tab === 'set' && <><section><h2 className="h">Zet hem in je game</h2>
        <ol className="ab-set">
          <li><h3>{(isAuto ? bar.full.length : bar.build.length) < 2 ? 'Zet Revolution op 1 slot' : `Zet Revolution op ${isAuto ? bar.full.length : bar.build.length} slots`}</h3><p>Sleep de abilities in deze volgorde op je bar. Het aantal slots staat in Combat Settings.</p><p>Zet daar ook aan dat Revolution enhanced en ultimate abilities mag gebruiken. Staat dat uit, dan slaat hij je sterkste klappen over.</p><div className="ab-row">{(isAuto ? bar.full : bar.build).map((x) => <Icon key={x} n={x} own={own} title={shown(x, own)} />)}{!isAuto && <><u />{bar.keys.map((k) => <Icon key={k.name} n={k.name} own={own} title={k.label} />)}</>}{bar.safe.length > 0 && <><u className="sf" />{bar.safe.map((k) => <Icon key={k.name} n={k.name} title={k.name} />)}</>}</div></li>
          <li><h3>Koppel de bar aan je wapen</h3><p>Dat doe je in de Action Bar Settings. Pak je een ander wapen, dan wisselt je bar vanzelf mee.</p><p>Zet daarna het gouden slotje erop, dan sleep je er niets meer af.</p></li>
          {bind.length > 0 && <li><h3>Hou je spiekbriefje open</h3><p>Een klein venster boven je game. Het leest je scherm niet mee.</p><div><button type="button" className="btn primary" onClick={() => openMini(`bars:${style}`)}>Open het spiekbriefje</button></div></li>}
        </ol>
      </section>
      {(bar.next || bar.quest.length > 0) && <ul className="ab-next">
        {bar.next && <li><Icon n={bar.next} own={own} /><span><b>{shown(bar.next, own)}</b> {`komt erbij op ${gift}.`}</span><a className="btn" href={href('skills', skill)}>Zo train je het</a></li>}
        {bar.quest.map((q) => <li key={q.name}><Icon n={q.name} own={own} /><span><b>{shown(q.name, own)}</b> {`krijg je van de quest ${q.quest}.`}</span><a className="btn" href={href('quests', q.quest)}>Bekijk de quest</a></li>)}</ul>}</>}


      {tab === 'keys' && <section className="ab-keys"><div><h2 className="h">{wasd ? 'Jouw toetsen, naast WASD' : 'Jouw toetsen'}</h2><p>Klik een ability aan en kies een toets, hier of op je eigen toetsenbord. Ze gelden voor al je styles.</p>
        {tip && <div className="ab-tip"><p aria-live="polite"><b>{tip.good ? 'Je toetsen liggen handig.' : peek ? 'Zo ligt alles het handigst.' : tip.far.length === 1 ? 'Eén ability kan handiger liggen.' : tip.far.length ? `${tip.far.length} abilities kunnen handiger liggen.` : 'Een paar abilities kunnen beter wisselen.'}</b> {tip.good ? 'Wat je vaak drukt, zit dichtbij.' : 'Wat je vaak drukt of in nood nodig hebt, komt dichtbij. Wat je na elkaar drukt, zit onder een andere vinger.'}</p>
          <div>{!tip.good && <button type="button" className="btn primary" onClick={() => lay(tip.keys)}>Leg ze handig neer</button>}{!tip.good && <button type="button" className="btn" aria-pressed={peek} onClick={() => setPeek(!peek)}>Bekijk eerst</button>}
            {undo && <button type="button" className="btn" onClick={() => { set({ keys: undo.keys || undefined }); setUndo(null); }}>Ongedaan maken</button>}<button type="button" className="btn" disabled={!b.savedKeys} onClick={() => lay(undefined)}>Reset toetsen</button></div></div>}
        <ul>{bind.map((k) => <li key={k.role}><button type="button" aria-pressed={sel === k.role} onClick={() => setPick(k.role)}><Icon n={k.name} own={own} /><span>{k.label || k.name.replace(' (ability)', '')}<small>{k.label ? whenShort(k, bar, lantern ? 5 : 3) : WHEN[k.name] || NOTE[k.name]}</small>{tip && why(k) && <small className="fq">{why(k)}</small>}</span><span className="ks"><kbd>{keys[k.role]}</kbd>{tip && !tip.good && tip.keys[k.role] !== keys[k.role] && (peek || tip.far.includes(k.role)) && <em>Handiger op <b>{tip.keys[k.role]}</b></em>}</span></button></li>)}</ul></div>
        <div><div className="ab-board" ref={board}>{['1234567890-', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r) => <div key={r}>{[...r].map((c) => { const k = bind.find((x) => show[x.role] === c), cam = wasd && CAMERA.includes(c), near = reachOf(c, wasd), aim = !peek && tip && !tip.good && sel && tip.keys[sel] === c && keys[sel] !== c; return <button key={c} type="button" className={`${cam ? 'cam' : k ? 'mi' : near <= 1.6 ? 'r1' : near <= 2.1 ? 'r2' : ''}${aim ? ' aim' : ''}${peek && k ? ' pk' : ''}`} aria-disabled={cam || undefined} aria-label={cam ? `${c}, camera` : k ? `${c}, ${k.label || k.name}` : c} onClick={() => sel && give(sel, c)}>{k && !cam && <Icon n={k.name} own={own} />}<span>{c}</span></button>; })}</div>)}</div>
          <p className="ab-leg"><span><i className="r1" />Dichtbij</span><span><i className="r2" />Even strekken</span><span><i />Ver weg</span>{sel && tip && !tip.good && !peek && tip.keys[sel] !== keys[sel] && <span><i className="aim" />Handigste plek</span>}</p>
          <label className="ab-check"><input type="checkbox" checked={wasd} onChange={(e) => set({ wasd: e.target.checked })} />Ik beweeg de camera met WASD</label></div>
      </section>}


      {tab === 'own' && <><section><h2 className="h">Alles wat je hebt aan- of uitzetten</h2><p>Klopt er iets niet, of heb je een codex vrijgespeeld?</p><BarWall b={b} auto={isAuto} /></section>
        <section><h2 className="h">Zelf sleutelen</h2><p>Voor als je meer wilt drukken. Hoeft niet.</p><Tune b={b} /></section></>}
      <p className="muted">Levels, damage, kosten en opnames: RuneScape Wiki. De volgorde rekent tick. zelf uit, met gemiddelde damage. Bij AoE gaat hij uit van vijf monsters.</p>
    </div>
  );
}
