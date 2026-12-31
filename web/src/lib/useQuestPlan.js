// De quest-route voor het actieve account (gedeeld door Quest-route en het nieuwe Overzicht)
import { useMemo } from 'react';
import { useApp } from './store.jsx';
import { useAsync } from './api.js';
import { gameData } from './rs3cost.js';
import { questPlanFor } from './rs3plans.js';

export function useQuestPlan(pick = null, enabled = true, { hours = Infinity, count = 10 } = {}) {
  const { player, questMap, manualQuests, game, goals, settings } = useApp();
  const mode = pick || settings.questRoute || 'slim'; // dezelfde volgorde op elke pagina
  const on = enabled;
  const data = useAsync(() => gameData('quests', game), [on, game], { enabled: on });
  const known = !manualQuests || Object.keys(questMap || {}).length > 0;
  const plan = useMemo(() => {
    if (!on || !data.data?.quests || !player.data || !known) return null;
    return questPlanFor({ player: player.data, questMap, quests: data.data.quests, mode, hours, count, goals: goals || [] });
  }, [on, data.data, player.data, questMap, known, mode, hours, count, goals]);
  return { plan, data };
}
