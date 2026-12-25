// Een level-up of gehaald goal krijgt kort het hele scherm. Klikken gaat er gewoon doorheen.
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { worldSettings } from '../../lib/world.js';
import { reducedMotion } from '../../lib/motion.js';

const SHOW = 2800;
const SPARKS = Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * 6.283, r = 180 + ((i * 97) % 210); return { x: Math.round(Math.cos(a) * r * 1.4), y: Math.round(Math.sin(a) * r), s: 5 + ((i * 7) % 8), d: (i % 5) * 0.04 }; });

export default function Moments() {
  const { toasts, dismissToast, settings } = useApp();
  const [cur, setCur] = useState(null);
  const seen = useRef(new Set());
  const queue = useRef([]);
  useEffect(() => {
    for (const t of toasts) if (t.kind === 'milestone' && !seen.current.has(t.id)) { seen.current.add(t.id); queue.current.push(t); }
    if (!cur && queue.current.length) setCur(queue.current.shift());
  }, [toasts, cur]);
  useEffect(() => {
    if (!cur) return undefined;
    const t = setTimeout(() => { dismissToast(cur.id); setCur(null); }, SHOW);
    return () => clearTimeout(t);
  }, [cur]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cur) return <div className="v3-moment" role="status" aria-live="polite" />;
  const move = worldSettings(settings).motion && !reducedMotion();
  return (
    <div className={`v3-moment on ${move ? 'move' : ''}`} role="status" aria-live="polite" key={cur.id}>
      {move && <i className="sparks" aria-hidden="true">{SPARKS.map((p, i) => <i key={i} style={{ '--x': `${p.x}px`, '--y': `${p.y}px`, width: p.s, height: p.s, animationDelay: `${p.d}s` }} />)}</i>}
      {cur.img && <img src={cur.img} alt="" referrerPolicy="no-referrer" />}
      <p>{cur.eyebrow || 'Level-up'}</p><strong>{cur.msg.replace(/^(Doel behaald|Goal reached): /, '')}</strong>{cur.sub && <span>{cur.sub}</span>}
    </div>
  );
}
