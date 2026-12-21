import { useMemo } from 'react';
import { useApp } from './store.jsx';
import { skillView, virtualOn } from './vlevels.js';
import { focusSkill } from './focus.js';
import { fixedPlace } from './places.js';

// skill: waar je mee bezig bent; place: de skill waarvan we de plek tonen (kan vastgezet zijn in Instellingen)
export function useFocus() {
  const { game, goals, sessions, player, settings } = useApp();
  const skill = useMemo(() => {
    const virtual = virtualOn(settings, game);
    const views = Object.fromEntries((player.data?.skills || []).filter((s) => s.name !== 'Overall').map((s) => [s.name, skillView(game, s, virtual)]));
    return focusSkill({ game, goals, hist: (sessions?.history || []).filter((h) => h.game === game), views });
  }, [game, goals, sessions?.history, player.data, settings.virtualLevels]);
  return { skill, place: (game === 'rs3' && fixedPlace(settings)) || skill };
}
