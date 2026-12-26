// Automatische sessies (desktop-app, RS3): start zodra de RuneScape-client opent en sla op als hij dichtgaat.
// Na het sluiten wachten we een paar minuten: RS3-hiscores werken pas bij uitloggen bij en tick. heeft
// een korte cache, anders zou je laatste XP ontbreken.
import { useEffect, useRef, useState } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { useSession } from '../lib/useSession.js';
import { snapshot, diff, emptyRun } from '../lib/session.js';
import { href } from '../lib/router.js';
import { forgetCache } from '../lib/api.js';
import { pulseOf } from '../lib/live.js';

const WAIT_AFTER_CLOSE = (typeof window !== 'undefined' && window.__tickAutoWait) || 4 * 60_000; // eerst wachten tot de hiscores en caches bij zijn (tests mogen korter)
const GIVE_UP = WAIT_AFTER_CLOSE * 14;   // komt er geen XP binnen, dan nog bijna een uur blijven kijken: de hiscores lopen soms ver achter
const SEEN_EVERY = 5 * 60_000;         // af en toe onthouden dat het spel nog draaide (voor als tick. zelf dicht ging)

export default function AutoSession() {
  const { ready, game, settings, update, notify, player, loadPlayer, sessions, toast, questMap, journal } = useApp();
  const { active, start, stop, topUp } = useSession();
  const [running, setRunning] = useState(null); // null = nog onbekend
  const [tick, setTick] = useState(0); // om de wachttijd na het sluiten opnieuw te bekijken
  const closedAt = useRef(null);
  const asked = useRef(0);
  const desktop = typeof window !== 'undefined' && window.tick?.games;

  // Bij elke verversing onthouden welke skill XP kreeg: zo weet je startscherm waar je nu mee bezig bent (ook bij een sessie die je zelf startte)
  useEffect(() => {
    if (game !== 'rs3' || !active || !player.data?.skills || acctKey('rs3', active.rsn) !== acctKey('rs3', settings.rs3Name)) return;
    if (pulseOf(active, player.data.skills)) update('sessions', (s) => { const next = s?.active?.game === 'rs3' ? pulseOf(s.active, player.data.skills) : null; return next ? { ...s, active: next } : s; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, player.data, active?.startedAt]);

  // Luisteren naar de Electron-kant
  useEffect(() => {
    if (!desktop) return;
    let off = () => {};
    window.tick.games.get().then((g) => g?.checked && setRunning(!!g.rs3)).catch(() => {});
    off = window.tick.games.on((g) => g?.checked && setRunning(!!g.rs3));
    return () => off();
  }, [desktop]);

  // Spel open → naar RS3 wisselen als dat nodig is, en een sessie starten
  useEffect(() => {
    if (!ready || running !== true) return;
    closedAt.current = null;
    const raw = sessions?.active;
    if (raw && raw.game === 'rs3') return; // loopt al (handmatig of automatisch)
    if (!settings.rs3Name) return; // zonder RSN valt er niets te meten
    if (game !== 'rs3') {
      if (raw) return; // er loopt een OSRS-sessie: niet ingrijpen
      update('settings', (s) => ({ ...s, game: 'rs3' }));
      toast('RuneScape gestart: tick. schakelt naar RS3', 'info');
      return;
    }
    if (!player.data || player.loading) return;
    if (start({ auto: true, quiet: true })) notify({ kind: 'info', game: 'rs3', title: 'Sessie gestart', text: 'tick. zag dat RuneScape opende', href: href('sessions') });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, running, game, player.data, player.loading, sessions?.active?.game]);

  // Zolang het spel draait af en toe "nog bezig" onthouden
  useEffect(() => {
    if (running !== true || !active?.auto) return;
    const t = setInterval(() => update('sessions', (s) => (s?.active?.auto ? { ...s, active: { ...s.active, seenAt: Date.now() } } : s)), SEEN_EVERY);
    return () => clearInterval(t);
  }, [running, active?.auto]); // eslint-disable-line react-hooks/exhaustive-deps

  // Spel dicht (of tick. start terwijl het spel al dicht is) → wachten, verse stats ophalen, opslaan
  useEffect(() => {
    if (!ready || running !== false || !active?.auto) return;
    if (!closedAt.current) closedAt.current = Math.min(Date.now(), Math.max(active.seenAt || active.startedAt, active.startedAt));
    const since = Date.now() - closedAt.current;
    const finish = () => {
      const r = stop({ end: closedAt.current, quiet: true, late: closedAt.current + WAIT_AFTER_CLOSE + GIVE_UP, skipEmpty: true });
      if (r?.entry) notify({ kind: 'info', game: 'rs3', title: 'Je verslag staat klaar', text: r.txt, href: '#/' });
      closedAt.current = null;
      asked.current = 0;
    };
    // Al lang genoeg gewacht én verse stats binnen (opgehaald na het sluiten) → opslaan
    if (since >= WAIT_AFTER_CLOSE && player.data?.fetchedAt && player.data.fetchedAt >= closedAt.current + WAIT_AFTER_CLOSE * 0.9 && !emptyRun(diff('rs3', active.snap, snapshot('rs3', player.data, questMap, journal), questMap, journal, settings))) { finish(); return; }
    if (since >= WAIT_AFTER_CLOSE + GIVE_UP) { finish(); return; }
    const t = setTimeout(() => {
      if (Date.now() - closedAt.current >= WAIT_AFTER_CLOSE && Date.now() - asked.current > Math.min(150_000, WAIT_AFTER_CLOSE / 2)) { asked.current = Date.now(); forgetCache('/api/rs3/player/'); loadPlayer(); }
      setTick((x) => x + 1);
    }, Math.max(2_000, Math.min(30_000, WAIT_AFTER_CLOSE - since, WAIT_AFTER_CLOSE / 2)));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, running, active?.auto, player.data, tick]);

  // Al opgeslagen, maar de hiscores waren nog niet helemaal bij: tot een uur na het sluiten vult tick. je laatste sessie aan
  const late = !sessions?.active && sessions?.history?.[0]?.late;
  useEffect(() => { if (ready && sessions?.history?.[0]?.late) topUp(); }, [ready, player.data, sessions?.active, sessions?.history?.[0]?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!late) return undefined;
    const t = setInterval(() => { if (Date.now() > late) topUp(); else { forgetCache('/api/rs3/player/'); loadPlayer(); } }, Math.min(180_000, WAIT_AFTER_CLOSE));
    return () => clearInterval(t);
  }, [late]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
