// Schrijfrechten van de AI-koppeling per onderwerp. Gedeeld door de server (server/mcp.js) en de app.
export const AI_TOPICS = [
  ['goals', 'Goals', 'toevoegen, stappen bijwerken, afvinken en verwijderen'],
  ['watchlist', 'Watchlist', 'items met prijsalert toevoegen of weghalen'],
  ['progress', 'Pathway, bosses en achievements', 'pathway-stappen, bosses, titles, achievements, artefacts en lodestones afvinken'],
  ['pins', 'Map pins', 'pins op de kaart'],
  ['flips', 'Flips', 'een flip in je journaal'],
  ['wealth', 'Wealth', 'cash invullen of bijwerken, en je holdings'],
  ['sessions', 'Sessions', 'een sessie starten of stoppen'],
];
export const TOPIC_OF_KEY = { goals: 'goals', watchlist: 'watchlist', pathway: 'progress', rs3log: 'progress', lodestones: 'progress', pins: 'pins', journal: 'flips', wealth: 'wealth', sessions: 'sessions' };

// Welk onderwerp hoort bij welke schrijf-tool
export const TOOL_TOPIC = {
  add_goal: 'goals', complete_goal: 'goals', remove_goal: 'goals', update_goal_steps: 'goals',
  add_watchlist_item: 'watchlist', remove_watchlist_item: 'watchlist',
  mark_pathway_step: 'progress', tick_rs3_achievements: 'progress', tick_rs3_artefacts: 'progress', set_rs3_lodestones: 'progress', tick_rs3_bosses: 'progress', tick_rs3_titles: 'progress',
  add_map_pin: 'pins',
  log_flip: 'flips',
  set_cash: 'wealth', adjust_cash: 'wealth', update_holding: 'wealth',
  start_session: 'sessions', stop_session: 'sessions',
};

// Oude instelling "AI mag toevoegen" (alles of niets) → rechten per onderwerp
export function permsFrom(state) {
  const all = (on) => Object.fromEntries(AI_TOPICS.map(([k]) => [k, on]));
  if (state?.perms && typeof state.perms === 'object') return { ...all(false), ...Object.fromEntries(Object.entries(state.perms).filter(([k]) => AI_TOPICS.some(([t]) => t === k)).map(([k, v]) => [k, !!v])) };
  return all(!!state?.write);
}
