// De quest-route voor het actieve RS3-account (gedeeld door Quest-route en het nieuwe Overzicht)
import { useMemo } from 'react';
import { useApp } from './store.jsx';
import { useAsync } from './api.js';
import { rs3Data } from './rs3cost.js';
import { questPlanFor } from './rs3plans.js';

export function useQuestPlan(mode = 'zwak', enabled = true, { hours = Infinity, count = 10 } = {}) {
  const { player, questMap, manualQuests, game } = useApp();
  const on = enabled && game === 'rs3';
  const data = useAsync(() => rs3Data('quests'), [on], { enabled: on });
  const known = !manualQuests || Object.keys(questMap || {}).length > 0;
  const plan = useMemo(() => {
    if (!on || !data.data?.quests || !player.data || !known) return null;
    return questPlanFor({ player: player.data, questMap, quests: data.data.quests, mode, hours, count });
  }, [on, data.data, player.data, questMap, known, mode, hours, count]);
  return { plan, data };
}
