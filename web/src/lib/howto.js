// "Hoe kom ik hier?": de snelste teleports naar een plek, op basis van wat jij hebt vrijgespeeld.
// Puur rekenwerk (geen React), zodat het los te testen is.
//
// Tijd = de teleport zelf (casten, wrijven, ring kiezen) + lopen vanaf de landingsplek.
// Lopen: rennen gaat 2 tegels per game-tick (0,6 s), dus 0,3 s per tegel; ×1,25 omdat je zelden recht kunt lopen.
// Afstand in tegels: max(|dx|, |dy|), want schuin lopen kost evenveel als recht.
// Ondergronds (y ≥ 6400) ligt in de game ongeveer 6400 tegels "boven" de plek aan de oppervlakte.

const UNDER = 6400;
export const SEC_PER_TILE = 0.3 * 1.25;

const surfaceY = (y) => (y >= UNDER ? y - UNDER : y);
export function tiles(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(surfaceY(a.y) - surfaceY(b.y)));
}

// Controleer de eisen van een teleport tegen jouw account.
// levels: { Magic: 55, ... }  ·  questOf(title) → 'done' | 'started' | 'none' | null (onbekend)
// lodestones: Set met de id's van je vrijgespeelde RS3-lodestones (null = niet ingevuld, dan tellen ze allemaal)
export function checkReq(t, { levels = {}, questOf = () => null, lodestones = null } = {}) {
  const req = t.req || {};
  const missing = [];
  let unknown = false;
  if (t.kind === 'lodestone' && lodestones && !lodestones.has(t.id)) missing.push({ type: 'lode' });
  for (const s of req.skills || []) {
    const have = levels[s.skill];
    if (have == null) unknown = true;
    else if (have < s.level) missing.push({ type: 'skill', skill: s.skill, level: s.level, have });
  }
  for (const q of req.quests || []) {
    const st = questOf(q);
    if (st == null) unknown = true;
    else if (req.started ? st === 'none' : st !== 'done') missing.push({ type: 'quest', quest: q, started: !!req.started });
  }
  if (missing.length) return { status: 'locked', missing };
  if (req.item) return { status: 'item', item: req.item };
  return { status: unknown ? 'unknown' : 'ok', missing: [] };
}

export function missingText(m) {
  return m.map((x) => (x.type === 'lode' ? 'deze lodestone activeren' : x.type === 'skill' ? `${x.level} ${x.skill} (jij: ${x.have})` : x.started ? `${x.quest} gestart` : x.quest)).join(', ');
}

// Beste opties: eerst wat je kunt gebruiken, daarna maximaal twee snellere die je nog mist.
export function howToGet(target, teleports, ctx, { limit = 4 } = {}) {
  if (!target || !Array.isArray(teleports)) return { options: [], locked: [] };
  // Gebied: oppervlakte (y < 4200), aparte gebieden zoals instances (4200–6400) en ondergronds (≥ 6400).
  // Een teleport naar een grot of instance brengt je niet naar een plek aan de oppervlakte.
  const area = (y) => (y >= UNDER ? 'under' : y >= 4200 ? 'apart' : 'surface');
  const tArea = area(target.y);
  const underground = tArea === 'under';
  const rows = teleports
    .filter((t) => t.y < 12800)
    .filter((t) => { const a = area(t.y); return a === tArea || (tArea === 'under' && a === 'surface'); })
    .map((t) => {
      const dist = tiles(t, target);
      const tUnder = t.y >= UNDER;
      const walk = dist * SEC_PER_TILE;
      return { t, dist, secs: Math.round((t.cast || 3) + walk), check: checkReq(t, ctx), entrance: underground && !tUnder };
    })
    .filter((r) => r.dist <= 900)
    .sort((a, b) => a.secs - b.secs);
  const usable = rows.filter((r) => r.check.status !== 'locked');
  const options = usable.slice(0, limit);
  // Vergelijk met de snelste optie die zeker werkt (een voorwerp heb je misschien niet bij je)
  const best = (usable.find((r) => r.check.status === 'ok') || options[0])?.secs ?? Infinity;
  const locked = rows.filter((r) => r.check.status === 'locked' && r.secs < best).slice(0, 2);
  return { options, locked };
}

export const fmtSecs = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}u ${Math.round((s % 3600) / 60)}m` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
