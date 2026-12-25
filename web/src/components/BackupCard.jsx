import { DEC } from '../lib/lang.js';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { Icon } from './ui.jsx';
import { importBackupFile } from '../lib/backupImport.js';

const call = (url, { method = 'GET', body, raw } = {}) => fetch(url, {
  method,
  headers: { 'X-Tick': '1', ...(body ? { 'Content-Type': 'application/json' } : raw ? { 'Content-Type': 'application/octet-stream' } : {}) },
  body: body ? JSON.stringify(body) : raw,
}).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `Fout ${r.status}`); return j; });

const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const when = (t) => {
  if (!t) return 'nog nooit';
  const d = new Date(t);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const mb = (b) => (b >= 1e6 ? `${(b / 1e6).toFixed(1).replace('.', DEC)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const label = (name) => (name.includes('-voor-herstel') ? 'vóór terugzetten' : name.includes('-voor-import') ? 'vóór import' : name.includes('-handmatig') ? 'handmatig' : 'automatisch');

// Back-up en herstel: elke dag automatisch, desgewenst ook naar een eigen map, en terugzetten of verhuizen
export default function BackupCard() {
  const { toast, update } = useApp();
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [dirInput, setDirInput] = useState('');
  const fileRef = useRef(null);
  const load = () => call('/api/backup').then(setInfo, () => setInfo(false));
  useEffect(() => { load(); }, []);
  if (info === null || info === false) return null;

  const sqlite = info.storage.kind === 'sqlite';
  const can = info.canManage;
  const run = async (fn, ok) => {
    setBusy(true);
    try { await fn(); if (ok) toast(ok, 'ok'); await load(); } catch (e) { toast(e.message, 'warn'); }
    setBusy(false);
  };
  const pick = async () => {
    let dir = null;
    if (window.tick?.pickFolder) dir = await window.tick.pickFolder();
    else dir = dirInput.trim() || null;
    if (!dir) return;
    await run(() => call('/api/backup/config', { method: 'PUT', body: { dir, keep: info.config.keep } }), 'Back-ups gaan nu ook naar deze map');
  };
  const restore = (b) => run(async () => {
    await call('/api/backup/restore', { method: 'POST', body: { name: b.name, where: b.where } });
    toast('Teruggezet. tick. laadt opnieuw…', 'ok');
    setTimeout(() => window.location.reload(), 900);
  });
  const importFile = (f) => run(async () => {
    const r = await importBackupFile(f, { update });
    toast(r.msg, 'ok');
    if (r.reload) setTimeout(() => window.location.reload(), 900);
  });

  return (
    <section className="card col" style={{ gap: 14 }}>
      <div className="row wrap between" style={{ gap: 10 }}>
        <div className="col" style={{ gap: 2 }}>
          <h2 className="h">Back-up en herstel</h2>
          <span className="small muted pf-long">{sqlite
            ? 'Al je doelen, metingen, flips en vermogen staan in één bestand op deze PC. tick. maakt er elke dag automatisch een back-up van en bewaart de laatste ' + info.config.keep + '.'
            : 'Back-ups werken zodra tick. je data in de database (tick.db) bewaart. Dat gebeurt vanzelf in de desktop-app.'}</span>
        </div>
        {sqlite && <button type="button" className="btn sm" disabled={busy} onClick={() => run(() => call('/api/backup/now', { method: 'POST' }), 'Back-up gemaakt')}><Icon name="check" size={14} /> Nu een back-up maken</button>}
      </div>

      {sqlite && (
        <>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10 }}>
            <div className="col bk-stat"><span className="small dim">Laatste back-up</span><b>{when(info.config.last)}</b></div>
            <div className="col bk-stat"><span className="small dim">Database</span><b>{mb(info.storage.bytes)}</b></div>
            <div className="col bk-stat"><span className="small dim">Ook naar je eigen map</span><b className="trunc" title={info.config.dir || undefined}>{info.config.dir ? info.config.dir.split(/[\\/]/).slice(-2).join('/') : 'Uit'}</b></div>
          </div>
          {info.config.error && <span className="small warn-txt"><Icon name="info" size={13} style={{ verticalAlign: '-2px' }} /> {info.config.error}</span>}

          {can && (
            <div className="col" style={{ gap: 8 }}>
              <span className="small muted pf-long">Zet je back-ups ook in een map die je zelf kiest, bijvoorbeeld in <b style={{ color: 'var(--tx)' }}>OneDrive</b>. Dan heb je ze ook als deze PC stukgaat.</span>
              <div className="row wrap" style={{ gap: 8 }}>
                {!window.tick?.pickFolder && <input className="input grow" style={{ minWidth: 220 }} placeholder={`${info.home}\\OneDrive\\tick`} value={dirInput} onChange={(e) => setDirInput(e.target.value)} aria-label="Map voor back-ups" />}
                <button type="button" className="btn sm" disabled={busy} onClick={pick}><Icon name="folder" size={14} /> {info.config.dir ? 'Andere map kiezen' : 'Map kiezen'}</button>
                {info.config.dir && <button type="button" className="btn sm ghost" disabled={busy} onClick={() => run(() => call('/api/backup/config', { method: 'PUT', body: { dir: null, keep: info.config.keep } }), 'Eigen map uitgezet')}>Uitzetten</button>}
                {window.tick?.openBackups && <button type="button" className="btn sm ghost" onClick={() => window.tick.openBackups(null)}><Icon name="arrow" size={14} /> Back-upmap openen</button>}
              </div>
            </div>
          )}

          {info.items.length > 0 && (
            <div className="col" style={{ gap: 6 }}>
              <span className="nav-title" style={{ padding: 0 }}>Terugzetten</span>
              {info.items.slice(0, 8).map((b) => (
                <div key={b.where + b.name} className="list-row" style={{ gap: 10 }}>
                  <Icon name={b.where === 'map' ? 'folder' : 'clock'} size={16} style={{ color: 'var(--mut)', flex: 'none' }} />
                  <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                    <span style={{ fontWeight: 600 }}>{when(b.at)}</span>
                    <span className="small dim">{label(b.name)} · {mb(b.size)}{b.where === 'map' ? ' · in je eigen map' : ''}</span>
                  </div>
                  {can && (confirm === b.name + b.where ? (
                    <span className="row" style={{ gap: 6 }}>
                      <button type="button" className="btn sm primary" disabled={busy} onClick={() => restore(b)}>Ja, terugzetten</button>
                      <button type="button" className="btn sm ghost" onClick={() => setConfirm(null)}>Nee</button>
                    </span>
                  ) : (
                    <button type="button" className="btn sm ghost" disabled={busy} onClick={() => setConfirm(b.name + b.where)}>Terugzetten</button>
                  ))}
                </div>
              ))}
              <span className="small dim">Terugzetten vervangt je huidige data door die back-up. tick. maakt eerst nog een kopie van nu, dus je kunt het altijd terugdraaien.</span>
            </div>
          )}

          {can && (
            <div className="row wrap between" style={{ gap: 10, paddingTop: 4, borderTop: '1px solid var(--line)' }}>
              <span className="small muted pf-long" style={{ paddingTop: 10 }}>Naar een nieuwe PC? Exporteer hier en importeer het bestand daar. Importeren werkt ook met een oude <span className="mono">.json</span>-export; tick. maakt eerst een kopie van nu.</span>
              <div className="row" style={{ gap: 8, paddingTop: 10 }}>
                <a className="btn sm" href="/api/backup/export" download><Icon name="arrow" size={14} /> Exporteren</a>
                <button type="button" className="btn sm ghost" disabled={busy} onClick={() => fileRef.current?.click()}>Importeren</button>
                <input ref={fileRef} type="file" accept=".db,.json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importFile(f); }} />
              </div>
            </div>
          )}
          {!can && <span className="small warn-txt"><Icon name="lock" size={13} style={{ verticalAlign: '-2px' }} /> Terugzetten en importeren: dit kan alleen op de computer waar tick. draait.</span>}
        </>
      )}
    </section>
  );
}
