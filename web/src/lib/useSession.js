// Sessies starten en stoppen: vanuit de topbar, de Sessies-pagina én automatisch (AutoSession).
import { useApp } from './store.jsx';
import { snapshot, diff } from './session.js';
import { short } from './format.js';

export function useSession() {
  const { game, rsn, player, questMap, journal, sessions, update, settings, toast, loadPlayer } = useApp();
  const active = sessions?.active && sessions.active.game === game ? sessions.active : null;
  // auto: gestart omdat tick. zag dat het spel opende; quiet: geen toast (de melding komt in het meldingencentrum)
  const start = ({ auto = false, quiet = false } = {}) => {
    if (!player.data) { if (!quiet) toast('Stel eerst je RSN in, dan kan tick. je voortgang meten', 'warn'); return false; }
    // Er is maar één actieve sessie: een lopende sessie in het andere spel niet stilletjes overschrijven
    const other = sessions?.active && sessions.active.game !== game ? sessions.active : null;
    if (other) { if (!quiet) toast(`Er loopt nog een ${other.game === 'rs3' ? 'RS3' : 'OSRS'}-sessie. Stop die eerst in ${other.game === 'rs3' ? 'RS3' : 'OSRS'}.`, 'warn'); return false; }
    update('sessions', (s) => ({ ...(s || {}), active: { game, rsn, startedAt: Date.now(), ...(auto ? { auto: true, seenAt: Date.now() } : {}), snap: snapshot(game, player.data, questMap, journal) } }));
    if (!quiet) toast('Sessie gestart: veel plezier!', 'ok');
    return true;
  };
  // end: wanneer je echt stopte (bij automatisch: toen de client dichtging)
  const stop = ({ end = Date.now(), quiet = false } = {}) => {
    if (!active) return null;
    const now = snapshot(game, player.data, questMap, journal);
    const d = diff(game, active.snap, now, questMap, journal, settings);
    const entry = { id: Date.now().toString(36), game, rsn: active.rsn, start: active.startedAt, end: Math.max(active.startedAt, end), ...(active.auto ? { auto: true } : {}), ...d };
    update('sessions', (s) => ({ active: null, history: [entry, ...((s?.history) || [])].slice(0, 1500) }));
    const txt = `${d.levels} level${d.levels === 1 ? '' : 's'}, ${d.quests.length} quest${d.quests.length === 1 ? '' : 's'}${d.xp ? `, +${short(d.xp)} XP` : ''}`;
    if (!quiet) toast(`Sessie opgeslagen: ${txt}`, 'ok');
    return { entry, txt };
  };
  return { active, start, stop, refresh: loadPlayer, rsn };
}
