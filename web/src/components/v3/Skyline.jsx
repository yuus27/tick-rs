import { SkillIcon } from '../ui.jsx';
import { href } from '../../lib/router.js';
import { nl } from '../../lib/format.js';

const FAMILIES = [
  ['Combat', '#ff8d78', ['Attack', 'Strength', 'Defence', 'Constitution', 'Hitpoints', 'Ranged', 'Prayer', 'Magic', 'Necromancy', 'Slayer', 'Summoning']],
  ['Gathering', '#8be08f', ['Mining', 'Fishing', 'Woodcutting', 'Farming', 'Hunter', 'Divination', 'Archaeology']],
  ['Artisan', '#ffc861', ['Smithing', 'Crafting', 'Fletching', 'Construction', 'Cooking', 'Firemaking', 'Herblore', 'Runecrafting', 'Runecraft', 'Invention']],
  ['Support', '#86c8ff', ['Agility', 'Thieving', 'Dungeoneering', 'Sailing']],
];

export default function Skyline({ rows, total, now = null, tip = null }) {
  const by = Object.fromEntries(rows.map((r) => [r.name, r]));
  const known = new Set(FAMILIES.flatMap((f) => f[2]));
  const fams = FAMILIES.map(([l, c, n]) => [l, c, [...n, ...(l === 'Support' ? rows.map((r) => r.name).filter((x) => !known.has(x)) : [])].map((x) => by[x]).filter(Boolean)]);
  const max = Math.max(...rows.map((r) => r.shown || 1), 60);
  const near = rows.filter((r) => r.toNext != null && r.shown > 1).sort((a, b) => a.toNext - b.toNext).slice(0, 4);
  const best = [...rows].sort((a, b) => (b.xp ?? 0) - (a.xp ?? 0))[0];
  return (
    <section className="v3-sky">
      <div className="v3-skytop">
        <div><h1>{nl(total)}</h1><p>totaal level{best?.shown ? `, met ${best.name} ${best.shown} als sterkste skill` : ''}</p></div>
        {now && <a className="v3-now29" href={href('skills', now.skill)}><small>Train nu</small><h2><SkillIcon skill={now.skill} size={36} />{now.skill} {now.cur} naar {now.level}</h2><p>{now.why.join(' ')}</p><p><b>Nog {nl(now.left)} XP.</b>{tip ? ` Zo doe je dat: ${tip}.` : ''}</p></a>}
        {near.length > 0 && <div className="v3-near"><h2>Bijna een level</h2>{near.map((r) => <a key={r.name} href={href('skills', r.name)}><SkillIcon skill={r.name} size={22} /><b>{r.name} {r.shown + 1}</b><span>nog <b className="acc">{nl(r.toNext)}</b> XP</span></a>)}</div>}
      </div>
      <div className="v3-fams">
        {fams.map(([l, c, list]) => (
          <div key={l} style={{ flex: `${list.length} 1 0`, '--fc': c }}>
            <div className="v3-cols29">{list.map((r) => <a key={r.name} href={href('skills', r.name)} title={`${r.name} ${r.shown ?? ''}`}><b>{r.shown ?? '–'}</b><i style={{ height: `${((r.shown || 1) / max) * 78}%` }} /><SkillIcon skill={r.name} size={26} /><span className="sr-only">{r.name}</span></a>)}</div>
            <h3>{l}</h3>
          </div>
        ))}
      </div>
    </section>
  );
}
