// De plattegrond van de House planner: één vakje is één tegel, op je plot van 48 bij 48.
import { DOORS, PLOT, PORTAL, ROOMS } from '../../../../server/shared/house.js';
import { KIND, ROOM, thumb } from '../../lib/housewords.js';

const Pic = (p) => <img alt="" referrerPolicy="no-referrer" draggable="false" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} {...p} />;
const LABEL = { aquarium: 57, prep: 47, store: 62, capes: 55, refill: 55 };

export default function HouseMap({ plan, whole, sel, onPick }) {
  const [vx, vy, vw, vh] = whole ? [0, 0, PLOT, PLOT] : [10, 6, 30, 28];
  const box = (x, y, w, h) => ({ left: `${((x - 1 - vx) / vw) * 100}%`, top: `${((y - 1 - vy) / vh) * 100}%`, width: `${(w / vw) * 100}%`, height: `${(h / vh) * 100}%` });
  const ticks = (from, n) => Array.from({ length: Math.floor(n / 2) }, (_, i) => from + 2 * (i + 1));
  const capes = plan.capes.filter((c) => c.have !== false);
  return (
    <div className="hp-map" style={{ aspectRatio: `${vw}/${vh}`, '--c': `${100 / vw}%`, '--r': `${100 / vh}%`, '--n': vw }} role="group" aria-label="Plattegrond van je huis">
      {[17, 25].map((y) => <div key={y} className="yard" style={box(21, y, 8, 8)}><Pic src={thumb('POH Floor style Paving stone.png', 400)} /></div>)}
      {ROOMS.map(([k, x, y]) => <div key={k} className="room" style={box(x, y, 8, 8)}><Pic src={thumb('POH Floor style Mahogany plank.png', 400)} /></div>)}
      <i className="grid" />
      {ROOMS.map(([k, x, y]) => <div key={k} className="wall" style={box(x, y, 8, 8)} />)}
      {DOORS.map(([x, y, d]) => <i key={`${x}${y}`} className="door" style={d === 'v' ? box(x + 0.8, y, 0.4, 2) : box(x, y + 0.8, 2, 0.4)} />)}
      {!whole && ticks(vx, vw).map((n) => <span key={`x${n}`} className="no" style={box(n, vy + 1, 1, 1)}>{n}</span>)}
      {!whole && ticks(vy, vh).map((n) => <span key={`y${n}`} className="no" style={box(vx + 1, n, 1, 1)}>{n}</span>)}
      <div className="port" style={box(...PORTAL)} title="House portal, hier kom je aan"><Pic src={thumb('House portal (wood, scenery).png')} /></div>
      {plan.items.flatMap((f) => f.at.map(([x, y, w, h], i) => {
        const b = Math.max(w, h, 1.7) * 1.04;
        return <button key={`${f.id}${i}`} type="button" tabIndex={i ? -1 : 0} className={`it${f.why ? ' lock' : ''}${f.use ? '' : ' dim'}${sel === f.id ? ' on' : ''}`} aria-pressed={sel === f.id} aria-label={f.n} style={{ ...box(x, y, w, h), '--k': KIND[f.k][0] }} onClick={() => onPick(f.id)}>
          <Pic src={f.id === 'stand' && capes[i] ? thumb(capes[i].f) : thumb(f.img)} style={{ width: `${(b / w) * 100}%`, height: `${(b / h) * 100}%`, left: `${50 - (b / w) * 50}%` }} />{f.done && <b className="ok" aria-hidden="true">✓</b>}</button>;
      }))}
      {ROOMS.map(([k, x, y]) => <span key={k} className="name" style={{ ...box(x, y, 8, 8), paddingTop: `${(8 / vw) * LABEL[k]}%` }}>{ROOM[k]}</span>)}
    </div>
  );
}
