import { useEffect, useMemo } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { usePriceBook } from '../lib/pricebook.js';
import { wealthNow } from '../lib/wealth.js';
import { questStatus } from '../lib/wiki.js';
import { goalLabel } from '../lib/xptrack.js';
import { short } from '../lib/format.js';
import { newlyReached, markDone } from '../lib/goals.js';
import { href } from '../lib/router.js';

const nameOf = (g) => (g.type === 'skill' ? goalLabel(g) : g.type === 'gp' ? `${short(g.amount)} vermogen` : g.type === 'item' ? `Koop ${g.name}` : g.title);

// Vinkt doelen af zodra je ze gehaald hebt (skill, quest, GP, item en plannen), onthoudt de datum (voor Progressie)
// en meldt het: een toast "Doel behaald" en een regel in de bel.
export default function GoalWatcher() {
  const { player, game, rsn, goals, questMap, wealth, journal, settings, update, notify, toast } = useApp();
  const owner = rsn ? acctKey(game, rsn) : null;
  const open = useMemo(() => (Array.isArray(goals) ? goals.filter((g) => g.game === game && !g.doneAt) : []), [goals, game]);
  const needGp = open.some((g) => g.type === 'gp' || g.type === 'item');
  const w = owner ? wealth?.[owner] : null;
  const book = usePriceBook(needGp && w?.cash != null ? game : null);
  const wnow = useMemo(() => (needGp && w?.cash != null && book.data ? wealthNow(w, journal, game, owner, settings, book.data) : null), [needGp, w, book.data, journal, game, owner, settings]);

  useEffect(() => {
    if (!rsn || !open.length) return;
    const skills = player.data?.skills || [];
    const ctx = {
      game, owner,
      xpOf: Object.fromEntries(skills.map((s) => [s.name, s.xp])),
      levels: Object.fromEntries(skills.map((s) => [s.name, s.level])),
      questStatus: (t) => questStatus(questMap, t),
      wealth: wnow ? { total: wnow.total, cashNow: wnow.cashNow } : null,
      priceOf: (id) => book.data?.byId?.[id]?.buy ?? book.data?.byId?.[id]?.price ?? null,
    };
    // Zonder spelerdata geen skill-doelen beoordelen (anders lijkt alles "niet gehaald", maar ook niets "gehaald")
    const hit = newlyReached(open, ctx).filter((g) => skills.length || g.type === 'gp' || g.type === 'item');
    if (!hit.length) return;
    const now = Date.now();
    const ids = hit.map((g) => g.id);
    update('goals', (list) => markDone(list, ids, now));
    for (const g of hit) {
      notify({ key: `goal:${g.id}`, kind: 'goal', game, title: `Doel gehaald: ${nameOf(g)}`, href: href('goals') });
      toast(`Doel behaald: ${nameOf(g)}`, { kind: 'milestone', eyebrow: 'Doel behaald', sub: 'Je vindt het onder Behaald op de Doelen-pagina.', ms: 6000 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.data, game, rsn, open.length, questMap, wnow?.total, wnow?.cashNow, book.data]);

  return null;
}
