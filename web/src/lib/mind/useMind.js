// Het brein voor het actieve RS3-account: haalt alle kennis van tick. bij elkaar en houdt het gesprek vast zolang de app open is.
import { useMemo } from 'react';
import { useApp, acctKey } from '../store.jsx';
import { useAsync, getJSON } from '../api.js';
import { useBrain } from '../useBrain.js';
import { rs3Data, gePrice } from '../rs3cost.js';
import { questStatus } from '../wiki.js';
import { mapPoints, teleportsOf } from '../map.js';
import { gpOf } from '../realprofit.js';
import { wealthNow } from '../wealth.js';
import { useLodes } from '../useLodes.js';
import { mindOf } from './talk.js';
import { norm } from './know.js';

let last = null; // { sig, mind }: opnieuw naar de pagina gaan rekent niet alles over
const soft = (p, key, empty) => p.then((x) => x[key] || empty).catch(() => empty);
const loadAll = async () => {
  const [gear, prep, recipes, ach, titles, arch, dis, clues, training, points, teles] = await Promise.all([rs3Data('gear').catch(() => null), soft(rs3Data('prep'), 'bosses', {}), soft(rs3Data('recipes'), 'recipes', []), soft(rs3Data('ach'), 'achievements', []), soft(rs3Data('titles'), 'titles', []), rs3Data('arch').catch(() => null), soft(rs3Data('disassembly'), 'items', []), soft(rs3Data('clues'), 'clues', []), getJSON('/api/rs3/training', 30 * 60e3).catch(() => null), soft(mapPoints('rs3'), 'points', []), soft(teleportsOf('rs3'), 'teleports', [])]);
  return { gear, prep, recipes, ach, titles, arch, dis, clues, training, points, teles };
};
export function useMind(on = true) {
  const { game, rsn, player, levels, questMap, goals, settings, rs3log, wealth, journal, gear: gearCfg } = useApp(), go = on && game === 'rs3' && !!rsn, B = useBrain(go), owner = acctKey('rs3', rsn), log = rs3log?.[owner];
  const all = useAsync(loadAll, [go], { enabled: go }), book = B.bosses.book?.data, ready = go && B.ready && !B.busy && !!all.data && (!!book || !!B.bosses.book?.error) && !!B.questData.data;
  const { mine: lodes } = useLodes();
  const mind = useMemo(() => {
    // Tijdens het verversen blijft het vorige brein van dit account staan: anders valt het gesprek halverwege weg
    if (!ready) return go && last?.owner === owner ? last.mind : null;
    const p = player.data, sk = (p?.skills || []).filter((s) => s.name !== 'Overall'), mine = (goals || []).filter((g) => (g.game || 'rs3') === 'rs3' && !g.doneAt), w = wealth?.[owner];
    const sig = JSON.stringify([owner, sk.map((s) => s.xp), questMap, mine.map((g) => [g.type, g.title, g.skill, g.level, g.targetXp, g.amount, g.name, g.steps]), log?.own, log?.necroCrafted, log?.bosses, log?.achDone, lodes, p?.achIds?.length, B.cash, B.nextBoss?.x.b.key, B.brain?.order.map((x) => x.id), gearCfg?.rs3]);
    if (last?.sig === sig) return last.mind;
    const now = w && book ? wealthNow(w, journal, 'rs3', owner, settings, book) : null, hold = new Map((w?.holdings || []).filter((h) => h.name).map((h) => [norm(h.name), h.qty || 1]));
    const m = mindOf({ ...all.data, quests: B.questData.data.quests, bosses: B.bosses.data.data?.bosses || {}, priced: Object.values(book?.byName || {}).map((x) => x.name).filter(Boolean) }, {
      levels: levels || {}, xp: Object.fromEntries(sk.map((s) => [s.name, s.xp])), qp: p?.questPoints ?? 0, combat: p?.combat || null, status: (n) => questStatus(questMap, n), cash: B.cash, worth: now, hold, iron: settings.acct?.rs3?.iron ?? p?.ironman ?? false,
      owned: new Set([...(log?.own || []), ...(log?.necroCrafted || [])]), list: B.bosses.plan?.list || [], goals: mine, gearCfg: gearCfg?.rs3, next: B.nextBoss?.x.b.key, order: B.brain?.order, route: (B.plan?.route || []).filter((q) => q.now).map((q) => q.n),
      methods: B.money.map((x) => ({ name: x.name, gp: gpOf(x), skill: x.missReq?.[0]?.skill || x.category || null })).filter((x) => x.gp > 0), achDone: p?.achIds?.length ? new Set(p.achIds) : null, achIds: p?.achIds?.length ? p.achIds : null, achNames: log?.achDone || [], lodes,
    }, (n) => (/^coins$/i.test(n) ? 1 : gePrice(book, n)));
    last = { sig, owner, mind: m }; return m;
  }, [ready, go, owner, player.data, levels, questMap, goals, log, wealth, B, all.data, lodes]); // eslint-disable-line react-hooks/exhaustive-deps
  return { mind, ready: !!mind, error: B.questData.error || (player.error && !player.data ? player.error : null) };
}
