// De quest route en de boss ladder voor een account. Eén berekening, gedeeld door de pagina's en de AI-koppeling,
// zodat de app en je AI nooit iets anders zeggen. Puur rekenwerk.
import { questStatus } from './wiki.js';
import { planRoute } from './questroute.js';
import { mergeLog, killTally } from './advlog.js';
import { ladder, provenBy } from './bosses.js';
import { bossFacts } from './bossproof.js';
import { goalNeeds } from './brain.js';

export function questPlanFor({ player, questMap, quests, mode = 'slim', count = 10, hours = Infinity, goals = [] }) {
  if (!quests || !player) return null;
  const cache = new Map();
  const statusOf = (n) => { if (!cache.has(n)) cache.set(n, questStatus(questMap, n)); return cache.get(n); };
  // Zonder officiële teller: quest points optellen uit je voltooide quests
  const qp = player.questPoints ?? quests.reduce((a, q) => a + (statusOf(q.n) === 'done' ? q.qp || 0 : 0), 0);
  const opt = { skills: player.skills || [], qp, statusOf, mode, count, hours };
  if (mode !== 'slim' || !goals.length) return planRoute(quests, opt);
  // Eerst weten wat er mist, dan pas welke quests je goals nodig hebben
  const levels = Object.fromEntries(opt.skills.map((s) => [s.name, s.level])), missing = planRoute(quests, { ...opt, count: 0 }).missing;
  return planRoute(quests, { ...opt, want: goalNeeds(goals, { quests, missing, levels }).quests });
}

// ach: alle achievements van de wiki (samen met player.achIds weet tick. wat je ooit versloeg)
// stored: het door tick. bewaarde Adventurer's Log, manual: bosses die je zelf afvinkte
export function bossPlanFor({ player, levels, questMap, stored = [], manual = [], ach = null }) {
  if (!player?.skills?.length) return null;
  const log = mergeLog(stored, player.activities) || stored;
  return ladder({
    levels, tally: killTally(log), proof: provenBy(log), facts: bossFacts(ach, player.achIds), manual: manual || [],
    questDone: (q, part) => { const s = questStatus(questMap, q); return s == null ? null : s === 'done' ? true : part && s === 'started' ? null : false; },
  });
}
