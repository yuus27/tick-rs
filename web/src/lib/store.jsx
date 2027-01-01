import { sinceAtOf } from './visit.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { withTransition } from './motion.js';
import { storeLoad, playerApi } from './api.js';
import { makeSync, storeRevs } from './sync.js';
import { GAMES, skillMax, setCurGame } from './games.js';
import { levelFor } from './xp.js';

const AppCtx = createContext(null);

// Hiscores tonen soms een lager level dan de XP waard is (RS3 boven 99): leid het level dan af uit de XP,
// tot de echte max van die skill (99, 110 of 120). Zo kloppen sorteren, 'bijna level-up' en requirements overal.
export function normalizeLevels(game, d) {
  if (!d?.skills) return d;
  return { ...d, skills: d.skills.map((s) => (s.xp != null && s.level != null && s.name !== 'Overall' ? { ...s, level: Math.max(s.level, levelFor(s.xp, s.name, skillMax(game, s.name))) } : s)) };
}

// ---------- accounts ----------
// Per game kun je meerdere accounts bewaren (main, ironman, alt). Het actieve account blijft osrsName/rs3Name
// + acct[game], zodat de rest van de app niets hoeft te weten. Doelen, sessies, handmatige quests en
// stappenplan-vinkjes horen bij een account; GE-dingen (watchlist, journaal, portfolio) zijn gedeeld.
export const acctKey = (game, name) => `${game}:${String(name || '').trim().toLowerCase()}`;
export const nameOf = (settings, g) => ((g === 'osrs' ? settings?.osrsName : settings?.rs3Name) || '').trim();
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const nameKey = (g) => (g === 'osrs' ? 'osrsName' : 'rs3Name');

// Eenmalig: bestaande data aan het huidige account hangen
function migrateAccounts(next) {
  const s = next.settings;
  if (s.accounts) return { next, changed: [] };
  const accounts = { osrs: [], rs3: [] };
  for (const g of ['osrs', 'rs3']) {
    const n = nameOf(s, g);
    if (n) accounts[g].push({ name: n, ...(s.acct?.[g] || {}) });
  }
  const goals = (next.goals || []).map((x) => (x.owner || !nameOf(s, x.game) ? x : { ...x, owner: acctKey(x.game, nameOf(s, x.game)) }));
  const quests = { ...(next.quests || {}) };
  for (const g of ['osrs', 'rs3']) {
    const n = nameOf(s, g);
    if (n && quests[g] && Object.keys(quests[g]).length && !quests[acctKey(g, n)]) quests[acctKey(g, n)] = quests[g];
  }
  const pathway = {};
  for (const [k, v] of Object.entries(next.pathway || {})) {
    if (k.includes('|')) { pathway[k] = v; continue; }
    const g = k.startsWith('rs3') ? 'rs3' : 'osrs';
    const n = nameOf(s, g);
    pathway[n ? `${acctKey(g, n)}|${k}` : k] = v;
  }
  return { next: { ...next, settings: { ...s, accounts }, goals, quests, pathway }, changed: ['goals', 'quests', 'pathway'] };
}

const DEFAULTS = {
  settings: { game: 'osrs', osrsName: '', rs3Name: '', rs3TaxPct: 2, notify: true, lastVisit: null },
  watchlist: { osrs: [], rs3: [] },
  watchgroups: { osrs: [], rs3: [] }, // je eigen groepen, op volgorde; een item op je watchlist wijst ernaar met g
  journal: [],
  goals: [],
  history: [],
  quests: { osrs: {}, rs3: {} },
  sessions: { active: null, history: [] },
  portfolio: { osrs: [], rs3: [] },
  pathway: {},
  xphist: {},
  gear: {},
  advlog: {},
  wealth: {},
  pins: { osrs: [], rs3: [] },
  lodestones: {},
  bars: {}, // action bars per account: toetsen, unlocks en wapen
  house: {}, // house planner per account: wat er al staat en je goal
  rs3log: {},
  notes: [],
  seen: {}, // per account: wanneer tick. een quest of achievement voor het eerst gehaald zag
  askmiss: [], // vragen waar Ask tick. nog geen goed antwoord op had
  paper: { osrs: { cash: 10000000, positions: [], trades: [] }, rs3: { cash: 100000000, positions: [], trades: [] } },
};

// Ontbrekende velden krijgen hun standaardwaarde
const full = (k, v) => (v == null ? DEFAULTS[k] : Array.isArray(DEFAULTS[k]) ? v : { ...DEFAULTS[k], ...v });

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState(DEFAULTS);
  const [prevVisit, setPrevVisit] = useState(null);
  // De stand van nu, buiten React om: zo ziet opslaan en samenvoegen altijd het laatste
  const cur = useRef(DEFAULTS);
  const say = useRef(() => {});
  const replace = useRef((key, value) => { cur.current = { ...cur.current, [key]: value }; setData(cur.current); }).current;
  const sync = useRef(null);
  sync.current ||= makeSync({
    read: (k) => cur.current[k],
    write: replace,
    shape: full,
    trouble: (bad) => say.current(bad ? 'Opslaan lukt nu niet. tick. blijft het proberen, laat dit venster even open.' : 'Alles is weer opgeslagen', bad ? 'warn' : 'ok'),
  });
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    (async () => {
      const keys = Object.keys(DEFAULTS);
      const read = await storeLoad(keys);
      const next = { ...DEFAULTS };
      for (const k of keys) {
        sync.current.loaded(k, read[k]);
        next[k] = full(k, read[k].value);
      }
      const mig = migrateAccounts(next);
      Object.assign(next, mig.next);
      setPrevVisit(next.settings.lastVisit);
      const sinceAt = sinceAtOf(next.settings); // vergelijkpunt voor "Sinds je vorige bezoek"
      const today = new Date().toISOString().slice(0, 10);
      const days = Array.from(new Set([...(next.settings.days || []), today])).sort().slice(-180);
      next.settings = { ...next.settings, lastVisit: Date.now(), sinceAt, days };
      cur.current = next;
      setData(next);
      setReady(true);
      for (const k of [...mig.changed, 'settings']) sync.current.save(k, 0);
    })();
  }, []);

  // Gelijk blijven met andere apparaten: seintjes van de server, en na slaapstand kijken wat er gemist is
  useEffect(() => {
    if (!ready) return undefined;
    const s = sync.current, all = () => s.catchUp(storeRevs);
    const heard = (e) => { const { key, rev, by } = e.detail || {}; if (key === '*') all(); else s.heard(key, rev, by); };
    const seen = () => { if (document.visibilityState === 'visible') all(); };
    const leave = () => s.leave();
    window.addEventListener('tick:store', heard); window.addEventListener('tick:online', all);
    document.addEventListener('visibilitychange', seen); window.addEventListener('pagehide', leave);
    return () => { window.removeEventListener('tick:store', heard); window.removeEventListener('tick:online', all); document.removeEventListener('visibilitychange', seen); window.removeEventListener('pagehide', leave); };
  }, [ready]);

  const update = useCallback((key, fn) => {
    const d = cur.current;
    let value = typeof fn === 'function' ? fn(d[key]) : fn;
    // Nieuwe doelen horen bij het account dat op dat moment actief is
    // Flips horen bij het account dat ze logt (voor je vermogen); het journaal zelf blijft gedeeld
    if (key === 'journal' && Array.isArray(value)) {
      value = value.map((x) => (x.owner || !x.game || !nameOf(d.settings, x.game) ? x : { ...x, owner: acctKey(x.game, nameOf(d.settings, x.game)) }));
    }
    if (key === 'goals' && Array.isArray(value)) {
      value = value.map((x) => (x.owner || !nameOf(d.settings, x.game) ? x : { ...x, owner: acctKey(x.game, nameOf(d.settings, x.game)) }));
    }
    if (value === d[key]) return;
    replace(key, value);
    sync.current.save(key);
  }, [replace]);

  // toast(msg, kind) of toast(msg, { kind: 'milestone', img, eyebrow, sub, ms })
  const toast = useCallback((msg, kind = 'info') => {
    const id = Math.random().toString(36).slice(2);
    const opts = typeof kind === 'object' ? kind : { kind };
    setToasts((t) => [...t, { id, msg, ...opts, kind: opts.kind || 'info' }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), opts.ms || (opts.kind === 'milestone' ? 7000 : 4200));
  }, []);
  say.current = toast;
  // Meldingencentrum: alles wat tick. opmerkt (levels, doelen, drops, prijsalerts, updates), bewaard tot 200 stuks.
  // key voorkomt dubbele meldingen voor hetzelfde moment.
  const notify = useCallback((n) => {
    update('notes', (list) => {
      const cur = Array.isArray(list) ? list : [];
      if (n.key && cur.some((x) => x.key === n.key)) return cur;
      return [{ id: Math.random().toString(36).slice(2), t: Date.now(), read: false, ...n }, ...cur].slice(0, 200);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const game = data.settings.game in GAMES ? data.settings.game : 'osrs';
  setCurGame(game);
  const cfg = GAMES[game];
  const rsn = nameOf(data.settings, game);
  const akey = acctKey(game, rsn);

  // Speler-data per game en account. We onthouden voor wie de data is, zodat je na het wisselen
  // nooit even de levels van het vorige account ziet (en LevelWatcher geen valse level-ups meldt).
  const [playerRaw, setPlayer] = useState({ data: null, error: null, loading: false, key: null });
  const loadPlayer = useCallback(() => {
    if (!rsn) { setPlayer({ data: null, error: null, loading: false, key: akey }); return; }
    setPlayer((p) => (p.key === akey ? { ...p, loading: true, error: null } : { data: null, error: null, loading: true, key: akey }));
    playerApi(game, rsn).then(
      (d) => setPlayer((p) => (p.key === akey ? { data: normalizeLevels(game, d), error: null, loading: false, key: akey } : p)),
      // Mislukt verversen: de vorige data van hetzelfde account houden, anders zijn je levels overal even leeg
      (e) => setPlayer((p) => (p.key === akey ? { ...p, error: e, loading: false } : p)),
    );
  }, [game, rsn, akey]);
  const player = useMemo(() => (playerRaw.key === akey ? playerRaw : { data: null, error: null, loading: !!rsn, key: akey }), [playerRaw, akey, rsn]);
  useEffect(() => {
    if (!ready) return;
    loadPlayer();
    const t = setInterval(loadPlayer, 5 * 60_000);
    return () => clearInterval(t);
  }, [ready, loadPlayer]);

  const levels = useMemo(() => {
    const m = {};
    for (const s of player.data?.skills || []) m[s.name] = s.level;
    return m;
  }, [player.data]);

  // Questvoortgang: sync-bron (WikiSync) als die er is, anders je handmatige lijst
  const syncQuests = player.data?.quests || null;
  const manualQuests = !syncQuests;
  // Handmatige quests per account (zonder RSN: per game)
  const qkey = rsn ? akey : game;
  const questMap = syncQuests || data.quests?.[qkey] || {};
  const questSource = syncQuests ? player.data.questSource : 'handmatig';
  const setQuest = useCallback((title, status) => {
    update('quests', (q) => {
      const cur = { ...(q?.[qkey] || {}) };
      if (status && status !== 'none') cur[title] = status; else delete cur[title];
      return { ...(q || {}), [qkey]: cur };
    });
  }, [update, qkey]);
  const setQuestsBulk = useCallback((titles, status) => {
    update('quests', (q) => {
      const cur = { ...(q?.[qkey] || {}) };
      for (const t of titles) { if (status) cur[t] = status; else delete cur[t]; }
      return { ...(q || {}), [qkey]: cur };
    });
  }, [update, qkey]);

  // Wat bij het actieve account hoort
  const settings = data.settings;
  const mineGoal = useCallback((x) => !x.owner || x.owner === acctKey(x.game, nameOf(settings, x.game)), [settings.osrsName, settings.rs3Name]);
  const goals = useMemo(() => (data.goals || []).filter(mineGoal), [data.goals, mineGoal]);
  const sessions = useMemo(() => {
    const raw = data.sessions || {};
    const mine = (h) => !h.rsn || sameName(h.rsn, nameOf(settings, h.game));
    return { ...raw, active: raw.active && mine(raw.active) ? raw.active : null, history: (raw.history || []).filter(mine) };
  }, [data.sessions, settings.osrsName, settings.rs3Name]);
  // Stappenplan-vinkjes: sleutel "osrs:naam|gids"
  const pathway = useMemo(() => {
    const out = {};
    const pre = `${akey}|`;
    for (const [k, v] of Object.entries(data.pathway || {})) if (k.startsWith(pre)) out[k.slice(pre.length)] = v;
    return out;
  }, [data.pathway, akey]);
  const setPathway = useCallback((gid, fn) => {
    update('pathway', (p) => {
      const k = `${akey}|${gid}`;
      const next = { ...(p || {}) };
      const v = fn(next[k] || {});
      if (v && Object.keys(v).length) next[k] = v; else delete next[k];
      return next;
    });
  }, [update, akey]);

  // Accounts beheren
  const accounts = useMemo(() => {
    const list = settings.accounts?.[game] || [];
    // Het actieve account staat er altijd in, ook als je de naam via een oud scherm hebt ingevuld
    if (rsn && !list.some((a) => sameName(a.name, rsn))) return [...list, { name: rsn, ...(settings.acct?.[game] || {}) }];
    return list;
  }, [settings.accounts, settings.acct, game, rsn]);
  const switchAccount = useCallback((g, name) => {
    const raw = data.sessions?.active;
    if (raw && raw.game === g && !sameName(raw.rsn, name)) {
      toast(`Er loopt nog een sessie voor ${raw.rsn}. Stop die eerst op de Sessies-pagina.`, 'warn');
      return false;
    }
    update('settings', (s) => {
      const cur = nameOf(s, g);
      let list = [...(s.accounts?.[g] || [])];
      if (cur && !list.some((a) => sameName(a.name, cur))) list.push({ name: cur });
      // Instellingen van het huidige account (members/ironman) bewaren voor we wisselen
      list = list.map((a) => (sameName(a.name, cur) ? { ...a, ...(s.acct?.[g] || {}), name: a.name } : a));
      let target = list.find((a) => sameName(a.name, name));
      if (!target) { target = { name: name.trim() }; list.push(target); }
      const { name: n, ...flags } = target;
      return { ...s, [nameKey(g)]: n, acct: { ...(s.acct || {}), [g]: flags }, accounts: { ...(s.accounts || {}), [g]: list } };
    });
    return true;
  }, [update, toast, data.sessions]);
  const removeAccount = useCallback((g, name) => {
    update('settings', (s) => {
      const list = (s.accounts?.[g] || []).filter((a) => !sameName(a.name, name));
      if (!sameName(nameOf(s, g), name)) return { ...s, accounts: { ...(s.accounts || {}), [g]: list } };
      // Het actieve account weg: door naar het volgende (of leeg)
      const nx = list[0];
      const { name: n = '', ...flags } = nx || {};
      return { ...s, [nameKey(g)]: n, acct: { ...(s.acct || {}), [g]: nx ? flags : {} }, accounts: { ...(s.accounts || {}), [g]: list } };
    });
  }, [update]);

  const pushHistory = useCallback((entry) => {
    update('history', (h) => [{ ...entry, at: Date.now() }, ...(h || []).filter((x) => !(x.title === entry.title && x.game === entry.game))].slice(0, 40));
  }, [update]);

  const value = {
    ready, ...data, goals, allGoals: data.goals || [], sessions, pathway, update, toast, toasts, dismissToast, notify,
    game, cfg, rsn, prevVisit, sinceAt: data.settings.sinceAt || null,
    setGame: (g) => withTransition(() => update('settings', (s) => ({ ...s, game: g }))),
    player, levels, loadPlayer, pushHistory,
    questMap, questSource, manualQuests, setQuest, setQuestsBulk,
    accounts, switchAccount, removeAccount, setPathway,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export const useApp = () => useContext(AppCtx);
