// Een regel naar Action bars met de icoontjes van jouw toetsen (Gear en boss prep)
import { useApp } from '../../lib/store.jsx';
import { useBars } from '../../lib/useBars.js';
import { href } from '../../lib/router.js';
import { STYLES } from '../../../../server/shared/actionbars.js';
import { Icon } from './BarStage.jsx';

export default function BarLink({ style }) {
  const { game } = useApp(), name = STYLES.find((s) => s.toLowerCase() === String(style || '').toLowerCase()), { bar, own } = useBars(null, name), press = bar?.keys.length > 0;
  if (game !== 'rs3' || !name || !bar || !(bar.keys.length || bar.full.length)) return null;
  return (
    <a className="ab-link" href={`${href('bars')}?s=${name}`}>
      <span className="ics" aria-hidden="true">{(press ? bar.keys.map((k) => k.name) : bar.full.slice(0, 4)).map((n) => <Icon key={n} n={n} own={own} />)}</span>
      <span><b>{`Je action bar voor ${name}`}</b><small>{press ? 'Wat Revolution doet en wat je zelf drukt' : 'Revolution doet alles'}</small></span>
    </a>
  );
}
