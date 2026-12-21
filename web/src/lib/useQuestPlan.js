// De quest-route voor het actieve RS3-account (gedeeld door Quest-route en het nieuwe Overzicht)
import { useMemo } from 'react';
import { useApp } from './store.jsx';
import { useAsync } from './api.js';
import { rs3Data } from './rs3cost.js';
import { questStatus } from './wiki.js';
import { planRoute } from './questroute.js';

export function useQuestPlan(mode = 'zwak', enabled = true) {
  const { player, questMap, manualQuests, game } = useApp();
  const on = enabled && game === 'rs3';
  const data = useAsync(() => rs3Data('quests'), [on], { enabled: on });
  const known = !manualQuests || Object.keys(questMap || {}).length > 0;
  const plan = useMemo(() => {
    if (!on || !data.data?.quests || !player.data || !known) return null;
    const cache = new Map();
    const statusOf = (n) => { if (!cache.has(n)) cache.set(n, questStatus(questMap, n)); return cache.get(n); };
    // Zonder officiële teller: quest points optellen uit je voltooide quests
    const qp = player.data.questPoints ?? data.data.quests.reduce((a, q) => a + (statusOf(q.n) === 'done' ? q.qp || 0 : 0), 0);
    return planRoute(data.data.quests, { skills: player.data.skills || [], qp, statusOf, mode });
  }, [on, data.data, player.data, questMap, known, mode]);
  return { plan, data };
}
