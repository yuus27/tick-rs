// Stukjes die de quest helper en het kleine venster delen
import { curGame } from '../../lib/games.js';
import { href } from '../../lib/router.js';
import { wikiFile } from '../../lib/theme.js';
import { stepText } from '../../lib/queststeps.js';

const drop = (e) => { e.currentTarget.remove(); };
// Tekst van de wiki met links naar de pagina in tick.
export function Tok({ t, plain }) {
  if (plain) return stepText(t);
  return (t || []).map((x, i) => (typeof x === 'string' ? x : <a key={i} href={href('wiki', x.to)}>{x.t}</a>));
}
export function Chat({ list, compact }) {
  if (!list?.length) return null;
  const say = (c) => (c.k === 'Accept' ? 'Neem de quest aan' : /any option/i.test(c.t) ? 'Maakt niet uit' : c.t);
  return (
    <div className={`qh-chat ${compact ? 'sm' : ''}`}>{!compact && <p>{list.length > 1 ? 'Kies in deze volgorde' : 'Kies in het gesprek'}</p>}
      <ol>{list.map((c, i) => <li key={i}><b className={c.k.length > 2 ? 'wd' : ''}>{c.k}</b>{say(c) && <span>{say(c)}</span>}</li>)}</ol></div>
  );
}
export function Notes({ list, plain }) {
  return list.map((n, i) => (n.warn
    ? <div key={i} className="qh-warn"><Tok t={n.tok} plain={plain} /><Chat list={n.chat} compact /></div>
    : <div key={i} className={`qh-n ${n.d ? 'in' : ''}`}><Tok t={n.tok} plain={plain} /><Chat list={n.chat} compact /></div>));
}
export const Pic = ({ x, className, alt = '' }) => (x?.im ? <img key={x.im} className={className} src={wikiFile(curGame(), x.im)} alt={alt} referrerPolicy="no-referrer" onError={drop} /> : null);
// Kopgrootte: een korte stap mag groot, een lange stap moet leesbaar blijven
export const size = (t) => { const n = stepText(t).length; return n <= 42 ? 'l' : n <= 85 ? 'm' : n <= 140 ? 's' : 'xs'; };
