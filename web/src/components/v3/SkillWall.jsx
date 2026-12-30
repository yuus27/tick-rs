// Alle skills als platen: de plek waar je traint, je level, wat je nu het beste doet en hoe ver je bent.
import { SkillIcon } from '../ui.jsx';
import { skillScene } from '../../lib/world.js';
import { wikiFile, skillCapeFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { pic } from '../../lib/pic.js';
import { nl, short } from '../../lib/format.js';
import { MAX_XP } from '../../lib/xp.js';

export default function SkillWall({ rows, tips, game, now = null }) {
  return (
    <ul className="sw">{rows.map((r) => {
      const s = game === 'rs3' ? skillScene(r.name) : null, end = r.maxed ? (r.xp >= MAX_XP ? 'Helemaal vol, 200M XP' : r.xp != null ? `Gemaxt, ${short(r.xp)} van 200M XP` : 'Gemaxt') : r.realMaxed ? `Nog ${short(r.toTop)} XP tot virtueel ${r.top}` : r.toCap != null ? `Nog ${short(r.toCap)} XP tot ${r.cap}` : `Bekijk de route naar ${r.cap}`;
      return <li key={r.name}><a href={href('skills', r.name)} className={now === r.name ? 'nu' : ''}>
        {s?.img && <img className="bg" {...pic(s.img)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
        <span className="hd"><SkillIcon skill={r.name} size={34} /><strong>{r.name}</strong>{r.realMaxed && <img className="cp" src={wikiFile(game, skillCapeFile(game, r.name))} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}<b title={r.virt ? `Echt level ${r.level}` : undefined}>{r.shown ?? '–'}</b></span>
        {tips[r.name] && <span className="tip">{tips[r.name]}</span>}
        <span className="ft"><span>{r.toNext != null ? `Nog ${nl(r.toNext)} XP tot ${r.shown + 1}` : end}</span><i><i style={{ width: `${Math.max(1, (r.prog || 0) * 100)}%` }} /></i>{r.toNext != null && <small>{end}{r.f2p ? '. Ook in F2P' : ''}</small>}</span></a></li>;
    })}</ul>
  );
}
