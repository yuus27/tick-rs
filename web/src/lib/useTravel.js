// Teleports en eisen van het actieve account, voor "Zo kom je er" buiten de grote kaart
import { useMemo } from 'react';
import { useApp } from './store.jsx';
import { useAsync } from './api.js';
import { teleportsOf } from './map.js';
import { useLodes } from './useLodes.js';
import { questStatus } from './wiki.js';

export function useTravel(enabled = true) {
  const { game, levels, questMap } = useApp();
  const teles = useAsync(() => teleportsOf(game), [game], { enabled });
  const { mine } = useLodes();
  const ctx = useMemo(() => {
    const known = questMap && Object.keys(questMap).length > 0;
    return { levels: levels || {}, questOf: (q) => (known ? questStatus(questMap, q) || 'none' : null), lodestones: Array.isArray(mine) ? new Set(mine) : null };
  }, [levels, questMap, mine]);
  return { teleports: teles.data?.teleports || [], ctx };
}
