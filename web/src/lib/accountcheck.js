// Klopt wat tick. over een account zegt met wat de bronnen zeggen? Puur rekenwerk.
// Draait op twee plekken: in de tests, bij elke release over een vaste set accounts, en achter de knop "Klopt dit niet?".
import { questStatus } from './wiki.js';
import { skillMax } from './games.js';
import { levelFor, xpFor } from './xp.js';

const few = (l, n = 4) => `${l.slice(0, n).join(', ')}${l.length > n ? ` en nog ${l.length - n}` : ''}`;

// player: antwoord van /api/rs3/player · levels: waar de app mee rekent · quests: de questlijst van tick.
// questPlan/bossPlan: wat de pagina's laten zien. Wat ontbreekt, wordt overgeslagen.
// → [{ id, text }]: elke regel is een tegenspraak die iemand moet nakijken
export function checkAccount({ player, levels = null, questMap = null, quests = null, questPlan = null, bossPlan = null }) {
  const out = [], say = (id, text) => out.push({ id, text });
  if (!player) return out;
  const skills = player.skills || [];

  // Levels
  for (const s of skills) {
    const max = skillMax('rs3', s.name);
    if (s.level > max) say('level-max', `${s.name} staat op ${s.level}, terwijl ${max} de max is`);
    else if (s.xp > 0 && s.xp < xpFor(s.level, s.name)) say('level-xp', `${s.name} staat op ${s.level}, maar daar is de XP te laag voor`);
    else if (s.xp > 0 && s.level > 1 && levelFor(s.xp, s.name, max) > s.level) say('level-xp', `${s.name} staat op ${s.level}, maar de XP hoort bij ${levelFor(s.xp, s.name, max)}`);
    if (levels && levels[s.name] != null && levels[s.name] !== s.level) say('level-app', `${s.name} is ${s.level}, maar tick. rekent met ${levels[s.name]}`);
  }
  const sum = skills.reduce((a, s) => a + s.level, 0);
  if (skills.length > 20 && player.total?.level > 0 && Math.abs(player.total.level - sum) > 0) say('total', `Total level is ${player.total.level}, maar de skills tellen op tot ${sum}`);

  // Quests
  const src = questMap || player.quests, names = Object.keys(src || {});
  if (quests?.length && names.length > 50) {
    const st = new Map(quests.map((q) => [q.n, questStatus(src, q.n)]));
    const unknown = quests.filter((q) => !q.se && st.get(q.n) == null).map((q) => q.n);
    if (names.length > 250 && unknown.length) say('quest-unknown', `Geen status gevonden voor ${few(unknown)}`);
    const list = Object.fromEntries(quests.map((q) => [q.n, 'done']));
    const lost = names.filter((n) => questStatus(list, n) == null);
    if (lost.length > 3) say('quest-lost', `De bron noemt quests die tick. niet kent: ${few(lost)}`);
    const all = names.every((n) => src[n] === 'done');
    if (all && names.length > 250 && questPlan?.open > 0) say('quest-open', `Volgens de bron is alles gedaan, maar tick. zegt dat er nog ${questPlan.open} open staan`);
    const qp = quests.reduce((a, q) => a + (st.get(q.n) === 'done' ? q.qp || 0 : 0), 0);
    if (player.questPoints != null && names.length > 250 && Math.abs(qp - player.questPoints) > 15) say('quest-points', `Jagex telt ${player.questPoints} quest points, tick. komt op ${qp}`);
    // Boosten kan een paar levels schelen; is het meer, dan klopt een level of een eis niet
    const lv = Object.fromEntries(skills.map((s) => [s.name, s.level]));
    const odd = skills.length ? quests.filter((q) => st.get(q.n) === 'done').flatMap((q) => Object.entries(q.lv || {}).filter(([s, l]) => (lv[s] ?? 1) + 12 < l).map(([s, l]) => `${q.n} (${s} ${l})`)) : [];
    if (odd.length) say('quest-level', `Gedaan, terwijl het level te laag is: ${few(odd)}`);
  }
  if (questPlan) {
    for (const q of questPlan.route) for (const j of q.jumps) if (j.to > skillMax('rs3', j.skill) || j.to < j.from) say('quest-jump', `${q.n} zou ${j.skill} van ${j.from} naar ${j.to} brengen`);
    const again = questPlan.route.filter((q) => questStatus(src, q.n) === 'done').map((q) => q.n);
    if (again.length) say('quest-again', `Staat in je route, maar is al gedaan: ${few(again)}`);
  }

  // Bosses
  if (bossPlan) {
    const bad = bossPlan.list.filter((x) => (x.kills > 0 || x.feat || x.proof) && x.status !== 'done').map((x) => x.b.n);
    if (bad.length) say('boss-done', `Verslagen volgens je log of achievements, maar nog open: ${few(bad)}`);
    if (bossPlan.next && bossPlan.next.status !== 'open') say('boss-next', `${bossPlan.next.b.n} is je volgende boss, maar die kan nu niet`);
    const max = skills.length > 20 && skills.every((s) => s.level >= skillMax('rs3', s.name));
    const shut = max ? bossPlan.list.filter((x) => x.skills.some((s) => !s.ok)).map((x) => x.b.n) : [];
    if (shut.length) say('boss-locked', `Alles is maxed, maar tick. mist een level voor ${few(shut)}`);
  }
  return out;
}
