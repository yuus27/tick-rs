// Een regel naar Action bars met de icoontjes van jouw toetsen (Gear en boss prep)
import { useApp } from '../../lib/store.jsx';
import { useBars } from '../../lib/useBars.js';
import { href } from '../../lib/router.js';
import { STYLES } from '../../../../server/shared/actionbars.js';
import { Icon } from './BarStage.jsx';

export default function BarLink({ style }) {
  const { game } = useApp(), name = STYLES.find((s) => s.toLowerCase() === String(style || '').toLowerCase()), { bar, own } = useBars(null, name);
  if (game !== 'rs3' || !name || !bar.keys.length) return null;
  return (
    <a className="ab-link" href={`${href('bars')}?s=${name}`}>
      <span className="ics" aria-hidden="true">{bar.keys.map((k) => <Icon key={k.role} n={k.name} own={own} />)}</span>
      <span><b>{`Je action bar voor ${name}`}</b><small>Wat Revolution doet en wat je zelf drukt</small></span>
    </a>
  );
}
