// Doelen: wanneer is een doel gehaald, afvinken en heropenen, en doelen met een plan (een afvinkbare checklist).
// Puur rekenwerk (geen React), gedeeld door de Doelen-pagina, de watcher en de tests.
//
// Soorten: skill (level of XP), quest, gp (vermogen), item (een GE-item kunnen kopen) en plan (een eigen doel met
// stappen, bv. "Tier 60-deathwarden-robes": materialen, aantallen, kosten en de levels om het te maken of te dragen).
// Een stap: { id, text, done?, item?, qty?, skill?, level?, items?: [[naam, aantal]], gp? }
//   - een stap met skill + level is vanzelf klaar zodra je dat level hebt
//   - andere stappen vink je zelf af
import { goalTargetXp } from './xptrack.js';

const sid = () => 's' + Math.random().toString(36).slice(2, 9);

// Is een stap klaar? (skill-stappen volgen je level; de rest is een vinkje)
export function stepDone(step, levels = {}) {
  if (step?.done) return true;
  if (step?.skill && step?.level) return (levels[step.skill] ?? 0) >= step.level;
  return false;
}

// Is het doel gehaald? ctx: { xpOf: {Skill: xp}, levels: {Skill: level}, questStatus: (title) => 'done'|…, wealth: { total, cashNow }, priceOf: (itemId) => gp }
export function goalReached(g, ctx = {}) {
  if (!g) return false;
  if (g.type === 'skill') { const xp = ctx.xpOf?.[g.skill]; return xp != null && xp >= goalTargetXp(g); }
  if (g.type === 'quest') return ctx.questStatus?.(g.title) === 'done';
  if (g.type === 'gp') return ctx.wealth?.total != null && ctx.wealth.total >= g.amount;
  if (g.type === 'item') { const p = ctx.priceOf?.(g.itemId); return p != null && ctx.wealth?.cashNow != null && ctx.wealth.cashNow >= p; }
  if (g.type === 'plan') return Array.isArray(g.steps) && g.steps.length > 0 && g.steps.every((s) => stepDone(s, ctx.levels));
  return false;
}

// Welke open doelen zijn nu gehaald? (alleen die van dit account en spel)
export function newlyReached(goals, { game, owner, ...ctx }) {
  return (goals || []).filter((g) => g.game === game && (!g.owner || !owner || g.owner === owner) && !g.doneAt && goalReached(g, ctx));
}

export const markDone = (list, ids, now = Date.now(), extra = {}) => (list || []).map((g) => (ids.includes(g.id) && !g.doneAt ? { ...g, doneAt: now, ...extra } : g));
export function completeGoal(list, id, now = Date.now(), by = null) {
  const g = (list || []).find((x) => x.id === id);
  if (!g) return { list, goal: null };
  if (g.doneAt) return { list, goal: g, already: true };
  return { list: markDone(list, [id], now, { manual: true, ...(by ? { doneBy: by } : {}) }), goal: g };
}
export function reopenGoal(list, id) {
  return (list || []).map((g) => {
    if (g.id !== id) return g;
    const { doneAt, manual, doneBy, ...rest } = g; // eslint-disable-line no-unused-vars
    return rest;
  });
}
export function removeGoal(list, id) {
  const goal = (list || []).find((x) => x.id === id) || null;
  return { list: (list || []).filter((x) => x.id !== id), goal, index: (list || []).findIndex((x) => x.id === id) };
}
// Een verwijderd doel terugzetten op zijn oude plek
export function restoreGoal(list, goal, index = -1) {
  if (!goal || (list || []).some((x) => x.id === goal.id)) return list;
  const out = [...(list || [])];
  out.splice(index >= 0 && index <= out.length ? index : out.length, 0, goal);
  return out;
}

export function toggleStep(list, goalId, stepId) {
  return (list || []).map((g) => (g.id !== goalId ? g : { ...g, steps: (g.steps || []).map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)) }));
}

// Stappen bijwerken: done/undone = stap-id's, add = nieuwe stappen. drop = id's die weer weg moeten (terugdraaien).
export function editSteps(list, goalId, { done = [], undone = [], add = [], drop = [] } = {}) {
  return (list || []).map((g) => {
    if (g.id !== goalId) return g;
    const steps = (g.steps || []).filter((s) => !drop.includes(s.id)).map((s) => {
      if (done.includes(s.id)) return { ...s, done: true };
      if (undone.includes(s.id)) { const { done: _weg, ...rest } = s; return rest; } // eslint-disable-line no-unused-vars
      return s;
    });
    for (const s of add) if (!steps.some((x) => x.id === s.id)) steps.push(s);
    if (!steps.length && !g.steps) return g;
    return { ...g, steps };
  });
}

// Een eigen checklist uit losse regels: "7x Ensouled cloth", "125 Spirit rune", "Crafting 55", "Defence 60 om te dragen", of vrije tekst
export function parseSteps(text, skills = []) {
  const out = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/^\s*[-*•]\s*/, '').trim();
    if (!line) continue;
    const sk = skills.find((s) => new RegExp(`^${s}\\b`, 'i').test(line));
    const lvl = sk && line.slice(sk.length).match(/^\s*(?:level\s*)?(\d{1,3})\b(.*)$/i);
    if (sk && lvl) { out.push({ id: sid(), text: line, skill: sk, level: Number(lvl[1]) }); continue; }
    const q = line.match(/^(\d[\d.,]*)\s*[x×]?\s+(.+)$/i);
    if (q) { const qty = Number(q[1].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.')); if (qty > 0) { out.push({ id: sid(), text: line, item: q[2].trim(), qty }); continue; } }
    out.push({ id: sid(), text: line });
  }
  return out;
}

// Kosten van wat er nog open staat (item-stappen tegen een prijs per stuk)
export function openCost(g, priceOfName, levels = {}) {
  let gp = 0;
  let unknown = 0;
  for (const s of g?.steps || []) {
    if (stepDone(s, levels)) continue;
    if (s.item && s.qty) { const p = priceOfName(s.item); if (p == null) unknown++; else gp += p * s.qty; }
    else if (s.gp) gp += s.gp;
  }
  return { gp, unknown };
}

// Een route uit Kosten per XP als plan: per stap de levels, de methode, de materialen en wat het kost.
// Een stap is vanzelf klaar zodra je het eindlevel van die stap hebt.
export function stepsFromPath(skill, path) {
  return (path?.steps || []).map((st) => ({
    id: sid(),
    text: `${st.from}–${st.to}: ${st.actions}× ${st.m?.o ?? st.o}`,
    skill, level: st.to,
    items: Array.isArray(st.m?.m) ? st.m.m.map(([n, q]) => [n, q * st.actions]) : [],
    gp: Math.round(st.gp ?? 0),
  }));
}

