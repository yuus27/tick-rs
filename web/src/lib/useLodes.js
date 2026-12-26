// Je RS3-lodestones: uit je achievements (WikiSync) plus wat je zelf afvinkt. null = onbekend, dan tellen ze allemaal mee.
import { useMemo } from 'react';
import { useApp } from './store.jsx';
import { lodesOf } from '../../../server/shared/lodestones.js';

export function useLodes() {
  const { game, rsn, lodestones, player, update } = useApp(), key = `${game}:${(rsn || '').toLowerCase()}`;
  const saved = game === 'rs3' ? lodestones?.[key] : null, ach = game === 'rs3' ? player.data?.achIds : null;
  const mine = useMemo(() => (game === 'rs3' ? lodesOf(saved, ach) : null), [game, saved, ach]);
  const setMine = (ids) => update('lodestones', (all) => ({ ...(all || {}), [key]: ids }));
  return { mine, setMine, ach };
}
