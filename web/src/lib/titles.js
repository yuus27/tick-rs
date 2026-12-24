// Titles (RS3): welke title krijg je van welke quest, en welke heb je al. Puur rekenwerk.
// Varianten van dezelfde title (man, vrouw, neutraal) tellen één keer.
const VARIANT = { Duchess: 'Duke', Dux: 'Duke' };

export function sortTitles(titles, { questStatus = () => null, manual = [], proven = null, missing = null }) {
  const has = new Set(manual);
  const key = (t) => `${t.n}|${t.how}`;
  const list = (titles || []).map((t) => ({ ...t, key: key(t), own: has.has(key(t)) || !!proven?.has(key(t)) || (!!t.q && questStatus(t.q) === 'done') }));
  const own = list.filter((t) => t.own);
  // Per open quest de titles die je ermee haalt. Eerst wat je nu kunt doen, dan waar het minst voor mist.
  const by = new Map();
  for (const t of list) if (t.q && !t.own) by.set(t.q, [...(by.get(t.q) || []), t]);
  const gap = (m) => (m ? m.quests.length * 8 + m.levels.reduce((a, [, l, h]) => a + l - h, 0) + (m.qp ? 10 : 0) : 1e6);
  const quests = [...by].map(([q, ts]) => { const miss = missing?.[q] || null; return { q, ts, miss, ready: miss ? gap(miss) === 0 : null }; })
    .sort((a, b) => gap(a.miss) - gap(b.miss) || b.ts.length - a.ts.length);
  // De varianten (Duke, Duchess, Dux) samen als één title
  const seen = new Set();
  const wall = [...own].sort((a, b) => !!VARIANT[a.n] - !!VARIANT[b.n]).filter((t) => { const k = t.q && VARIANT[t.n] ? `${VARIANT[t.n]}|${t.how}` : t.key; if (seen.has(k)) return false; seen.add(k); return true; });
  return { list, own, quests, wall, count: wall.length };
}

// "Speler the Red" of "Don Speler"; na een streepje geen spatie, en soms een komma ("Speler, the World Guardian")
export function titleParts(t) {
  if (t.pre) return { before: t.n, gap: /-$/.test(t.n) ? '' : ' ', after: '' };
  return { before: '', gap: t.co ? ', ' : ' ', after: t.n };
}

// Wat er nog mist voor een quest, in één zin
export function missText(r) {
  if (r.ready) return 'Je kunt deze quest nu doen';
  if (!r.miss) return 'Controleer zelf of je deze quest kunt doen';
  const l = [...r.miss.levels.map(([s, n]) => `${s} ${n}`), ...r.miss.quests, ...(r.miss.qp ? [`${r.miss.qp} quest points`] : [])];
  return `Je mist nog ${l.slice(0, 2).join(' en ')}${l.length > 2 ? ` en ${l.length - 2} meer` : ''}`;
}

// Waar komt een title vandaan? Kort, zonder "completed" en andere wiki-taal
export const titleFrom = (t) => String(t.how || t.src || '').replace(/ (?:partially )?completed$/, '').trim() || 'RuneScape';
// In vijf herkenbare groepen
const GROUPS = [['Quests', /^Quest/], ['Bosses en skills', /^Gameplay/], ['Minigames', /^Minigames/], ['Feestdagen', /^Holiday/], ['Winkel en overig', /./]];
export function titleGroups(list) {
  const out = GROUPS.map(([name]) => ({ name, list: [] }));
  for (const t of list) out[Math.max(0, GROUPS.findIndex(([, re]) => re.test(t.src || 'overig')))].list.push(t);
  return out.filter((g) => g.list.length);
}
