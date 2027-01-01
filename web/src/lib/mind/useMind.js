// Het brein voor het actieve account: haalt alle kennis van tick. bij elkaar en houdt het gesprek vast zolang de app open is.
import { curGame, skillMax } from '../games.js';
import { useEffect, useMemo } from 'react';
import { useApp, acctKey } from '../store.jsx';
import { useAsync, getJSON } from '../api.js';
import { useBrain } from '../useBrain.js';
import { rs3Data, gameData, gePrice } from '../rs3cost.js';
import { questStatus } from '../wiki.js';
import { mapPoints, teleportsOf } from '../map.js';
import { gpOf } from '../realprofit.js';
import { useLodes } from '../useLodes.js';
import { useBars } from '../useBars.js';
import { askBar, readyBar } from '../barcalc.js';
import { STYLES } from '../../../../server/shared/actionbars.js';
import { loadHistory, detect } from '../radar.js';
import { buildItems } from '../market.js';
import { gainBetween, timeline, compare, records } from '../progress.js';
import { wealthNow, growth, flipStats } from '../wealth.js';
import { flipDone, flipProfit } from '../flips.js';
import { pastEvents } from '../pastlog.js';
import { xpMap } from '../xptrack.js';
import { wrapped } from '../wrapped.js';
import { readLog } from '../logbook.js';
import { MASTERS } from './more.js';
import { mindOf } from './talk.js';
import { norm } from './know.js';

const now = { app: null }; // wat elk moment verandert: het brein kijkt hier pas als je iets vraagt
let last = null; // { sig, mind }: opnieuw naar de pagina gaan rekent niet alles over
const soft = (p, key, empty) => p.then((x) => x[key] || empty).catch(() => empty);
// OSRS heeft geen gear-dataset, titles, Archaeology of Invention; wel Combat Achievements
const loadOld = async () => {
  const get = (n) => gameData(n, 'osrs'), [prep, recipes, clues, combat, training, points, teles] = await Promise.all([get('prep').catch(() => ({})), soft(get('recipes'), 'recipes', []), soft(get('clues'), 'clues', []), soft(get('combat'), 'tasks', []), getJSON('/api/osrs/training', 30 * 60e3).catch(() => null), soft(mapPoints('osrs'), 'points', []), soft(teleportsOf('osrs'), 'teleports', [])]);
  return { gear: null, prep: prep.bosses || {}, reqs: prep.reqs || {}, recipes, ach: [], titles: [], arch: null, dis: [], clues, combat, training, points, teles, slayer: null, patches: await soft(get('updates'), 'updates', []) };
};
const loadAll = async () => {
  if (curGame() === 'osrs') return loadOld();
  const [gear, prep, recipes, ach, titles, arch, dis, clues, training, points, teles] = await Promise.all([rs3Data('gear').catch(() => null), soft(rs3Data('prep'), 'bosses', {}), soft(rs3Data('recipes'), 'recipes', []), soft(rs3Data('ach'), 'achievements', []), soft(rs3Data('titles'), 'titles', []), rs3Data('arch').catch(() => null), soft(rs3Data('disassembly'), 'items', []), soft(rs3Data('clues'), 'clues', []), getJSON('/api/rs3/training', 30 * 60e3).catch(() => null), soft(mapPoints(curGame()), 'points', []), soft(teleportsOf(curGame()), 'teleports', [])]);
  // De takenlijsten van de Slayer masters mogen later binnenkomen: daar hoeft het brein niet op te wachten
  const slayer = {}; Promise.all(MASTERS.map(([n]) => getJSON(`/api/rs3/slayer/${n}`, 6 * 3600e3).then((x) => { if (x?.tasks?.length) slayer[n] = x.tasks; }).catch(() => null)));
  const patches = await soft(rs3Data('updates'), 'updates', []);
  return { gear, prep, recipes, ach, titles, arch, dis, clues, training, points, teles, slayer, patches };
};
// De GE van de laatste 24 uur: op de achtergrond, en hooguit eens per tien minuten
let ge = { at: 0, data: null };
const loadGe = () => { if (Date.now() - ge.at < 6e5) return; ge = { at: Date.now(), data: ge.data }; loadHistory(curGame()).then((d) => { ge = { at: Date.now(), data: d }; }, () => { ge = { at: 0, data: ge.data }; }); };
const line = () => { const a = now.app; return timeline(a.xphist, curGame(), a.rsn, a.skills, Date.now(), a.log); }, group = (s, g) => ({ ...now.app.barMe[s], ...(g ? { group: true } : {}) });
const APP = {
  barMe: (s) => now.app.barMe[s], barOf: (s, g) => readyBar(s, group(s, g)), book: () => now.app.book, house: () => now.app.house, arch: () => now.app.arch, titles: () => now.app.titles, updates: () => now.app.patches,
  sessions: () => now.app.sessions, active: () => now.app.active, compare: (kind) => compare(kind, { tl: line(), game: curGame(), log: now.app.log, sessions: now.app.sessions }), records: () => records(line()), log: () => readLog(now.app.log || []),
  past: () => { const a = now.app, h = a.xphist?.[a.owner]; return pastEvents({ log: readLog(a.log || []), raw: a.log, sessions: a.sessions, seen: a.seen, snaps: [...(h?.daily || []), ...(h?.hourly || []), ...(a.skills.length ? [{ t: Date.now(), xp: xpMap(a.skills) }] : [])], cap: (s) => skillMax(curGame(), s) }); },
  goalsDone: () => now.app.done, flipList: () => (now.app.journal || []).filter((j) => j.game === curGame() && flipDone(j)).map((j) => ({ name: j.name || '?', t: j.at || 0, qty: j.qty || 1, profit: flipProfit(curGame(), j, now.app.settings) })).sort((a, b) => b.t - a.t),
  gain: (a, b) => gainBetween(line(), a, b), market: () => (ge.data ? { alerts: detect(curGame(), ge.data, 5e6, now.app.settings), items: buildItems(curGame(), ge.data.mapping, ge.data.latest, ge.data.hours[0], now.app.settings) } : null),
  growth: (days) => (now.app.worth ? growth(now.app.w, now.app.worth, now.app.journal, curGame(), now.app.owner, now.app.settings, days) : null), flips: () => flipStats(now.app.journal, curGame(), now.app.settings),
  wrapped: () => { const l = now.app.sessions, y = new Date().getFullYear(), W = wrapped(l, y); if (!W) return null; const m = l.filter((x) => new Date(x.start).getFullYear() === y), sk = {}; for (const x of m) for (const z of x.skills || []) sk[z.skill] = (sk[z.skill] || 0) + (z.xp || 0); const top = Object.entries(sk).sort((a, b) => b[1] - a[1])[0]; return { xp: m.reduce((a, x) => a + (x.xp || 0), 0), n: m.length, hours: m.reduce((a, x) => a + (x.end - x.start), 0) / 36e5, top: top ? { skill: top[0], xp: top[1] } : null }; },
  kills: () => { const o = {}; for (const e of readLog(now.app.log || [])) if (e.k === 'kill' && e.boss) o[e.boss] = (o[e.boss] || 0) + (e.n || 1); return o; },
  get taxPct() { return now.app?.settings?.rs3TaxPct ?? 2; },
};
export function useMind(on = true) {
  const { game, rsn, player, levels, questMap, goals, settings, rs3log, wealth, journal, gear: gearCfg, xphist, advlog, sessions, house, bars: barCfg, seen } = useApp(), go = on && !!game && !!rsn, old = game === 'osrs', B = useBrain(go), owner = acctKey(curGame(), rsn), log = rs3log?.[owner];
  const all = useAsync(loadAll, [go, game], { enabled: go }), book = B.bosses.book?.data, ready = go && B.ready && !B.busy && !!all.data && (!!book || !!B.bosses.book?.error) && !!B.questData.data;
  const { mine: lodes } = useLodes();
  // Je action bars per style, met jouw eigen keuzes; de werker rekent ze alvast uit
  const B0 = useBars(null, 'Necromancy').me, B1 = useBars(null, 'Melee').me, B2 = useBars(null, 'Ranged').me, B3 = useBars(null, 'Magic').me, barMe = { Necromancy: B0, Melee: B1, Ranged: B2, Magic: B3 };
  useEffect(() => { if (ready && !old) for (const s of STYLES) { askBar(s, barMe[s]); askBar(s, { ...barMe[s], group: true }); } }, [ready, B0, B1, B2, B3]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!ready) return undefined; const t = setTimeout(loadGe, 2500); return () => clearTimeout(t); }, [ready]);
  const worthNow = useMemo(() => (wealth?.[owner] && book ? wealthNow(wealth[owner], journal, curGame(), owner, settings, book) : null), [wealth, book, journal, owner, settings]);
  now.app = { owner, barMe, book, house: house?.[owner], sessions: (sessions?.history || []).filter((x) => x.game === game), active: sessions?.active?.game === game ? sessions.active : null, log: Array.isArray(advlog?.[owner]) ? advlog[owner] : null, xphist, rsn, skills: player.data?.skills || [], seen: seen?.[owner], done: (goals || []).filter((g) => (g.game || curGame()) === game && g.doneAt && (!g.owner || g.owner === owner)), w: wealth?.[owner], worth: worthNow, journal, settings, patches: all.data?.patches, arch: log?.arch, titles: log?.titles };
  const mind = useMemo(() => {
    // Tijdens het verversen blijft het vorige brein van dit account staan: anders valt het gesprek halverwege weg
    if (!ready) return go && last?.owner === owner ? last.mind : null;
    const p = player.data, sk = (p?.skills || []).filter((s) => s.name !== 'Overall'), mine = (goals || []).filter((g) => (g.game || curGame()) === game && !g.doneAt), w = wealth?.[owner];
    const sig = JSON.stringify([owner, sk.map((s) => s.xp), questMap, mine.map((g) => [g.type, g.title, g.skill, g.level, g.targetXp, g.amount, g.name, g.steps]), log?.own, log?.necroCrafted, log?.bosses, log?.achDone, log?.ca, p?.combatTasks?.length, lodes, p?.achIds?.length, B.cash, barCfg?.[owner], house?.[owner], B.nextBoss?.x.b.key, B.brain?.order.map((x) => x.id), gearCfg?.rs3]);
    if (last?.sig === sig) return last.mind;
    const hold = new Map((w?.holdings || []).filter((h) => h.name).map((h) => [norm(h.name), h.qty || 1]));
    const m = mindOf({ ...all.data, quests: B.questData.data.quests, bosses: B.bosses.data.data?.bosses || {}, priced: Object.values(book?.byName || {}).map((x) => x.name).filter(Boolean) }, {
      levels: levels || {}, xp: Object.fromEntries(sk.map((s) => [s.name, s.xp])), questsKnown: !!questMap && Object.keys(questMap).length > 0, qp: p?.questPoints ?? 0, combat: p?.combat || null, status: (n) => questStatus(questMap, n), cash: B.cash, worth: worthNow, hold, iron: settings.acct?.[game]?.iron ?? p?.ironman ?? false,
      owned: new Set([...(log?.own || []), ...(log?.necroCrafted || [])]), list: B.bosses.plan?.list || [], goals: mine, gearCfg: gearCfg?.rs3, next: B.nextBoss?.x.b.key, order: B.brain?.order, route: (B.plan?.route || []).filter((q) => q.now).map((q) => q.n),
      methods: B.money.map((x) => ({ name: x.name, gp: gpOf(x), skill: x.missReq?.[0]?.skill || x.category || null })).filter((x) => x.gp > 0), achDone: p?.achIds?.length ? new Set(p.achIds) : null, achIds: p?.achIds?.length ? p.achIds : null, achNames: log?.achDone || [], lodes: old ? null : lodes, app: APP, diaries: p?.diaries || null, caDone: new Set([...(p?.combatTasks || []), ...(log?.ca || [])].map(Number)),
    }, (n) => (/^coins$/i.test(n) ? 1 : gePrice(book, n)));
    last = { sig, owner, mind: m }; return m;
  }, [ready, go, owner, player.data, levels, questMap, goals, log, wealth, B, all.data, lodes]); // eslint-disable-line react-hooks/exhaustive-deps
  return { mind, ready: !!mind, error: B.questData.error || (player.error && !player.data ? player.error : null) };
}
