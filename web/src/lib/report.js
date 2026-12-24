// "Klopt dit niet?": wat tick. dacht, in één stuk tekst dat je kunt doorsturen. Er wordt nooit iets vanzelf verstuurd.
import { rs3Combat, osrsCombat } from './xp.js';

export const REPO = 'https://github.com/yuus27/tick-rs';
// Op deze pagina's kan je vermogen staan. De tekst van de pagina gaat dan niet mee.
const MONEY = new Set(['Overview', 'wealth', 'ge', 'market', 'money', 'sessions', 'goals', 'progress', 'gear', 'play', 'settings']);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const scrub = (text, names) => (names || []).filter((n) => n && n.length > 1).reduce((t, n) => t.replace(new RegExp(esc(n).replace(/[ _-]/g, '[ _+-]|%20').replace(/\[ _\+-\]\|%20/g, '(?:[ _+-]|%20)'), 'gi'), '(RSN)'), String(text || ''));

export function pageText(root, max = 1500) {
  if (!root) return '';
  const t = String(root.innerText || root.textContent || '').split(/\n+/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return t.filter((l, i) => l !== t[i - 1]).join('\n').slice(0, max);
}

export function buildReport({ version, hash = '', game, ui, player, levels, questMap, iron = false, manual = false, plan = null, bosses = null, findings = [], text = '', note = '', rsn = '', names = [], withName = false, device = '', now = Date.now() }) {
  const lv = levels || {}, d = player || {}, page = decodeURIComponent(String(hash).replace(/^#\/?/, '')) || 'Overview';
  const st = Object.values(questMap || d.quests || {}), n = (s) => st.filter((x) => x === s).length;
  const src = Object.entries(d.sources || {}).map(([k, v]) => `${k}: ${v}`).join(', ');
  const L = [
    `tick. ${version}, ${game === 'rs3' ? 'RS3' : 'OSRS'}${ui === 'v3' ? '' : ', Legacy'}${device ? `, ${device}` : ''}`,
    `Pagina: ${page}`,
    note.trim() && `\nWat klopt er niet:\n${note.trim()}`,
    '\nAccount',
    withName && rsn && `RSN: ${rsn}`,
    Object.keys(lv).length > 5 ? `Combat ${game === 'rs3' ? rs3Combat(lv) : osrsCombat(lv)}, total ${d.total?.level ?? '?'}${iron ? ', ironman' : ''}` : 'Levels zijn niet geladen',
    st.length ? `Quests: ${n('done')} gedaan, ${n('started')} bezig, ${n('none')} open. Bron: ${manual ? 'zelf afgevinkt' : d.questSource || 'onbekend'}` : 'Quests zijn niet geladen',
    d.questPoints != null && `Quest points volgens Jagex: ${d.questPoints}`,
    d.achievements != null && `Achievements via WikiSync: ${d.achievements}`,
    plan && `Volgens tick. nog ${plan.open} quests open, ${plan.ready} nu te doen`,
    bosses && `Volgens tick. ${bosses.done} van ${bosses.list.length} bosses verslagen, volgende: ${bosses.next?.b.n || 'geen'}`,
    src && `Bronnen: ${src}`,
    d.fetchedAt && `Opgehaald: ${new Date(d.fetchedAt).toLocaleString('nl-NL')}${d.syncedAt ? `, WikiSync van ${new Date(d.syncedAt).toLocaleString('nl-NL')}` : ''}`,
    findings.length && `\nDit viel tick. zelf op\n${findings.map((f) => `- ${f.text}`).join('\n')}`,
    text && !MONEY.has(page.split(/[/?]/)[0]) && `\nDit stond op de pagina\n${text}`,
  ].filter(Boolean).join('\n');
  return withName ? L : scrub(L, [rsn, ...names]);
}

export function issueUrl(report, note = '') {
  const title = (note.trim().split('\n')[0] || 'Klopt niet').slice(0, 80);
  let body = report;
  // Te lange links weigert GitHub: dan gaat de paginatekst er als eerste af
  while (encodeURIComponent(body).length > 6000) body = body.slice(0, Math.floor(body.length * 0.85));
  return `${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body.length < report.length ? `${body}\n(ingekort)` : body)}`;
}
