// Een back-up importeren: de oude JSON-export ("Exporteer backup") of een databasebestand (.db).
//  - .json: doelen samenvoegen op id (een oude export bevat soms alleen de doelen van één account), flips,
//    watchlist en geschiedenis vervangen, instellingen samenvoegen. Eerst maakt tick. een veiligheidskopie van nu.
//  - .db:   de hele database vervangen (de server maakt zelf eerst een kopie van nu).
import { mergeById } from './merge.js';

// Is dit een tick.-export? Dan de wijzigingen als [sleutel, (huidig) => nieuw]
export function jsonImportOps(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Dit is geen tick.-back-up (verwacht een JSON-object).');
  const ops = [];
  for (const k of ['journal', 'history']) if (Array.isArray(d[k])) ops.push([k, () => d[k]]);
  if (d.watchlist && typeof d.watchlist === 'object') ops.push(['watchlist', () => d.watchlist]);
  if (d.watchgroups && typeof d.watchgroups === 'object') ops.push(['watchgroups', () => d.watchgroups]);
  if (Array.isArray(d.goals)) ops.push(['goals', (cur) => mergeById(cur, d.goals)]);
  if (d.settings && typeof d.settings === 'object' && !Array.isArray(d.settings)) ops.push(['settings', (s) => ({ ...s, ...d.settings })]);
  if (!ops.length) throw new Error('Dit is geen tick.-back-up: er staan geen goals, flips, watchlist, geschiedenis of instellingen in.');
  return ops;
}

export const kindOfFile = (f) => (/\.json$/i.test(f?.name || '') || f?.type === 'application/json' ? 'json' : /\.db$/i.test(f?.name || '') ? 'db' : null);

const call = (url, { method = 'GET', body, raw } = {}) => fetch(url, {
  method,
  headers: { 'X-Tick': '1', ...(body ? { 'Content-Type': 'application/json' } : raw ? { 'Content-Type': 'application/octet-stream' } : {}) },
  body: body ? JSON.stringify(body) : raw,
}).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `Fout ${r.status}`); return j; });

// Importeren, met eerst een veiligheidskopie. Geeft een korte uitleg terug voor de melding.
export async function importBackupFile(file, { update }) {
  const kind = kindOfFile(file);
  if (!kind) throw new Error('Kies een tick.-back-up: een .json-export of een .db-bestand.');
  if (kind === 'db') {
    await call('/api/backup/import', { method: 'POST', raw: file });
    return { kind, reload: true, msg: 'Geïmporteerd. tick. laadt opnieuw…' };
  }
  let d;
  try { d = JSON.parse(await file.text()); } catch { throw new Error('Dit bestand is geen geldige JSON.'); }
  const ops = jsonImportOps(d);
  let safety = null;
  try { safety = (await call('/api/backup/now', { method: 'POST', body: { reason: 'voor-import' } })).name; } catch { /* geen database (browserversie zonder tick.db): dan geen kopie */ }
  for (const [k, fn] of ops) update(k, fn);
  return { kind, reload: false, msg: `Back-up teruggezet${safety ? '. Je vorige data staat als kopie bij Back-up en herstel ("vóór import").' : '.'}` };
}
