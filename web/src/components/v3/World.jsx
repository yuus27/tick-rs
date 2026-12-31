// De achtergrond van het nieuwe ontwerp: plek, licht, seizoen en deeltjes (lib/world.js, lib/particles.js)
import { curGame } from '../../lib/games.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { daylight, hourOf, isDark, particlesFor, seasonOf, seasonTint, SEASON_LOOK, worldSettings } from '../../lib/world.js';
import { startParticles } from '../../lib/particles.js';
import { reducedMotion } from '../../lib/motion.js';
import { wide } from '../../lib/pic.js';

// Klok voor licht en seizoen: elke vijf minuten is ruim genoeg
function useClock() {
  const [d, setD] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setD(new Date()), 5 * 60_000); return () => clearInterval(t); }, []);
  return d;
}

// tall: hoge plek (Overzicht, bosses); alive: met deeltjes en diepte; home: ook de kerstlampjes
export default function World({ scene, tall, full, alive, home }) {
  const { settings } = useApp();
  const now = useClock();
  const w = worldSettings(settings);
  const season = w.seasons ? seasonOf(now) : null;
  const hour = w.daylight ? hourOf(now) : null;
  const dark = hour != null && isDark(hour);
  const light = daylight(hour, scene.sun);
  const move = w.motion && alive && !reducedMotion();
  const box = useRef(null), canvas = useRef(null);
  // Het nieuwe beeld komt pas in beeld als het geladen is; tot dan blijft het vorige staan
  const [shown, setShown] = useState([]);
  useEffect(() => {
    let off = false;
    const im = new Image(), img = wide(scene.img);
    if (scene.remote) im.referrerPolicy = 'no-referrer';
    const done = () => { if (!off) setShown((l) => (l[l.length - 1]?.key === scene.key ? l : [...l.slice(-1), { key: scene.key, img, remote: scene.remote }])); };
    im.onload = done;
    // Lukt een quest-plaatje niet, dan de vaste plek van Adventure
    im.onerror = () => { if (off) return; if (scene.remote) setShown((l) => [...l.slice(-1), { key: scene.key, img: wide(`/api/art/${curGame()}-avontuur`) }]); else setShown([]); };
    im.src = img;
    const t = setTimeout(() => setShown((l) => l.slice(-1)), 2600); // het oude beeld weghalen na het overvloeien
    return () => { off = true; clearTimeout(t); };
  }, [scene.key, scene.img, scene.remote]);

  const kinds = useMemo(() => particlesFor(scene, season), [scene.key, season]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => (move && canvas.current ? startParticles(canvas.current, { accent: scene.accent, kinds, season, sky: scene.sky, dark, lights: home }) : undefined), [move, kinds, dark, home, scene.accent, scene.sky, season]);

  // Een beetje diepte: het beeld schuift licht mee met je muis
  useEffect(() => {
    if (!move || !window.matchMedia?.('(pointer: fine)').matches) return undefined;
    let raf = 0, x = 0, y = 0;
    const paint = () => { raf = 0; box.current?.style.setProperty('--px', x.toFixed(3)); box.current?.style.setProperty('--py', y.toFixed(3)); document.documentElement.style.setProperty('--fig-x', `${(x * 12).toFixed(1)}px`); };
    const f = (e) => { x = e.clientX / window.innerWidth - 0.5; y = e.clientY / window.innerHeight - 0.5; if (!raf) raf = requestAnimationFrame(paint); };
    window.addEventListener('pointermove', f, { passive: true });
    return () => { window.removeEventListener('pointermove', f); cancelAnimationFrame(raf); document.documentElement.style.removeProperty('--fig-x'); };
  }, [move]);

  const look = `brightness(${light.bright.toFixed(3)}) saturate(${(0.8 + light.bright * 0.25).toFixed(3)}) ${scene.sun === 1 ? SEASON_LOOK[season] || '' : ''}`;
  return (
    <div ref={box} className={`v3-place ${tall ? 'tall' : ''} ${full ? 'full' : ''} ${alive ? 'alive' : ''}`} data-season={season || 'uit'} data-scene={scene.key} aria-hidden="true">
      {shown.map((s) => <img key={s.key} src={s.img} alt="" referrerPolicy={s.remote ? 'no-referrer' : undefined} style={{ filter: look }} />)}
      <div className="w-grade" style={{ background: light.grade }} /><div className="w-glow" style={{ background: light.glow }} />
      <div className="w-tint" style={{ background: season ? seasonTint(season, scene.sky, dark) : 'none' }} />
      {move && <canvas ref={canvas} />}
    </div>
  );
}
