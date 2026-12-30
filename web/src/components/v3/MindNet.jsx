// Het netwerk achter het brein: elke skill, quest en boss is een punt. Terwijl tick. nadenkt zie je de volgordes die hij probeert, daarna licht het antwoord op.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { useApp } from '../../lib/store.jsx';
import { plain } from '../../lib/mind/know.js';
import { reducedMotion } from '../../lib/motion.js';
import POS from '../../lib/mind/net.json';

const loaded = new Map();
const image = (src, done) => { if (!loaded.has(src)) { const i = new Image(); i.referrerPolicy = 'no-referrer'; const o = { i, ok: false, cb: new Set() }; i.onload = () => { o.ok = true; o.cb.forEach((f) => f()); o.cb.clear(); }; i.src = src; loaded.set(src, o); } const o = loaded.get(src); if (!o.ok) o.cb.add(done); return o; };
// Vaste plekken voor wat tick. kent; een nieuwe quest komt naast wat hij vraagt te staan
function build(K) {
  const N = [], idx = new Map(), add = (k, t, n, near) => { const s = [...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), p = POS[k] || (near && POS[near] ? [POS[near][0] + (s % 60 - 30) / 1000, POS[near][1] + (s % 80 - 40) / 1000] : [(s % 900) / 1000 + .05, (s % 830) / 900 + .04]); idx.set(k, N.length); N.push({ k, t, n, x: p[0], y: p[1] }); };
  for (const s of Object.keys(K.me.lv)) add(`s:${s}`, 's', s);
  for (const q of K.Q.values()) add(`q:${q.n}`, 'q', plain(q.n), q.q[0] ? `q:${q.q[0].n}` : `s:${Object.keys(q.lv)[0]}`);
  for (const b of K.bosses.values()) add(`b:${b.key}`, 'b', b.n, `s:${b.style || 'Slayer'}`);
  const E = [], e = (a, b) => { if (idx.has(a) && idx.has(b)) E.push([idx.get(a), idx.get(b)]); };
  for (const q of K.Q.values()) { q.q.forEach((r) => e(`q:${r.n}`, `q:${q.n}`)); Object.entries(q.lv).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([s]) => e(`s:${s}`, `q:${q.n}`)); }
  for (const b of K.bosses.values()) { b.quests.forEach((q) => e(`q:${q}`, `b:${b.key}`)); (b.skills.length ? b.skills.slice(0, 2).map((s) => s.skill) : [b.style === 'Melee' ? 'Attack' : b.style || 'Slayer']).forEach((s) => e(`s:${s}`, `b:${b.key}`)); }
  return { N, E, idx };
}
export default forwardRef(function MindNet({ mind, onPick }, ref) {
  const cv = useRef(null), S = useRef({ lit: [], fan: [], ghost: [], t0: 0, hover: -1, P: [] }), api = useRef({}), { cfg } = useApp(), pick = useRef(onPick); pick.current = onPick;
  useImperativeHandle(ref, () => ({ show: (r) => api.current.show?.(r), think: (k) => api.current.think?.(k) }), []);
  useEffect(() => {
    if (!mind) return undefined;
    const el = cv.current, c = el.getContext('2d'), K = mind.K, { N, E, idx } = build(K), s = S.current, calm = reducedMotion(); let W = 0, H = 0, raf = 0, dead = false;
    const css = getComputedStyle(el), acc = css.getPropertyValue('--acc').trim() || '#7ef0d2', bg = css.getPropertyValue('--bg').trim() || '#120b1c', gold = '#ffc861', dim0 = '#8f7fb5';
    const done = N.map((n) => (n.t === 'q' ? K.me.done.has(n.k.slice(2)) : n.t === 'b' && K.bosses.get(n.k.slice(2)).group === 'done')), ready = N.map((n) => n.t === 'q' && !K.me.done.has(n.k.slice(2)) && K.can(K.Q.get(n.k.slice(2))));
    const src = N.map((n, i) => (n.t === 's' ? cfg.skillIcon(n.n) : n.t === 'b' && (done[i] || n.k === `b:${K.next}`) ? `/api/art/rs3-boss-${n.k.slice(2)}` : null)), later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => !dead && draw()); };
    const pic = (i, force) => { const u = src[i] || (force && N[i].t === 'b' ? `/api/art/rs3-boss-${N[i].k.slice(2)}` : null); if (!u) return null; const o = image(u, later); return o.ok ? o.i : null; };
    const line = (a, b, col, w, k = 1) => { const [x, y] = s.P[a], [u, v] = s.P[b], bx = (x + u) / 2 + (v - y) * .12, by = (y + v) / 2 - (u - x) * .12; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); if (k >= 1) c.quadraticCurveTo(bx, by, u, v); else for (let i = 1; i <= 16; i++) { const t = k * i / 16; c.lineTo((1 - t) ** 2 * x + 2 * t * (1 - t) * bx + t * t * u, (1 - t) ** 2 * y + 2 * t * (1 - t) * by + t * t * v); } c.stroke(); };
    function draw(now = performance.now()) {
      if (!s.P.length) return; c.clearRect(0, 0, W, H); const on = new Set([...s.lit, ...s.fan]), dim = on.size || s.ghost.length, small = W < 700, k = calm ? 99 : (now - s.t0) / 150;
      c.globalAlpha = dim ? .18 : .32; for (const [a, b] of E) line(a, b, done[a] && done[b] ? gold : dim0, .8); c.globalAlpha = .75; for (let i = 1; i < s.ghost.length; i++) line(s.ghost[i - 1], s.ghost[i], acc, 1.6);
      c.globalAlpha = .55; if (s.lit.length) for (const f of s.fan) line(s.lit.at(-1), f, acc, 1.3, Math.min(1, k / 4)); c.globalAlpha = 1; for (let i = 1; i < s.lit.length; i++) if (k > i - 1) line(s.lit[i - 1], s.lit[i], acc, small ? 2 : 3, Math.min(1, k - i + 1));
      N.forEach((n, i) => {
        const [x, y] = s.P[i], hot = on.has(i) || i === s.hover, p = pic(i, hot); c.globalAlpha = dim && !hot ? .45 : 1;
        if (n.t === 's') { const z = (small ? 15 : 27) * (hot ? 1.45 : 1); if (hot) { c.fillStyle = bg; c.beginPath(); c.arc(x, y, z * .85, 0, 7); c.fill(); } if (p) c.drawImage(p, x - z / 2, y - z / 2 * p.height / p.width, z, z * p.height / p.width); return; }
        if (p && (!small || hot)) { const h = (small ? 40 : 56) * (hot ? 1.7 : 1), w = Math.min(h * 1.5, h * p.width / p.height), g = w * p.height / p.width; c.drawImage(p, x - w / 2, y - g / 2, w, g); return; }
        const r = (n.t === 'b' ? 5 : 3.6) * (hot ? 1.7 : 1) * (small ? .7 : 1); c.fillStyle = done[i] ? gold : n.t === 'b' ? '#ff7f6e' : ready[i] ? '#fff' : dim0; c.beginPath(); if (n.t === 'b') { c.moveTo(x, y - r * 1.3); c.lineTo(x + r * 1.3, y); c.lineTo(x, y + r * 1.3); c.lineTo(x - r * 1.3, y); } else c.arc(x, y, r, 0, 7); c.fill();
      });
      c.globalAlpha = 1; const used = [], label = (i, big) => { const t = N[i].n, [x, y] = s.P[i]; c.font = `700 ${small ? 14 : big ? 20 : 17}px Grenze, serif`; const w = c.measureText(t).width, h = small ? 17 : 23, off = N[i].t === 's' ? 20 : N[i].t === 'b' && pic(i, true) ? (small ? 34 : 50) : 12;
        for (const [dx, dy] of [[-w / 2, off], [-w / 2, -off - h], [off, -h / 2], [-off - w, -h / 2], [-w / 2, off + h], [-w / 2, -off - h * 2]]) { const a = Math.max(4, Math.min(W - w - 4, x + dx)), b = Math.max(2, Math.min(H - h - 2, y + dy)); if (used.some((u) => a < u[0] + u[2] + 6 && a + w + 6 > u[0] && b < u[1] + h && b + h > u[1])) continue; used.push([a, b, w]); c.lineWidth = 5; c.strokeStyle = bg; c.lineJoin = 'round'; c.strokeText(t, a, b + h * .75); c.fillStyle = '#fff'; c.fillText(t, a, b + h * .75); return; } };
      if (s.hover >= 0) label(s.hover, 1); s.lit.slice(0, small ? 4 : 14).forEach((i, j) => k > j && i !== s.hover && label(i, 1)); if (k > 4) s.fan.slice(0, small ? 3 : 9).forEach((i) => i !== s.hover && label(i));
      if (!calm && s.lit.length + s.fan.length && k < s.lit.length + 6) later();
    }
    const size = () => { const r = window.devicePixelRatio || 1; W = el.clientWidth; H = el.clientHeight; if (!W || !H) return; el.width = W * r; el.height = H * r; c.setTransform(r, 0, 0, r, 0, 0); const mx = W < 700 ? 18 : 56, my = W < 700 ? 20 : 44; s.P = N.map((n) => [mx + n.x * (W - 2 * mx), my + n.y * (H - 2 * my)]); draw(); };
    const ids = (l) => [...new Set((l || []).map((k) => idx.get(k)).filter((i) => i != null))];
    api.current = { show: (r) => { s.ghost = []; s.lit = ids(r?.net); s.fan = ids(r?.fan).filter((i) => !s.lit.includes(i)); s.t0 = performance.now(); draw(); }, think: (l) => { s.lit = []; s.fan = []; s.ghost = ids(l); draw(); } };
    const near = (e) => { const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let f = -1, d = 20; s.P.forEach(([u, v], i) => { const q = Math.hypot(u - x, v - y); if (q < d) { d = q; f = i; } }); return f; };
    const move = (e) => { const h = near(e); if (h === s.hover) return; s.hover = h; el.style.cursor = h < 0 ? '' : 'pointer'; draw(); }, out = () => { s.hover = -1; draw(); }, click = (e) => { const i = near(e); if (i >= 0) pick.current?.(N[i]); };
    el.addEventListener('mousemove', move); el.addEventListener('mouseleave', out); el.addEventListener('click', click); const ro = new ResizeObserver(size); ro.observe(el); document.fonts?.ready.then(() => !dead && draw());
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); el.removeEventListener('mousemove', move); el.removeEventListener('mouseleave', out); el.removeEventListener('click', click); };
  }, [mind, cfg]);
  return <canvas ref={cv} role="img" aria-label="Netwerk van alle skills, quests en bosses. Het antwoord licht op." />;
});
