// RS3 achievements beoordelen: behaald (afgevinkt of via WikiSync), nu te halen of nog niet.
// quest(title) → 'done' | 'started' | 'none' | null (onbekend). gap = hoeveel levels je samen nog mist.
export function judgeAch(list, { levels = {}, quest = () => null, done = new Set(), syncedIds = null }) {
  const synced = syncedIds ? new Set(syncedIds) : null;
  const byName = new Map();
  const first = list.map((a) => {
    const isSynced = !!(synced && a.id != null && synced.has(a.id));
    return { ...a, synced: isSynced, isDone: isSynced || done.has(a.n) };
  });
  for (const a of first) byName.set(a.n, a);
  return first.map((a) => {
    let gap = 0;
    let ok = true;
    const one = (r) => {
      if (r[0] === 'o') {
        const alts = r[1].map(one);
        const good = alts.some((x) => x.ok) ? true : alts.every((x) => x.ok === false) ? false : null;
        return { t: 'o', alts, ok: good, cost: good === false ? Math.min(...alts.map((x) => x.cost || 0)) : 0 };
      }
      if (r[0] === 's') {
        const have = levels[r[1]] ?? 1;
        const good = have >= r[2];
        return { t: 's', n: r[1], l: r[2], have, ok: good, cost: good ? 0 : r[2] - have };
      }
      if (r[0] === 'q') {
        const st = quest(r[1]);
        const good = st == null ? null : r[2] ? st !== 'none' : st === 'done';
        return { t: 'q', n: r[1], partial: !!r[2], ok: good, cost: good === false ? 5 : 0 };
      }
      const other = byName.get(r[1]);
      const good = other ? other.isDone : null;
      return { t: 'a', n: r[1], ok: good, cost: good === false ? 3 : 0 };
    };
    const rq = (a.rq || []).map((r) => {
      const x = one(r);
      if (x.ok === false) { ok = false; gap += x.cost; }
      return x;
    });
    return { ...a, rq, gap, status: a.isDone ? 'done' : ok ? 'ready' : 'locked' };
  });
}
