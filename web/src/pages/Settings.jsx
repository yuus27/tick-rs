import { lang } from '../lib/lang.js';
import { setLang } from '../lib/setlang.js';
import ThemeCard from '../components/ThemeCard.jsx';
import BackupCard from '../components/BackupCard.jsx';
import Prefs from '../components/v3/Prefs.jsx';
import { AccountsCard, UpdateCard, LanCard, McpCard, ClaudeCard } from '../components/SettingsCards.jsx';
import { useApp } from '../lib/store.jsx';
import { Icon, PageHead, Toggle } from '../components/ui.jsx';
import { virtualOn } from '../lib/vlevels.js';
import { isV3 } from '../lib/places.js';
import { VERSION } from '../lib/changelog.js';
import { openWhatsNew } from '../components/WhatsNew.jsx';
import { importBackupFile } from '../lib/backupImport.js';

export default function Settings({ query }) {
  const { settings, update, toast, journal, goals, allGoals, watchlist, watchgroups, history } = useApp();
  const askNotify = async (on) => {
    if (on && 'Notification' in window && Notification.permission !== 'granted') {
      const r = await Notification.requestPermission();
      if (r !== 'granted') { toast('Meldingen zijn geweigerd in je browser', 'warn'); return; }
    }
    update('settings', (s) => ({ ...s, notify: on }));
  };
  const exportAll = () => {
    // Alle doelen, van al je accounts (goals uit de context zijn alleen die van het actieve account)
    const blob = new Blob([JSON.stringify({ settings, journal, goals: allGoals, watchlist, watchgroups, history, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tick-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const importAll = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    importBackupFile(f, { update }).then((r) => { toast(r.msg, 'ok'); if (r.reload) setTimeout(() => window.location.reload(), 900); }, (err) => toast(err.message, 'warn'));
  };

  if (isV3(settings)) return <Prefs part={query?.deel} askNotify={askNotify} exportAll={exportAll} />;
  return (
    <div className="page">
      <PageHead eyebrow={<><span>tick.</span><span className="dim">alles staat lokaal op je pc</span></>} title="Instellingen" sub="Je accounts, meldingen en data" />
      <section className="grid g2">
        <AccountsCard g="osrs" />
        <AccountsCard g="rs3" />
      </section>
      <section className="card row wrap between" style={{ gap: 16 }}>
        <div className="col" style={{ gap: 4 }}><h3 className="h">Taal</h3><span className="small muted">De app opent even opnieuw.</span></div>
        <div className="seg" role="group" aria-label="Taal">{[['nl', 'Nederlands'], ['en', 'English']].map(([l, t]) => <button key={l} className={lang === l ? 'on' : ''} onClick={() => l !== lang && setLang(l)}>{t}</button>)}</div>
      </section>
      <section className="card row wrap between" style={{ gap: 16 }}>
        <div className="col" style={{ gap: 4, maxWidth: 640 }}><h3 className="h">Legacy layout</h3><span className="small muted">Zet dit aan als je liever het oude ontwerp gebruikt, met het menu links en je eigen thema en kleuren. Je data blijft hetzelfde en je kunt altijd wisselen.</span></div>
        <Toggle on={!isV3(settings)} onChange={(v) => update('settings', (s) => ({ ...s, ui: v ? 'v2' : 'v3' }))} label="Legacy layout" />
      </section>
      <ThemeCard />
      <section className="grid g2">
        <div className="card col" style={{ gap: 14 }}>
          <h3 className="h">Geluid</h3>
          <div className="row between"><span>RuneScape-muziek</span><Toggle on={!!settings.music?.on} onChange={(v) => update('settings', (s) => ({ ...s, music: { vol: 0.35, ...(s.music || {}), on: v } }))} label="Muziek" /></div>
          <span className="small dim">Gestreamd van de RuneScape Wiki. Volume en nummer regel je met de muziekknop in de bovenbalk.</span>
          <h3 className="h" style={{ marginTop: 6 }}>Meldingen en weergave</h3>
          <div className="row between"><span>Windows-meldingen bij prijsalerts</span><Toggle on={!!settings.notify} onChange={askNotify} label="Windows-meldingen" /></div>
          <span className="small dim">Alerts stel je in per item in de GE-terminal. Ze werken zolang tick. open staat.</span>
          <h3 className="h" style={{ marginTop: 6 }}>Virtual levels</h3>
          {[['rs3', 'RS3 · tot 120 (Invention 150)'], ['osrs', 'OSRS · tot 126']].map(([g, l]) => (
            <div key={g} className="row between"><span>{l}</span><Toggle on={virtualOn(settings, g)} onChange={(v) => update('settings', (s) => ({ ...s, virtualLevels: { ...(s.virtualLevels || {}), [g]: v } }))} label={`Virtual levels ${g.toUpperCase()}`} /></div>
          ))}
          <span className="small dim">Levels tellen voorbij de echte max door op je XP, zoals de instelling in RS3. Handig als je skills al op 99 staan. Requirements gebruiken altijd je echte level.</span>
        </div>
        <div className="card col" style={{ gap: 14 }}>
          <h3 className="h">RS3 GE-tax</h3>
          <label className="field">Percentage dat bij verkoop wordt ingehouden (0 = geen tax)
            <input className="input mono" type="number" min="0" max="10" step="0.5" value={settings.rs3TaxPct ?? 0} onChange={(e) => update('settings', (s) => ({ ...s, rs3TaxPct: Math.max(0, Math.min(10, Number(e.target.value) || 0)) }))} />
          </label>
          <span className="small dim">De OSRS-regels (2%, max 5M, niets onder 50 gp) staan vast ingesteld. Check de actuele RS3-regels in-game en zet het percentage hier.</span>
        </div>
      </section>
      <section className="card col" style={{ gap: 14 }}>
        <h3 className="h">Je data</h3>
        <span className="muted small">{(journal || []).length} flips · {(goals || []).length} goals · {Object.values(watchlist || {}).flat().length} watchlist-items · alles staat lokaal in <span className="mono">RSBuddy/data/*.json</span></span>
        <div className="row wrap">
          <button className="btn" onClick={exportAll}><Icon name="ext" size={15} /> Exporteer backup</button>
          <label className="btn ghost" style={{ cursor: 'pointer' }} title="Een .json-export of een .db-back-up. tick. maakt eerst een kopie van nu."><Icon name="refresh" size={15} /> Importeer backup<input type="file" accept=".json,.db,application/json" onChange={importAll} style={{ display: 'none' }} /></label>
          <button className="btn ghost" onClick={() => { update('history', []); toast('Geschiedenis gewist', 'ok'); }}><Icon name="trash" size={15} /> Wis geschiedenis</button>
        </div>
      </section>
      {window.tick?.desktop && <UpdateCard />}
      <BackupCard />
      <LanCard />
      <ClaudeCard />
      <McpCard />
      <section className="card col" style={{ gap: 10 }}>
        <div className="row wrap between">
          <div className="col" style={{ gap: 2 }}><h3 className="h">Diagnose</h3><span className="small muted">Test of tick. de wiki, prijzen en je account goed uitleest.</span></div>
          <a className="btn" href="#/diag"><Icon name="spark" size={15} /> Diagnose openen</a>
        </div>
      </section>
      <section className="card col" style={{ gap: 10 }}>
        <div className="row wrap between">
          <div className="col" style={{ gap: 2 }}><h3 className="h">Wat is er nieuw</h3><span className="small muted">Je draait tick. {VERSION}. Bekijk wat de laatste updates hebben toegevoegd.</span></div>
          <button type="button" className="btn" onClick={openWhatsNew}><Icon name="star" size={15} /> Bekijk de nieuwste dingen</button>
        </div>
      </section>
      <section className="card col" style={{ gap: 8 }}>
        <h3 className="h">Over tick.</h3>
        <span className="small muted">Data: RuneScape Wiki &amp; Old School RuneScape Wiki (CC BY-NC-SA 3.0), wiki real-time prices, officiële hiscores en WikiSync. tick. leest alleen; het automatiseert niets in de game.</span>
        <span className="small muted">De lokale server draait op 127.0.0.1 en praat alleen met een vaste lijst bronnen.</span>
      </section>
    </div>
  );
}
