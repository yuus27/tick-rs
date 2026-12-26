// De plattegrond van de House planner: één vakje is één tegel, op je plot van 48 bij 48.
import { DOORS, DOORS_SKILL, PLOT, PORTAL, PORTAL_SKILL, ROOMS, ZONES } from '../../../../server/shared/house.js';
import { CAT, KIND, ROOM, ZONE, thumb } from '../../lib/housewords.js';
import { wikiFile } from '../../lib/theme.js';

export const HousePic = ({ file, w, ...p }) => <img src={w ? thumb(file, w) : wikiFile('rs3', file)} alt="" loading="lazy" referrerPolicy="no-referrer" draggable="false" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} {...p} />;
const LABEL = { aquarium: 57, prep: 47, store: 62, capes: 55, refill: 55 }, LABEL_SKILL = { portal: 84, pets: 84, garden: 88, summ: 14, dung: 14, refill: 50, capes: 50 };
const SMALL = ROOMS.map(([id, x, y]) => ({ id, x, y, w: 8, h: 8 }));
// [van links, van boven, breed, hoog]. In het grote huis is er bovenaan twee tegels ruimte voor hoge meubels
const VIEWS = { klein: { huis: [10, 6, 30, 28], plot: [0, 0, PLOT, PLOT] }, skill: { huis: [0, -2, PLOT, PLOT + 2], hub: [4, -2, 38, 22], skill: [6, 19, 38, 29] } };

export default function HouseMap({ plan, layout, view, sel, onPick }) {
  const big = layout === 'skill', [vx, vy, vw, vh] = VIEWS[layout][view] || VIEWS[layout].huis, step = vw > 40 ? 4 : 2, rooms = big ? ZONES : SMALL;
  const box = (x, y, w, h) => ({ left: `${((x - 1 - vx) / vw) * 100}%`, top: `${((y - 1 - vy) / vh) * 100}%`, width: `${(w / vw) * 100}%`, height: `${(h / vh) * 100}%` });
  const ticks = (from, n) => Array.from({ length: n }, (_, i) => from + i + 1).filter((i) => i > 1 && i % step === 0 && (i > from + 1));
  const capes = plan.capes.filter((c) => c.have !== false), floor = (file, x, y, cls, h = 8, w = 8) => <div key={`${cls}${x},${y}`} className={cls} style={box(x, y, w, h)}><HousePic file={file} w={400} /></div>;
  const wood = 'POH Floor style Mahogany plank.png', stone = 'POH Floor style Paving stone.png';
  return (
    <div className={`hp-map${big ? ' big' : ''}`} style={{ aspectRatio: `${vw}/${vh}`, '--n': vw }} role="group" aria-label="Plattegrond van je huis">
      {vy < 0 && <div className="off" style={box(vx + 1, vy + 1, vw, -vy)} />}
      {big ? [floor(stone, 21, 9, 'yard', 10), ...[19, 29, 39].map((y) => floor(stone, 23, y, 'yard', 10, 4))] : [17, 25].map((y) => floor(stone, 21, y, 'yard'))}
      {rooms.filter((r) => !r.out).map((r) => floor(wood, r.x, r.y, 'room'))}
      <i className="grid" />
      {rooms.map((r) => (big ? <button key={r.id} type="button" className={`zone${r.out ? ' out' : ''}${sel === `zone:${r.id}` ? ' on' : ''}`} style={{ ...box(r.x, r.y, r.w, r.h), '--k': CAT[r.cat][0] }} aria-label={ZONE[r.id][0]} aria-pressed={sel === `zone:${r.id}`} onClick={() => onPick(`zone:${r.id}`)} /> : <div key={r.id} className="wall" style={box(r.x, r.y, r.w, r.h)} />))}
      {(big ? DOORS_SKILL : DOORS).map(([x, y, d]) => <i key={`${x}${y}${d}`} className="door" style={d === 'v' ? box(x + 0.8, y, 0.4, 2) : box(x, y + 0.8, 2, 0.4)} />)}
      {ticks(vx, vw).map((n) => <span key={`x${n}`} className="no" style={box(n, vy + 1, 1, 1)}>{n}</span>)}
      {ticks(vy, vh).map((n) => <span key={`y${n}`} className="no" style={box(vx + 1, n, 1, 1)}>{n}</span>)}
      <div className="port" style={box(...(big ? PORTAL_SKILL : PORTAL))} title="House portal, hier kom je aan"><HousePic file="House portal (wood, scenery).png" w={200} /></div>
      {plan.items.flatMap((f) => f.at.map((a, i) => ({ f, a, i }))).sort((p, q) => p.a[1] + p.a[3] - q.a[1] - q.a[3]).map(({ f, a: [x, y, w, h], i }) => {
        const b = Math.max(w, h, big ? 1.5 : 1.7) * 1.04;
        return <button key={`${f.id}${i}`} type="button" tabIndex={i ? -1 : 0} className={`it${f.k === 'bu' ? ' free' : ''}${f.why ? ' lock' : ''}${f.use ? '' : ' dim'}${sel === f.id ? ' on' : ''}`} aria-pressed={sel === f.id} aria-label={f.n} style={{ ...box(x, y, w, h), '--k': KIND[f.k][0] }} onClick={() => onPick(f.id)}>
          <HousePic file={f.id === 'stand' && capes[i] ? capes[i].f : f.img} w={200} style={{ width: `${(b / w) * 100}%`, height: `${(b / h) * 100}%`, left: `${50 - (b / w) * 50}%` }} />{f.done && <b className="ok" aria-hidden="true">✓</b>}</button>;
      })}
      {rooms.map((r) => <span key={r.id} className="name" style={{ ...box(r.x, r.y, r.w, r.h), paddingTop: `${((big ? r.h : 8) / vw) * ((big ? LABEL_SKILL : LABEL)[r.id] || 53)}%` }}>{big ? ZONE[r.id][0] : ROOM[r.id]}</span>)}
    </div>
  );
}
