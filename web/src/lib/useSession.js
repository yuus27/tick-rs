// Sessies starten en stoppen: vanuit de topbar, de Sessies-pagina én automatisch (AutoSession).
import { useApp } from './store.jsx';
import { snapshot, diff, emptyRun } from './session.js';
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
  // late: tot wanneer je XP nog mag binnenkomen; dan blijft je beginstand bewaard. skipEmpty: niets gebeurd = niet bewaren
  const stop = ({ end = Date.now(), quiet = false, late = 0, skipEmpty = false } = {}) => {
    if (!active) return null;
    const now = snapshot(game, player.data, questMap, journal);
    const d = diff(game, active.snap, now, questMap, journal, settings);
    const entry = { id: Date.now().toString(36), game, rsn: active.rsn, start: active.startedAt, end: Math.max(active.startedAt, end), ...(active.auto ? { auto: true } : {}), ...(late ? { late, snap: active.snap } : {}), ...d };
    if (skipEmpty && emptyRun(d)) { update('sessions', (s) => ({ ...(s || {}), active: null })); return { entry: null, txt: '' }; }
    update('sessions', (s) => ({ active: null, history: [entry, ...((s?.history) || [])].slice(0, 1500) }));
    const txt = `${d.levels} level${d.levels === 1 ? '' : 's'}, ${d.quests.length} quest${d.quests.length === 1 ? '' : 's'}${d.xp ? `, +${short(d.xp)} XP` : ''}`;
    if (!quiet) toast(`Sessie opgeslagen: ${txt}`, 'ok');
    return { entry, txt };
  };
  // Kwam er na het opslaan nog XP binnen? Dan krijgt je laatste sessie die alsnog.
  const topUp = (now = Date.now()) => update('sessions', (s) => {
    const last = s?.history?.[0];
    if (!last?.late || !last.snap) return s;
    const strip = ({ late, snap, ...e }) => e; // eslint-disable-line no-unused-vars
    if (now > last.late || s.active) return { ...s, history: [strip(last), ...s.history.slice(1)] };
    if (last.game !== game || !player.data || String(last.rsn).toLowerCase() !== String(rsn).toLowerCase()) return s;
    const d = diff(game, last.snap, snapshot(game, player.data, questMap, journal), questMap, journal, settings);
    return d.xp > (last.xp || 0) || d.quests.length > (last.quests?.length || 0) ? { ...s, history: [{ ...last, ...d }, ...s.history.slice(1)] } : s;
  });
  return { active, start, stop, topUp, refresh: loadPlayer, rsn };
}
