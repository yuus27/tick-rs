// Deeltjes op één canvas: mist, vonken, bladeren, sneeuw, bloesem, vuurvliegjes, vuurwerk en kerstlampjes.
// Zuinig: hooguit 30 beelden per seconde, en stil zodra je tick. niet voor je hebt (RuneScape krijgt dan alles).
const R = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[(Math.random() * l.length) | 0];
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, a).toFixed(3)})`; };
const LEAVES = ['#d98a34', '#b9c24a', '#c85a2b', '#8fae3c'], PETALS = ['#ffd3e4', '#ffb4d2', '#fff0f6'], ROCKETS = ['#ffd76a', '#ff8f8f', '#8fd8ff', '#c9a2ff', '#9dffc0', '#ffffff'], BULBS = ['#ffd76a', '#ff7f7f', '#8fe0a0', '#8fc8ff'];

export function startParticles(canvas, { accent, kinds, season, sky, dark, lights = false }) {
  const cx = canvas.getContext('2d');
  if (!cx) return () => {};
  let W = 0, H = 0, list = [], sparks = [], last = 0, raf = 0, next = 0.4, dead = false;
  const make = (t, any) => {
    const p = { t, x: R(0, W), y: R(0, H), r: 1, vx: 0, vy: 0, s: R(0, 6.3), a: R(0.3, 0.9) };
    if (t === 'mist') { p.r = R(180, 380); p.y = R(H * 0.45, H * 0.95); p.vx = R(6, 20); p.a = R(0.05, 0.12); if (!any) p.x = -p.r; }
    else if (t === 'ember' || t === 'torch') { p.r = R(1, t === 'ember' ? 3.2 : 2.2); p.vy = -R(24, 80); p.vx = R(-10, 14); if (!any) p.y = H + 5; }
    else if (t === 'leaf' || t === 'petal') { p.r = t === 'leaf' ? R(5, 10) : R(4.5, 9); p.vy = R(16, 42); p.vx = R(-44, -10); p.c = pick(t === 'leaf' ? LEAVES : PETALS); if (!any) { p.y = -12; p.x = R(0, W * 1.2); } }
    else if (t === 'fly') { p.r = R(1.3, 2.8); p.y = R(H * 0.25, H * 0.95); p.vx = R(-9, 9); p.vy = R(-7, 7); }
    else if (t === 'spray') { p.r = R(0.8, 2); p.vx = R(20, 60); p.vy = R(-14, 8); if (!any) p.x = -4; }
    else if (t === 'snow') { p.r = R(1.4, 5); p.vy = R(30, 96); p.vx = R(-14, 10); if (!any) p.y = -6; }
    else if (t === 'bat') { p.r = R(12, 30); p.y = R(H * 0.06, H * 0.5); p.vx = R(60, 130); if (!any) p.x = -40; }
    else { p.r = R(0.8, 2.6); p.vy = -R(4, 16); p.vx = R(-6, 6); if (!any) p.y = H * R(0.5, 1); }
    return p;
  };
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = canvas.width = w; H = canvas.height = h;
    const k = W < 700 ? 0.5 : 1;
    list = kinds.flatMap(([t, n]) => Array.from({ length: Math.round(n * k) }, () => make(t, true)));
  };
  const dot = (x, y, r) => { cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); };
  const rocket = () => {
    const x = R(W * 0.34, W * 0.96), y = R(H * 0.07, H * 0.36), c = pick(ROCKETS), v = R(210, 380), life = dark ? 1 : 0.45;
    for (let i = 0; i < 96; i++) { const g = R(0, 6.283), z = v * (i % 3 ? R(0.85, 1) : R(0.25, 0.7)); sparks.push({ x, y, vx: Math.cos(g) * z, vy: Math.sin(g) * z - 20, l: R(1, 1.7) * life + 0.2, r: R(1.6, 3.2), c: Math.random() < 0.2 ? '#ffffff' : c }); }
  };
  const string = (t) => {
    const y0 = W < 900 ? 8 : 88, w = W / Math.max(3, Math.round(W / 300)), step = w / 9;
    cx.strokeStyle = 'rgba(20,24,20,.7)'; cx.lineWidth = 1.5;
    for (let s = 0; s < W; s += w) {
      cx.beginPath(); cx.moveTo(s, y0); cx.quadraticCurveTo(s + w / 2, y0 + 58, s + w, y0); cx.stroke();
      for (let i = 1; i < 9; i++) { const u = i / 9, x = s + i * step, y = y0 + 116 * u * (1 - u) + 5, k = Math.round(x / step), b = 0.6 + 0.4 * Math.sin(t * 1.1 + k * 1.7); cx.fillStyle = rgba(BULBS[k % 4], 0.2 * b); dot(x, y, 13); cx.fillStyle = rgba(BULBS[k % 4], 0.55 + 0.45 * b); dot(x, y, 3.6); }
    }
  };
  const paint = (p, tw) => {
    if (p.t === 'mist') {
      const col = season === 'halloween' ? '#c98a4a' : accent, f = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      f.addColorStop(0, rgba(col, p.a)); f.addColorStop(1, rgba(col, 0)); cx.fillStyle = f; cx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    } else if (p.t === 'leaf' || p.t === 'petal') {
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.s * 1.3); cx.scale(1, 0.35 + 0.6 * Math.abs(Math.sin(p.s * 1.9))); cx.fillStyle = p.c;
      cx.beginPath(); cx.moveTo(-p.r, 0); cx.quadraticCurveTo(0, -p.r * 0.9, p.r, 0); cx.quadraticCurveTo(0, p.r * 0.9, -p.r, 0); cx.fill(); cx.restore();
    } else if (p.t === 'bat') {
      const f = Math.sin(p.s * 13) * 0.7, r = p.r; cx.fillStyle = '#0a0508e0'; cx.beginPath(); cx.moveTo(p.x, p.y);
      cx.quadraticCurveTo(p.x - r * 0.6, p.y - r * f - r * 0.3, p.x - r * 1.6, p.y - r * f); cx.quadraticCurveTo(p.x - r * 0.8, p.y + r * 0.1, p.x, p.y + r * 0.45);
      cx.quadraticCurveTo(p.x + r * 0.8, p.y + r * 0.1, p.x + r * 1.6, p.y - r * f); cx.quadraticCurveTo(p.x + r * 0.6, p.y - r * f - r * 0.3, p.x, p.y); cx.fill();
    } else {
      const col = p.t === 'fly' ? (dark ? '#d9ff7a' : '#fff2b0') : p.t === 'snow' || p.t === 'spray' ? '#ffffff' : p.t === 'ember' || p.t === 'torch' ? '#ffae5c' : accent;
      if (p.t === 'ember' || p.t === 'spark' || p.t === 'light' || p.t === 'fly') { cx.fillStyle = rgba(col, 0.16 * tw); dot(p.x, p.y, p.r * 4.5); }
      cx.fillStyle = rgba(col, p.a * (p.t === 'snow' ? 1 : tw)); dot(p.x, p.y, p.r);
    }
  };
  const frame = (n, force = false) => {
    if (dead) return;
    if (!force) { raf = requestAnimationFrame(frame); if (n - last < 33) return; }
    const d = Math.min(0.06, (n - last) / 1000 || 0);
    last = n;
    if (!force && window.scrollY > H) return;
    size();
    if (!W) return;
    cx.clearRect(0, 0, W, H);
    list.forEach((p, i) => {
      p.s += d * 0.75;
      p.x += (p.vx + (p.t === 'mist' ? 0 : Math.sin(p.s * 1.2) * 8)) * d * 0.68;
      p.y += (p.vy + (p.t === 'bat' ? Math.sin(p.s * 2) * 26 : 0)) * d * 0.68;
      paint(p, 0.55 + 0.45 * Math.sin(p.s * (p.t === 'torch' || p.t === 'spark' ? 5 : 2)));
      if (p.x > W * 1.2 + p.r + 60 || p.x < -(p.r + 60) || p.y > H + 20 || p.y < -20) list[i] = make(p.t, false);
    });
    if (season === 'nieuw' && sky) { next -= d; if (next < 0) { next = R(0.5, 1.7); rocket(); if (Math.random() < 0.35) rocket(); } }
    if (season === 'kerst' && lights) string(n / 1000);
    sparks = sparks.filter((b) => (b.l -= d) > 0);
    for (const b of sparks) {
      b.vy += 70 * d; b.vx *= 1 - 1.1 * d; b.vy *= 1 - 1.1 * d; b.x += b.vx * d; b.y += b.vy * d;
      const a = Math.min(1, b.l); cx.fillStyle = cx.strokeStyle = b.c;
      cx.globalAlpha = a * 0.22; dot(b.x, b.y, b.r * 3.6);
      cx.globalAlpha = a * 0.5; cx.lineWidth = b.r * 0.8; cx.beginPath(); cx.moveTo(b.x, b.y); cx.lineTo(b.x - b.vx * 0.07, b.y - b.vy * 0.07); cx.stroke();
      cx.globalAlpha = a; dot(b.x, b.y, b.r);
    }
    cx.globalAlpha = 1;
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const go = () => { if (!raf && !dead && !document.hidden && document.hasFocus()) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const hidden = () => (document.hidden ? stop() : go());
  frame(performance.now(), true); // één beeld, ook als het venster niet actief is
  go();
  const resize = () => { size(); if (!raf) frame(performance.now(), true); };
  window.addEventListener('focus', go); window.addEventListener('blur', stop); window.addEventListener('resize', resize); document.addEventListener('visibilitychange', hidden);
  return () => { dead = true; stop(); window.removeEventListener('focus', go); window.removeEventListener('blur', stop); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', hidden); };
}
