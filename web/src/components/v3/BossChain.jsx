// De lijn naar je volgende boss: gear, geld, training en de boss zelf. Staat op Gear, Money en Skills, met de stap van die pagina voorop.
import { bossScene, skillScene } from '../../lib/world.js';
import { blockScene } from '../../lib/today.js';
import { href } from '../../lib/router.js';
import { pic } from '../../lib/pic.js';
import { ItemImg } from './Mannequin.jsx';

const NAME = { gear: 'Gear', money: 'Money', skill: 'Skills', boss: 'Boss' };
const hide = (e) => { e.currentTarget.style.visibility = 'hidden'; };
const sceneOf = (s, c) => (s.kind === 'boss' ? bossScene(s.boss) : s.kind === 'money' ? blockScene({ kind: 'money', title: s.name, category: s.category }) : skillScene(s.kind === 'skill' ? s.skill : c.style === 'Melee' ? 'Attack' : c.style)) || {};
export default function BossChain({ chain, here }) {
  if (!chain) return null;
  return (
    <section className="bc" aria-label={`Je weg naar ${chain.boss}`}><h2 className="h">Je weg naar {chain.boss}</h2>
      <ol style={{ '--n': chain.steps.length }}>{chain.steps.map((s) => { const p = sceneOf(s, chain); return <li key={s.kind}><a href={href(...s.to)} aria-current={s.kind === here ? 'step' : undefined}>
        {p.img && <img className="bg" {...pic(p.img)} alt="" loading="lazy" onError={hide} />}{s.kind === 'boss' && p.fig && <img className="fig" {...pic(p.fig)} alt="" loading="lazy" onError={hide} />}{s.item && <span className="it"><ItemImg name={s.item} /></span>}
        <small>{NAME[s.kind]}</small><strong>{s.title}</strong><span>{s.text}</span></a></li>; })}</ol>
    </section>
  );
}
