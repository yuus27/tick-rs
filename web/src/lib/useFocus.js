import { useMemo } from 'react';
import { useApp } from './store.jsx';
import { skillView, virtualOn } from './vlevels.js';
import { diff, snapshot } from './session.js';
import { focusSkill } from './focus.js';
import { fixedPlace } from './places.js';

// skill: waar je mee bezig bent; place: de skill waarvan we de plek tonen (kan vastgezet zijn in Instellingen)
export function useFocus() {
  const { game, goals, sessions, player, settings } = useApp();
  const skill = useMemo(() => {
    const virtual = virtualOn(settings, game);
    const views = Object.fromEntries((player.data?.skills || []).filter((s) => s.name !== 'Overall').map((s) => [s.name, skillView(game, s, virtual)]));
    // Loopt er een sessie, dan telt de skill waarin je sinds de start de meeste XP haalde
    const a = sessions?.active?.game === game && player.data ? diff(game, sessions.active.snap || {}, snapshot(game, player.data, {}, []), {}, [], settings).skills[0] : null;
    return focusSkill({ game, goals, hist: (sessions?.history || []).filter((h) => h.game === game), views, live: a?.xp > 0 ? a.skill : null });
  }, [game, goals, sessions?.history, sessions?.active, player.data, settings.virtualLevels]);
  return { skill, place: (game === 'rs3' && fixedPlace(settings)) || skill };
}
