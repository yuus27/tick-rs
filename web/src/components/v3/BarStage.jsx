// Het gevecht bovenaan Action bars: kijk hoe de bar loopt, of druk zelf. Rekent met kosten, stacks en cooldowns; de effecten zijn eigen tekenwerk.
import { useEffect, useReducer, useRef, useState } from 'react';
import { ABILITIES, GCD, LOOK, byRevolution, byYou, canCast, cast, costOf, figureOf, goodNow, iconFile, fightOf, shown, SPEC } from '../../../../server/shared/actionbars.js';
import { wikiFile } from '../../lib/theme.js';
import { reducedMotion } from '../../lib/motion.js';

export const Icon = ({ n, own, ...p }) => <img src={wikiFile('rs3', iconFile(own ? shown(n, own) : n))} alt="" referrerPolicy="no-referrer" {...p} />;
const hide = (e) => { e.currentTarget.style.visibility = 'hidden'; };
const TINT = { Necromancy: '#9a3cff', Melee: '#ff8a3c', Ranged: '#7be05a', Magic: '#4f9dff' };
const LIVING = 'Living_Death_(NPC).png';

function useFx(cv, me, boss) {
  const st = useRef({ ps: [], raf: 0 });
  useEffect(() => () => cancelAnimationFrame(st.current.raf), []);
  return useRef((e, style) => {
    const c = cv.current, S = st.current;
    if (!c || !me.current || !boss.current || reducedMotion()) return;
    const box = c.getBoundingClientRect(), k = Math.min(window.devicePixelRatio || 1, 1.5), cx = c.getContext('2d'), col = TINT[style];
    if (c.width !== Math.round(box.width * k)) { c.width = Math.round(box.width * k); c.height = Math.round(box.height * k); }
    const at = (el, fy) => { const r = el.getBoundingClientRect(); return [r.left - box.left + r.width / 2, r.top - box.top + r.height * fy]; };
    const orb = (x, y, r, color) => { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(0.25, color); g.addColorStop(1, 'transparent'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); };
    const draw = (now) => { cx.setTransform(k, 0, 0, k, 0, 0); cx.clearRect(0, 0, box.width, box.height); cx.globalCompositeOperation = 'lighter'; S.ps = S.ps.filter((p) => now < p.t0 + p.d); for (const p of S.ps) { const u = (now - p.t0) / p.d; if (u >= 0) p.f(u); } S.raf = S.ps.length ? requestAnimationFrame(draw) : 0; };
    const add = (d, f, wait = 0) => { S.ps.push({ t0: performance.now() + wait, d, f }); if (!S.raf) S.raf = requestAnimationFrame(draw); };
    const hit = (wait) => setTimeout(() => boss.current?.animate([{}, { translate: '14px 0', filter: 'brightness(2)' }, {}], { duration: 300 }), wait);
    const fly = (a, b, color, r, d, wait, arc = 0) => { add(d, (u) => { for (let i = 0; i < 9; i++) { const v = u - i * 0.028; if (v < 0) break; orb(a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v - Math.sin(v * Math.PI) * arc, r * (1 - i * 0.09), color); } }, wait); add(260, (u) => orb(b[0], b[1], r * (1.2 + u * 3) * (1 - u * 0.4), color), wait + d); };
    const m = at(me.current, 0.4), b = at(boss.current, 0.4), a = ABILITIES[e.n], strike = (wide, d) => { const z = Array.from({ length: 9 }, (_, i) => (i % 8 ? (Math.random() - 0.5) * 64 : 0)); add(d, (u) => { cx.strokeStyle = col; cx.shadowColor = col; cx.shadowBlur = 26; cx.lineWidth = wide * (1 - u); cx.beginPath(); z.forEach((o, i) => cx.lineTo(m[0] + (b[0] - m[0]) * i / 8, m[1] + (b[1] - m[1]) * i / 8 + o)); cx.stroke(); cx.shadowBlur = 0; orb(b[0], b[1], 60 + 110 * u, col); }, 60); hit(90); };
    const slash = (r, n) => { for (let j = 0; j < n; j++) add(320, (u) => { cx.strokeStyle = col; cx.shadowColor = col; cx.shadowBlur = 22; cx.lineCap = 'round'; cx.lineWidth = 14 * (1 - u); cx.beginPath(); cx.arc(b[0], b[1], r, -2.4 + j * 2 + u, -1.2 + j * 2 + u * 2.4); cx.stroke(); cx.shadowBlur = 0; }, 40 + j * 150); hit(120); };
    me.current.animate([{}, { translate: '10px -4px', filter: 'brightness(1.4)' }, {}], { duration: 340 });
    if (a.conj) return;
    if (e.n === 'Soul Sap') { fly(b, m, '#39d9ff', 26, 480, 60, 70); hit(60); } else if (e.n === 'Volley of Souls') { for (let i = 0; i < e.s; i++) fly(m, [b[0] + (i - 1) * 30, b[1] + (i - 1) * 36], '#4fe9ff', 36, 430, 60 + i * 130, 60 + i * 50); hit(560); } else if (e.n === 'Death Skulls') { const g = at(me.current, 0.25); fly(m, b, '#b04dff', 44, 340, 0, 40); fly(b, g, '#b04dff', 38, 340, 360, 130); fly(g, b, '#b04dff', 44, 340, 720, 70); hit(350); hit(1070); } else if (a.k === 'u' && a.a === -100) add(1100, (u) => { for (let i = 0; i < 9; i++) orb(m[0] + Math.sin(i * 2.4 + u * 6) * 80, m[1] + 160 - ((i * 44 + u * 220) % 420), 60 * (1 - u), col); }); else if (style === 'Melee') slash(a.k === 'u' ? 130 : 80, a.k === 'b' ? 1 : a.k === 'u' ? 3 : 2); else if (a.k === 'u' || e.n === 'Finger of Death') strike(a.k === 'u' ? 16 : 11, 420); else if (a.k === 'e') { for (let i = 0; i < 3; i++) fly(m, b, col, 24, 340, 40 + i * 110, 20 + i * 25); hit(400); } else { fly(m, b, style === 'Necromancy' ? '#39d9ff' : col, 18, 330, 60, 20); hit(390); }
  }).current;
}
const Pips = ({ n, of, file, label }) => <div className="ab-pips" role="img" aria-label={label}>{Array.from({ length: of }, (_, i) => <img key={i} className={i < n ? 'y' : ''} src={wikiFile('rs3', file)} alt="" referrerPolicy="no-referrer" />)}</div>;

export default function BarStage({ bar, style, level, mode, keys, own, lantern, controls, children }) {
  const S = useRef(fightOf(bar)), want = useRef(null), score = useRef(null), [, paint] = useReducer((x) => x + 1, 0);
  const [play, setPlay] = useState(false), [still, setStill] = useState(reducedMotion), [seen, setSeen] = useState(true), [say, setSay] = useState(['', '']), [flash, setFlash] = useState(null);
  const root = useRef(null), cv = useRef(null), me = useRef(null), boss = useRef(null), fx = useFx(cv, me, boss);
  const sig = `${style}|${level}|${mode}|${lantern}|${bar.group}|${bar.full}|${bar.build}|${bar.keys.map((k) => k.name)}`, has = Object.fromEntries(bar.keys.map((k) => [k.role, k.name])), name = (n) => (n === SPEC ? bar.spec?.n || n : shown(n, own));
  useEffect(() => { S.current = fightOf(bar); want.current = null; setPlay(false); setSay(['', '']); paint(); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const o = new IntersectionObserver((e) => setSeen(e[0].isIntersecting), { threshold: 0.12 }); o.observe(root.current); return () => o.disconnect(); }, []);
  const press = (role) => {
    const s = S.current, n = has[role];
    if (goodNow(s, role, bar)) { want.current = role; paint(); return; }
    score.current.early++;
    const c = costOf(s, n), wait = !canCast(s, n) && (s.cd[n] || 0) > s.t;
    setSay([wait ? 'Deze staat nog op cooldown.' : n === 'Bloat' && s.left.Bloat > s.t ? 'Bloat tikt nog. Wacht tot hij is uitgewerkt.' : role === 's' && s.ad >= c && bar.spec?.nec ? `Nog even. Je hebt ${s.n} Necrosis, wacht op 4.` : n === 'Finger of Death' ? `Nog even. Je hebt ${s.n} van de 6 Necrosis.` : role === 'e' ? `Nog even. Je hebt ${s.s} van de ${s.cap} souls.` : s.ad < c ? `Nog even. Je zit op ${Math.round(s.ad)}% van de ${c}%.` : `Spaar nog even door voor ${name(has.u100 && role !== 'u100' ? has.u100 : has.u60 || n)}.`, 'x']);
  };
  const beat = useRef(null);
  beat.current = () => {
    if (document.hidden) return;
    const s = S.current, go = (n) => { const e = cast(s, n); setFlash(n); setTimeout(() => setFlash((f) => (f === n ? null : f)), 320); fx(e, style); paint(); return e; };
    if (!play) {
      const e = go(mode === 'auto' ? byRevolution(s, bar.full, bar) : byYou(s, bar)), role = bar.keys.find((k) => k.name === e.n)?.role, good = mode !== 'auto';
      if (role) setSay(e.n === 'Finger of Death' ? [!e.c ? 'Zes Necrosis: Finger of Death is gratis' : good ? 'Adrenaline vol: Finger of Death mag ook' : `Finger of Death kost ${e.c}% adrenaline`, !e.c || good ? 'g' : 'x'] : role === 'e' ? [e.s < s.cap ? `Volley met maar ${e.s} souls` : 'Souls vol: Volley of Souls', e.s < s.cap ? 'x' : 'g'] : [role === 'q' && !good ? `${name(e.n)} kost ${e.c}% adrenaline` : e.c ? `${e.c}% adrenaline: ${name(e.n)}` : name(e.n), role === 'q' && !good ? 'x' : 'g']);
      if (s.t > 150) S.current = fightOf(bar);
      return;
    }
    const w = want.current, c = score.current; want.current = null;
    if (w && goodNow(s, w, bar)) { c.ok++; go(has[w]); setSay([['Precies goed', 'Mooi op tijd', 'Lekker'][c.ok % 3], 'g']); } else go(byRevolution(s, bar.build, bar));
    for (const k of bar.keys) { if (!goodNow(s, k.role, bar)) c.lit[k.role] = 0; else { c.lit[k.role] = (c.lit[k.role] || 0) + 1; if (c.lit[k.role] === 3) { c.late++; setSay([`Druk ${keys[k.role]} voor ${name(k.name)}`, '']); } } }
    if (s.t >= 60) { setPlay(false); setStill(true); S.current = fightOf(bar); setSay(!c.ok ? ['Nog niets gedrukt. Druk zodra een ability oplicht.', ''] : [`${c.ok} keer goed, ${c.early} keer te vroeg, ${c.late} keer laat. ${c.early + c.late < 4 ? 'Zo doe je het ook in de game.' : 'Nog een rondje?'}`, c.early + c.late < 4 ? 'g' : '']); }
  };
  const on = seen && (play || !still) && (bar.keys.length > 0 || bar.full.length > 0);
  useEffect(() => { if (!on) return undefined; const i = setInterval(() => beat.current(), play ? GCD * 1000 : 1150); return () => clearInterval(i); }, [on, play]);
  const start = () => { S.current = fightOf(bar); want.current = null; score.current = { ok: 0, early: 0, late: 0, lit: {} }; setPlay(true); setSay(['Wacht tot een ability oplicht', '']); root.current?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }); };
  const pressRef = useRef(null); pressRef.current = press;
  useEffect(() => {
    if (!play) return undefined;
    const f = (e) => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return; const c = e.key.toUpperCase(), k = bar.keys.find((x) => keys[x.role] === c); if (k) { e.preventDefault(); pressRef.current(k.role); } };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, [play, bar, keys]);

  const s = S.current, living = s.ld > s.t, slot = (n, role) => {
    const cd = (s.cd[n] || 0) - s.t, a = ABILITIES[n], lit = role && goodNow(s, role, bar), cls = `ab-slot${lit ? ' on' : ''}${flash === n ? ' f' : ''}${role && want.current === role ? ' q' : ''}`;
    const inner = <><Icon n={n} own={own} />{cd > 0 && a.cd > 0 && <i style={{ '--p': `${Math.min(100, cd / a.cd * 100)}%` }} />}{role && <kbd>{keys[role]}</kbd>}</>;
    return <li key={n}>{role ? <button type="button" className={cls} aria-label={`${name(n)}, toets ${keys[role]}`} title={name(n)} onPointerDown={() => play && press(role)}>{inner}</button> : <span className={cls} title={name(n)}>{inner}</span>}</li>;
  };
  const nec = style === 'Necromancy';
  return (
    <section className={`ab-stage${play ? ' play' : ''}`} ref={root}>
      <header className="ab-head">{children}{controls}</header>
      <div className="ab-field" aria-hidden="true">
        {nec && bar.build.some((n) => /Ghost|Army/.test(n)) && <img className="ab-gh" src={wikiFile('rs3', 'Vengeful Ghost.png')} alt="" referrerPolicy="no-referrer" onError={hide} />}
        <img className="ab-me" ref={me} key={living ? 'ld' : figureOf(style, level)} src={wikiFile('rs3', living ? LIVING : figureOf(style, level))} alt="" referrerPolicy="no-referrer" onError={hide} />
        {nec && bar.build.some((n) => /Skeleton|Army/.test(n)) && <img className="ab-sk" src={wikiFile('rs3', 'Skeleton Warrior.png')} alt="" referrerPolicy="no-referrer" onError={hide} />}
        <img className="ab-bo" ref={boss} key={LOOK[style].boss} src={`/api/art/rs3-boss-${LOOK[style].boss}?w=960`} alt="" onError={hide} />
      </div>
      <canvas ref={cv} aria-hidden="true" />
      <div className="ab-hud">
        <p className={`ab-say ${say[1]}`} aria-live={play ? 'polite' : 'off'}>{say[0]}</p>
        <div className={`ab-meters${nec ? '' : ' solo'}`}>
          {nec && <Pips n={s.n} of={12} file="Necrosis.png" label={`${s.n} Necrosis`} />}
          <div className="ab-ad"><i style={{ width: `${s.ad}%` }} /><span>{Math.round(s.ad)}% adrenaline</span>{has.u60 && <><u /><Icon n={has.u60} own={own} style={{ left: '60%' }} /></>}{has.u100 && <Icon n={has.u100} own={own} style={{ left: '98.5%' }} />}</div>
          {nec && has.e && <Pips n={s.s} of={s.cap} file="Residual Soul.png" label={`${s.s} souls`} />}
        </div>
        <div className="ab-bar">
          {mode === 'auto' ? <div className="re all"><h2>Revolution doet alles</h2><ul>{bar.full.map((n) => slot(n))}</ul></div> : <>
            {bar.build.length > 0 && <div className="re"><h2>Revolution doet dit</h2><ul>{bar.build.map((n) => slot(n))}</ul></div>}
            {bar.keys.length > 0 && <div className="yo"><h2>Dit druk jij</h2><ul>{bar.keys.map((k) => slot(k.name, k.role))}</ul></div>}</>}
        </div>
        <div className="ab-go">{mode !== 'auto' && bar.keys.length > 0 && <button type="button" className="btn primary" onClick={() => (play ? (setPlay(false), setSay(['', ''])) : start())}>{play ? 'Stop' : 'Speel zelf'}</button>}{!play && <button type="button" className="btn" onClick={() => setStill(!still)}>{still ? 'Speel af' : 'Pauze'}</button>}</div>
      </div>
    </section>
  );
}
