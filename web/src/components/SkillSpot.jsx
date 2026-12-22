// Op de skill guide en de Archaeology-pagina: de dichtstbijzijnde plek voor wat jij nu het best kunt verzamelen (RS3).
import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { rs3Data } from '../lib/rs3cost.js';
import { useTravel } from '../lib/useTravel.js';
import { SKILL_SPOTS, spotLabel, bestResource, spotsNear } from '../lib/mapplaces.js';
import PlaceMap from './PlaceMap.jsx';

export default function SkillSpot({ skill, page }) {
  const { levels } = useApp();
  const has = !!SKILL_SPOTS[skill];
  const { data } = useAsync(() => rs3Data('spots'), [has], { enabled: has });
  const { teleports, ctx } = useTravel(has);
  const [pick, setPick] = useState(null);
  const all = data?.skills?.[skill];
  const list = (SKILL_SPOTS[skill] || []).filter(([p]) => all?.[p]?.spots?.length);
  const res = list.find(([p]) => p === (pick || page)) || (has && all ? bestResource(skill, levels?.[skill], data.skills) : null);
  const spot = useMemo(() => (res ? spotsNear(all?.[res[0]]?.spots, teleports, ctx, 1)[0] : null), [res?.[0], all, teleports, ctx]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!has || !res || !spot) return null;
  const mine = levels?.[skill];
  const low = res[1] != null && mine != null && mine < res[1];
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="row wrap between" style={{ gap: 12 }}>
        <span className={low ? 'down' : 'muted'}>{low ? `Hiervoor heb je ${skill} ${res[1]} nodig. Jij hebt ${mine}.` : res[1] != null ? `${spotLabel(res)} kan vanaf ${skill} ${res[1]}.` : 'De wiki noemt geen vast level voor dit gebied.'}</span>
        <select className="input" style={{ width: 'auto' }} value={res[0]} onChange={(e) => setPick(e.target.value)} aria-label="Wat zoek je?">{list.map((r) => <option key={r[0]} value={r[0]}>{spotLabel(r)}{r[1] ? ` (level ${r[1]})` : ''}</option>)}</select>
      </div>
      <PlaceMap p={{ x: spot.x, y: spot.y, plane: 0, mapId: -1 }} name={spotLabel(res)} title={`Dichtstbijzijnde plek: ${spotLabel(res)}`} way={spot.n > 1 ? `Hier staan er ${spot.n} bij elkaar` : null} />
    </div>
  );
}
