// RS3 Archaeology: restauratie-kosten, beste hotspots en collecties (gedeeld door de pagina en de AI-koppeling).
const DAMAGED = / \(damaged\)$/;

// Restauratie-recepten: artefact (damaged) + materialen → artefact. cost(recipe) → { cost, missing }
export function restoreMap(recipes, cost) {
  const out = {};
  for (const r of recipes || []) {
    const s = (r.sk || []).find((x) => x[0] === 'Archaeology');
    if (!s || !(r.m || []).some(([n]) => DAMAGED.test(n))) continue;
    const mats = r.m.filter(([n]) => !DAMAGED.test(n));
    const c = cost({ m: mats });
    out[r.o] = { o: r.o, l: s[1], x: s[2], mats, cost: c.cost, missing: c.missing };
  }
  return out;
}

export const bestHotspots = (hotspots, lvl, onlyMine = true, n = 10) => (hotspots || []).filter((h) => !onlyMine || h.l <= lvl).sort((a, b) => b.x - a.x || b.l - a.l).slice(0, n);

export const restoreList = (restore, lvl, onlyMine = true, n = 12) => Object.values(restore || {}).filter((r) => !onlyMine || r.l <= lvl).map((r) => ({ ...r, per: r.x > 0 ? r.cost / r.x : null })).sort((a, b) => b.x - a.x).slice(0, n);

// Collecties met wat je nog mist (have = Set met artefacten die je hebt) en wat dat kost om te restaureren
export function collectionsFor(collections, have, restore, lvl) {
  return (collections || []).filter((c) => c.a.length).map((c) => {
    const missing = c.a.filter((a) => !have.has(a));
    const cost = missing.reduce((s, a) => s + (restore?.[a]?.cost || 0), 0);
    return { ...c, missing, cost, done: !missing.length, reach: c.l <= lvl };
  }).sort((a, b) => Number(a.done) - Number(b.done) || Number(b.reach) - Number(a.reach) || a.missing.length - b.missing.length || a.l - b.l);
}
