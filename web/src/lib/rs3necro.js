// Necromancy-uitrusting van Kili (RS3): per lijn en tier wat je nodig hebt om het te maken, te upgraden en te dragen.
//   Deathwarden = tank-robes (tier 10–90), Deathdealer = power-robes (tier 70–90), Death Skull = de wapens
//   (Death guard en Skull lantern). De stukken zelf komen uit de gear-dataset van de wiki (namen "… (tier N)").
// Upgraden ontgrendel je bij Kili: tier 20 met de quest Kili Row, tier 30–60 met Kili's Knowledge I–IV,
// tier 70–90 met Kili's Knowledge V–VII (tank voor Deathwarden, "(power)" voor Deathdealer) plus de quest
// The Spirit of War. Een Necromancy-wapen of -robe kun je pas gebruiken als je dat stuk één keer zelf gemaakt hebt;
// dat weet tick. niet uit zichzelf, dus je vinkt het aan ("zelf gemaakt").
// Puur rekenwerk (geen React), zodat het los te testen is.

export const NECRO_LINES = {
  warden: { label: 'Deathwarden', sub: 'tank-robes', re: /^Deathwarden (.+?) \(tier (\d+)\)$/ },
  dealer: { label: 'Deathdealer', sub: 'power-robes', re: /^Deathdealer (.+?) \(tier (\d+)\)$/ },
  skull: { label: 'Death Skull', sub: 'wapens', re: /^(Death guard|Skull lantern) \(tier (\d+)\)$/ },
};
export const NECRO_LINE_KEYS = Object.keys(NECRO_LINES);

const ROMAN = { 30: 'I', 40: 'II', 50: 'III', 60: 'IV', 70: 'V', 80: 'VI', 90: 'VII' };
export const SPIRIT_OF_WAR = 'The Spirit of War';
export const KILI_ROW = 'Kili Row';

// Wat ontgrendelt het upgraden naar deze tier? { quests: [...], tasks: [...] } (tasks: één van de lijst is genoeg)
export function unlockOf(line, tier) {
  if (tier <= 10) return { quests: [], tasks: [] };
  if (tier === 20) return { quests: [KILI_ROW], tasks: [] };
  const r = ROMAN[tier];
  if (!r) return { quests: [], tasks: [] };
  if (tier <= 60) return { quests: [], tasks: [`Kili's Knowledge ${r}`] };
  const tank = `Kili's Knowledge ${r}`;
  const power = `Kili's Knowledge ${r} (power)`;
  return { quests: [SPIRIT_OF_WAR], tasks: line === 'warden' ? [tank] : line === 'dealer' ? [power] : [tank, power] };
}

// Welke lijn en tier is dit item? null als het geen Kili-uitrusting is
export function necroPiece(name) {
  for (const [line, L] of Object.entries(NECRO_LINES)) {
    const m = String(name || '').match(L.re);
    if (m) return { line, piece: m[1], tier: Number(m[2]) };
  }
  return null;
}

// Grondstoffen voor een upgrade: het vorige stuk uit dezelfde lijn telt niet mee (dat heb je al)
function upgradeCost(rec, cost, prevName) {
  if (!rec) return null;
  const m = (rec.m || []).filter(([n]) => n !== prevName && !necroPiece(n));
  const r = cost({ ...rec, m });
  return { cost: r.missing.length === m.length && m.length ? null : r.cost / (rec.oq || 1), missing: r.missing, materials: m, skills: rec.sk || [], facility: rec.f || null };
}

// Het hele overzicht. d = gear-dataset ({ items, make }); price(name) → GE-prijs of null; cost(recept) → { cost, missing };
// questDone(title) → true/false/null; taskDone(naam) → true/false/null; crafted = Set van stuknamen die je zelf gemaakt hebt.
export function necroOverview(d, { levels = {}, questDone = () => null, taskDone = () => null, crafted = new Set(), price = () => null, cost = () => ({ cost: 0, missing: [] }) } = {}) {
  const lv = (s) => levels[s] ?? 1;
  const byLine = {};
  for (const it of d?.items || []) {
    const p = necroPiece(it.n);
    if (!p) continue;
    ((byLine[p.line] ||= {})[p.tier] ||= []).push({ ...p, it });
  }
  const lines = {};
  for (const line of NECRO_LINE_KEYS) {
    const tiers = Object.keys(byLine[line] || {}).map(Number).sort((a, b) => a - b);
    const rows = tiers.map((tier) => {
      const un = unlockOf(line, tier);
      const quests = un.quests.map((q) => ({ n: q, done: questDone(q) }));
      const tasks = un.tasks.map((t) => ({ n: t, done: taskDone(t) }));
      const taskOk = !tasks.length ? true : tasks.some((t) => t.done === true) ? true : tasks.every((t) => t.done === false) ? false : null;
      const questOk = quests.every((q) => q.done === true) ? true : quests.some((q) => q.done === false) ? false : null;
      const pieces = byLine[line][tier].sort((a, b) => a.piece.localeCompare(b.piece)).map(({ piece, it }) => {
        const wear = (it.r?.length ? it.r : [['Necromancy', tier]]).map(([skill, level]) => ({ skill, level, have: lv(skill) }));
        const rec = (d.make?.[it.n] || [])[0] || null;
        const prev = (byLine[line][tiers[tiers.indexOf(tier) - 1]] || []).find((x) => x.piece === piece)?.it.n || null;
        const up = upgradeCost(rec, cost, prev);
        const craftSkills = (rec?.sk || []).map(([skill, level]) => ({ skill, level, have: lv(skill) }));
        return {
          n: it.n, piece, tier, tradeable: !!it.tr, price: it.tr ? price(it.n) : null,
          wear, wearOk: wear.every((r) => r.have >= r.level),
          crafted: crafted.has(it.n), prev,
          craft: rec ? { skills: craftSkills, ok: craftSkills.every((r) => r.have >= r.level), cost: up?.cost ?? null, missingPrices: up?.missing || [], materials: up?.materials || [], facility: up?.facility } : null,
        };
      });
      const wearOk = pieces.every((p) => p.wearOk);
      const craftOk = pieces.every((p) => !p.craft || p.craft.ok);
      const craftedAll = pieces.every((p) => p.crafted);
      const unlockOk = taskOk === false || questOk === false ? false : taskOk === true && questOk === true ? true : null;
      const missing = [];
      for (const p of pieces) for (const r of p.wear) if (r.have < r.level && !missing.some((m) => m.kind === 'level' && m.skill === r.skill && m.level >= r.level)) missing.push({ kind: 'level', skill: r.skill, level: r.level, have: r.have, why: 'dragen' });
      for (const p of pieces) for (const r of p.craft?.skills || []) if (r.have < r.level && !missing.some((m) => m.skill === r.skill && m.level >= r.level)) missing.push({ kind: 'level', skill: r.skill, level: r.level, have: r.have, why: 'maken' });
      for (const q of quests) if (q.done !== true) missing.push({ kind: 'quest', n: q.n, unknown: q.done == null });
      if (taskOk !== true) missing.push({ kind: 'task', alts: tasks.map((t) => t.n), unknown: taskOk == null });
      const sum = (f) => { let s = 0; for (const p of pieces) { const v = f(p); if (v == null) return null; s += v; } return s; };
      // klaar = gemaakt en draagbaar; maken = alles gehaald; controleren = levels oké, maar een Kili-taak of quest
      // kan tick. niet zien (vink hem af); nog-niet = er mist echt iets
      const status = craftedAll && wearOk ? 'klaar' : !wearOk || !craftOk || unlockOk === false ? 'nog-niet' : unlockOk === true ? 'maken' : 'controleren';
      return {
        tier, pieces, quests, tasks, unlockOk, wearOk, craftOk, craftedAll, status, missing,
        upgradeCost: sum((p) => (p.craft ? p.craft.cost : null)),
        buyCost: sum((p) => p.price),
      };
    });
    // Nu: de hoogste tier die je helemaal zelf gemaakt hebt en kunt dragen. Volgende: de eerste tier daarboven.
    const now = [...rows].reverse().find((r) => r.status === 'klaar') || null;
    const next = rows.find((r) => r.tier > (now?.tier ?? 0)) || null;
    lines[line] = { line, ...NECRO_LINES[line], re: undefined, rows, now, next };
  }
  return lines;
}

// Een korte uitleg van wat er nog moet, voor de "Volgende stap"-kaart en de AI
export function missingText(m) {
  if (m.kind === 'level') return `${m.level} ${m.skill} om ${m.why === 'maken' ? 'het te maken' : 'het te dragen'} (jij ${m.have})`;
  if (m.kind === 'quest') return `quest ${m.n}${m.unknown ? ' (status onbekend)' : ''}`;
  if (m.kind === 'task') return `${m.alts.join(' of ')}${m.unknown ? ' (vink af als je hem hebt)' : ''} bij Kili`;
  return '';
}
