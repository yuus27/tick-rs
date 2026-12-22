import { useEffect, useState } from 'react';
import ThemeCard from '../components/ThemeCard.jsx';
import { useApp } from '../lib/store.jsx';
import { playerApi, storeGet } from '../lib/api.js';
import { GAMES } from '../lib/games.js';
import { Icon, PageHead, Toggle } from '../components/ui.jsx';
import { initials, nl } from '../lib/format.js';
import { virtualOn } from '../lib/vlevels.js';
import { isV3, SKILL_PLACES, fixedPlace } from '../lib/places.js';
import { themeOf } from '../lib/theme.js';
import { VERSION } from '../lib/changelog.js';
import { openWhatsNew } from '../components/WhatsNew.jsx';
import { importBackupFile } from '../lib/backupImport.js';
import BackupCard from '../components/BackupCard.jsx';
import { DEFAULT_PROFILE } from '../lib/askClaude.js';
import { aiOps, AI_TOPICS } from '../lib/aiops.js';
import { markUndone } from '../components/AiSync.jsx';

const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

// Accounts per game: wisselen, toevoegen, verwijderen en per account members/ironman
function AccountsCard({ g }) {
  const { settings, update, toast, game, accounts: activeList, switchAccount, removeAccount, sessions } = useApp();
  const cfg = GAMES[g];
  const cur = (g === 'osrs' ? settings.osrsName : settings.rs3Name) || '';
  const stored = settings.accounts?.[g] || [];
  const list = g === game ? activeList : (cur && !stored.some((a) => sameName(a.name, cur)) ? [...stored, { name: cur }] : stored);
  const flags = settings.acct?.[g] || {};
  const [val, setVal] = useState('');
  const [test, setTest] = useState(null);
  const [sure, setSure] = useState(null);
  const setFlags = (patch) => update('settings', (s) => ({
    ...s,
    acct: { ...(s.acct || {}), [g]: { ...(s.acct?.[g] || {}), ...patch } },
    accounts: { ...(s.accounts || {}), [g]: (s.accounts?.[g] || []).map((a) => (sameName(a.name, cur) ? { ...a, ...patch } : a)) },
  }));
  const add = async (e, force) => {
    e?.preventDefault();
    const name = val.trim();
    if (!name) return;
    if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) { toast('Een RSN is max. 12 tekens: letters, cijfers, spatie, - of _', 'warn'); return; }
    if (list.some((a) => sameName(a.name, name))) { toast(`${name} staat er al in`, 'warn'); return; }
    if (!force) {
      setTest({ loading: true });
      try {
        const d = await playerApi(g, name);
        setTest(null);
        toast(`${name} toegevoegd: total level ${nl(d.total?.level)}`, 'ok');
      } catch (err) {
        setTest({ ok: false, msg: err.message, name });
        return;
      }
    }
    if (switchAccount(g, name)) { setVal(''); setTest(null); }
  };
  const go = (name) => { if (switchAccount(g, name)) toast(`Gewisseld naar ${name}`, 'ok'); };
  const del = (name) => {
    if (sure !== name) { setSure(name); setTimeout(() => setSure((x) => (x === name ? null : x)), 3500); return; }
    if (sessions?.active && sessions.active.game === g && sameName(sessions.active.rsn, name)) { toast('Stop eerst de lopende sessie van dit account', 'warn'); return; }
    removeAccount(g, name);
    setSure(null);
    toast(`${name} verwijderd. Doelen en sessies blijven bewaard als je hem later weer toevoegt.`, 'info');
  };
  return (
    <section className="card col" style={{ gap: 12, borderColor: `color-mix(in srgb, ${cfg.accent} 30%, var(--line))` }}>
      <div className="row between">
        <h3 className="h">{cfg.label}</h3>
        <span className="tag" style={{ color: cfg.accent, background: cfg.accentSoft }}>{cfg.short}</span>
      </div>
      {list.length > 0 ? (
        <div className="col" style={{ gap: 6 }}>
          {list.map((a) => {
            const on = sameName(a.name, cur);
            const f = on ? flags : a;
            return (
              <div key={a.name} className={`acct-row ${on ? 'on' : ''}`}>
                <span className="avatar sm">{initials(a.name) || '?'}</span>
                <div className="col grow" style={{ gap: 1, minWidth: 0 }}>
                  <span className="trunc" style={{ fontWeight: 600 }}>{a.name}</span>
                  <span className="small dim">{[f.iron ? 'Ironman' : null, f.members === false ? 'F2P' : null].filter(Boolean).join(' · ') || 'Main'}</span>
                </div>
                {on ? <span className="tag acc">Actief</span> : <button type="button" className="btn sm" onClick={() => go(a.name)}>Wissel</button>}
                <button type="button" className={`btn sm ${sure === a.name ? '' : 'icon ghost'}`} onClick={() => del(a.name)} aria-label={`${a.name} verwijderen`} title="Verwijderen">{sure === a.name ? 'Zeker?' : <Icon name="trash" size={14} />}</button>
              </div>
            );
          })}
        </div>
      ) : <span className="small muted">Nog geen account. Vul hieronder je RSN in.</span>}
      {cur && (
        <div className="row wrap" style={{ gap: 8 }}>
          <span className="small muted">{cur}:</span>
          <div className="seg" role="group" aria-label="Members of F2P">
            <button type="button" className={flags.members !== false ? 'on' : ''} onClick={() => setFlags({ members: true })}>Members</button>
            <button type="button" className={flags.members === false ? 'on' : ''} onClick={() => setFlags({ members: false })}>F2P</button>
          </div>
          <button type="button" className={`chip ${flags.iron ? 'on' : ''}`} onClick={() => setFlags({ iron: !flags.iron })} title="Geen GE-flips of koopmethodes in je advies">Ironman</button>
        </div>
      )}
      <form onSubmit={add} className="row">
        <input className="input" value={val} onChange={(e) => { setVal(e.target.value); setTest(null); }} placeholder={list.length ? 'Nog een account (RSN)' : 'RSN'} maxLength={12} aria-label={`${cfg.short} account toevoegen`} />
        <button className="btn primary" type="submit" disabled={!val.trim() || test?.loading}>{test?.loading ? 'Zoeken…' : 'Toevoegen'}</button>
      </form>
      {test && test.ok === false && (
        <div className="row wrap" style={{ gap: 10 }}>
          <span className="small down">{test.msg}</span>
          <button type="button" className="btn sm ghost" onClick={(e) => add(e, true)}>Toch toevoegen</button>
        </div>
      )}
      <span className="small dim">Doelen, sessies, handmatige quests en je stappenplan horen bij een account. Je watchlist, flips en portfolio deel je tussen al je accounts. Quests en voortgang via {cfg.questSourceName}.{g === 'osrs' ? ' Installeer de WikiSync-plugin in RuneLite en log één keer in.' : " Voor RS3 haalt tick. je quests zelf uit de Adventurer's Log van Jagex; daar hoef je niets voor te installeren."}</span>
    </section>
  );
}

function UpdateCard() {
  const [u, setU] = useState(null);
  useEffect(() => {
    window.tick.update?.get().then(setU);
    return window.tick.update?.on(setU);
  }, []);
  if (!u) return null;
  const txt = !u.can ? 'Deze versie (portable of test) werkt niet automatisch bij. Download nieuwe versies van GitHub.'
    : { idle: 'tick. zoekt automatisch naar updates bij het opstarten en elke 4 uur.', checking: 'Bezig met zoeken…', none: 'Je hebt de nieuwste versie.', downloading: `Versie ${u.version} wordt gedownload (${u.progress}%).`, ready: `Versie ${u.version} staat klaar: herstart om te installeren.`, error: `Zoeken mislukt: ${u.error || 'onbekende fout'}` }[u.status];
  return (
    <section className="card col" style={{ gap: 10 }}>
      <div className="row wrap between">
        <div className="col" style={{ gap: 2 }}><h3 className="h">Updates · versie {u.current}</h3><span className="small muted">{txt}</span></div>
        {u.status === 'ready'
          ? <button className="btn primary" onClick={() => window.tick.update.install()}><Icon name="spark" size={15} /> Herstart en installeer</button>
          : <button className="btn" disabled={u.status === 'checking' || u.status === 'downloading'} onClick={() => window.tick.update.check()}><Icon name="refresh" size={15} /> {u.can ? 'Zoek naar updates' : 'Open GitHub'}</button>}
      </div>
    </section>
  );
}

// Een instelling die alleen op de pc zelf kan: een duidelijke melding in plaats van een lege plek of een stille fout
const LOCAL_ONLY = 'Dit kan alleen op de computer waar tick. draait';
function LocalOnly({ title, err }) {
  const local = /alleen op de computer|telefoon|forbidden|403/i.test(String(err || ''));
  return (
    <section className="card col" style={{ gap: 6 }}>
      <h3 className="h">{title}</h3>
      <span className="small warn-txt"><Icon name="lock" size={13} style={{ verticalAlign: '-2px' }} /> {local ? `${LOCAL_ONLY}. Open tick. op je pc om dit in te stellen.` : `Niet beschikbaar: ${err}`}</span>
    </section>
  );
}

// AI-koppeling (MCP): laat een AI-app zoals Claude Desktop je tick.-data lezen
const mcpApi = (url, body) => fetch(url, { method: body ? 'POST' : 'GET', headers: { 'X-Tick': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })
  .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `Fout ${r.status}`); return j; });

// tick. op je telefoon: koppelen via QR-code op je thuisnetwerk
function LanCard() {
  const { toast } = useApp();
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const load = () => mcpApi('/api/lan/info').then(setInfo, (e) => { setErr(e.message); setInfo(false); });
  useEffect(() => { load(); }, []);
  if (info === false) return err ? <LocalOnly title="Op je telefoon" err={err} /> : null;
  if (info === null) return null;
  const toggle = async (on) => {
    setBusy(true);
    try { const r = await mcpApi('/api/lan/config', { enabled: on }); if (r.error) toast(r.error, 'warn'); await load(); } catch (e) { toast(e.message, 'warn'); }
    setBusy(false);
  };
  const reset = async () => { setBusy(true); try { await mcpApi('/api/lan/reset', {}); await load(); toast('Nieuwe koppelcode. Oude telefoons moeten opnieuw scannen.', 'ok'); } catch (e) { toast(e.message, 'warn'); } setBusy(false); };
  return (
    <section className="card col" style={{ gap: 12 }}>
      <div className="row wrap between">
        <div className="col" style={{ gap: 2 }}>
          <h2 className="h">Op je telefoon</h2>
          <span className="small muted">Open tick. op je telefoon via je eigen wifi. Geen account, geen cloud: je telefoon praat rechtstreeks met deze PC.</span>
        </div>
        <Toggle on={info.enabled} onChange={toggle} label="Telefoon-toegang" />
      </div>
      {info.enabled && (
        <div className="row wrap" style={{ gap: 18, alignItems: 'flex-start' }}>
          {info.qr ? <div className="lan-qr" dangerouslySetInnerHTML={{ __html: info.qr }} aria-label="QR-code om te koppelen" role="img" /> : null}
          <div className="col grow" style={{ gap: 8, minWidth: 240 }}>
            {info.error && <span className="small down">{info.error}</span>}
            {info.urls?.length ? (
              <>
                <span>Scan de code met de camera van je telefoon. Je telefoon moet op hetzelfde wifi-netwerk zitten als deze PC.</span>
                <span className="small dim">Of open deze link op je telefoon:</span>
                <code className="mono small" style={{ wordBreak: 'break-all', padding: '8px 10px', borderRadius: 10, background: 'var(--bg2)', border: '1px solid var(--line)' }}>{info.urls[0]}</code>
                <span className="small muted">Vraagt Windows om toegang tot het netwerk? Kies <b>Privénetwerken</b> en klik op Toestaan. Tip: zet tick. op je beginscherm via het deelmenu van je browser.</span>
              </>
            ) : !info.error && <span className="small muted">Geen thuisnetwerk gevonden. Zit deze PC op wifi of met een kabel aan je router?</span>}
            <div className="row" style={{ gap: 8 }}>
              <button className="btn sm ghost" onClick={reset} disabled={busy}><Icon name="refresh" size={14} /> Nieuwe koppelcode</button>
            </div>
            <span className="small dim">Een nieuwe koppelcode koppelt alle telefoons los. De AI-koppeling en deze instelling zijn vanaf je telefoon niet te wijzigen.</span>
          </div>
        </div>
      )}
    </section>
  );
}

// "AI mag toevoegen": doelen, watchlist-items, flips, stappenplan-vinkjes, cash/bezittingen, sessies, pins en RS3-vinkjes. Alles is ongedaan te maken.
// Wat mag de AI wijzigen? Per onderwerp aan of uit (vroeger één schakelaar "AI mag toevoegen")
function AiPerms({ info, busy, set }) {
  const perms = info.perms || {};
  const topics = info.topics || AI_TOPICS.map(([key, label, about]) => ({ key, label, about }));
  const on = topics.filter((t) => perms[t.key]).length;
  return (
    <div className="col" style={{ gap: 10, padding: 14, borderRadius: 14, background: 'var(--bg2)', border: '1px solid var(--line)' }}>
      <div className="row between wrap" style={{ gap: 12 }}>
        <div className="col" style={{ gap: 2 }}>
          <b>Wat mag de AI wijzigen?</b>
          <span className="small muted">Lezen mag altijd. Zet per onderwerp aan wat de AI op jouw verzoek mag toevoegen of aanpassen bij je actieve account. Elke wijziging zie je meteen in tick., en staat hieronder in het logboek met een knop om hem terug te draaien.</span>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn sm ghost" disabled={busy || on === topics.length} onClick={() => set({ perms: Object.fromEntries(topics.map((t) => [t.key, true])) }, 'De AI mag nu alles wijzigen')}>Alles aan</button>
          <button type="button" className="btn sm ghost" disabled={busy || on === 0} onClick={() => set({ perms: Object.fromEntries(topics.map((t) => [t.key, false])) }, 'De AI kan weer alleen lezen')}>Alles uit</button>
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 8 }}>
        {topics.map((t) => (
          <div key={t.key} className="row between" style={{ gap: 10, padding: '8px 10px', borderRadius: 10, border: '1px solid var(--line)' }}>
            <span className="col" style={{ gap: 0, minWidth: 0 }}><span style={{ fontWeight: 600 }}>{t.label}</span><span className="small dim">{t.about}</span></span>
            <Toggle on={!!perms[t.key]} onChange={(v) => !busy && set({ perms: { [t.key]: v } }, `${t.label}: ${v ? 'de AI mag dit nu wijzigen' : 'alleen lezen'}`)} label={`AI mag ${t.label} wijzigen`} />
          </div>
        ))}
      </div>
    </div>
  );
}

// AI-logboek: elke wijziging via de AI-koppeling, met "Ongedaan maken" per regel
function AiLog() {
  const { update, toast } = useApp();
  const [log, setLog] = useState([]);
  const [all, setAll] = useState(false);
  useEffect(() => {
    const load = () => storeGet('ailog').then((l) => setLog(Array.isArray(l) ? l : []), () => {});
    load();
    window.addEventListener('tick:ailog', load);
    return () => window.removeEventListener('tick:ailog', load);
  }, []);
  if (!log.length) return <span className="small dim">Het logboek is nog leeg: de AI heeft nog niets gewijzigd.</span>;
  const undo = async (e) => {
    const ops = aiOps(e);
    if (!ops) { toast('Deze wijziging kan tick. niet terugdraaien', 'warn'); return; }
    for (const [key, fn] of ops.undo) update(key, fn);
    await markUndone(e.id);
    toast(`Teruggedraaid: ${e.summary}`, 'ok');
  };
  const topicLabel = (k) => AI_TOPICS.find(([t]) => t === k)?.[1];
  const shown = all ? log : log.slice(0, 12);
  return (
    <div className="col" style={{ gap: 6 }}>
      <b className="small">AI-logboek</b>
      {shown.map((e, i) => (
        <div key={e.id || i} className={`row small ailog-row ${e.undoneAt ? 'undone' : ''}`} style={{ gap: 8 }}>
          <span className="mono dim" style={{ width: 118, flex: 'none', whiteSpace: 'nowrap' }}>{new Date(e.at).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
          <span className="tag" style={{ fontSize: 10, padding: '1px 7px' }}>{e.game === 'rs3' ? 'RS3' : 'OSRS'}</span>
          {(topicLabel(e.topic) || e.tool) && <span className="tag" style={{ fontSize: 10, padding: '1px 7px' }} title={e.tool || ''}>{topicLabel(e.topic) || e.tool}</span>}
          <span className="grow trunc" title={e.summary}>{e.summary}</span>
          {e.undoneAt ? <span className="dim">teruggedraaid</span> : aiOps(e) ? <button type="button" className="btn sm ghost" onClick={() => undo(e)}>Ongedaan maken</button> : null}
        </div>
      ))}
      {log.length > shown.length && <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setAll(true)}>Alle {log.length} wijzigingen</button>}
      <span className="small dim">Ongedaan maken werkt op wat er nu in tick. staat: heb je het daarna zelf al aangepast, dan kan het resultaat anders zijn.</span>
    </div>
  );
}

function McpCard() {
  const { toast } = useApp();
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(null);
  const [file, setFile] = useState('');
  const load = () => mcpApi('/api/mcp/info').then(setInfo, (e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  if (err) return <LocalOnly title="AI-koppeling (MCP)" err={err} />;
  if (!info) return null;
  const set = async (body, msg) => {
    setBusy(true);
    try { await mcpApi('/api/mcp/config', body); await load(); if (msg) toast(msg, 'ok'); } catch (e) { toast(e.message, 'warn'); }
    setBusy(false);
  };
  const APPS = { claude: 'Claude Desktop', chatgpt: 'de ChatGPT-desktopapp' };
  const install = async (client, customFile) => {
    setBusy(true);
    try {
      const r = await mcpApi(`/api/mcp/install/${client}`, customFile ? { file: customFile } : {});
      await load();
      setDone({ client, files: r.written });
      toast(`Gekoppeld aan ${APPS[client]}. Sluit de app helemaal af (ook in de tray) en open hem opnieuw.`, 'ok');
    } catch (e) { toast(e.message, 'warn'); }
    setBusy(false);
  };
  const installClaude = (f) => install('claude', f);
  const stdio = JSON.stringify({ mcpServers: { tick: info.stdio } }, null, 2);
  const http = JSON.stringify({ url: info.url, headers: { Authorization: `Bearer ${info.token}` } }, null, 2);
  const copy = (t, what) => navigator.clipboard?.writeText(t).then(() => toast(`${what} gekopieerd`, 'ok'));
  return (
    <section className="card col" style={{ gap: 12 }}>
      <div className="row wrap between" style={{ gap: 12 }}>
        <div className="col" style={{ gap: 2, maxWidth: 640 }}>
          <h3 className="h">AI-koppeling (MCP)</h3>
          <span className="small muted">Laat een AI-app zoals Claude Desktop of de ChatGPT-desktopapp je tick.-data lezen: je account, quest route, bosses, goals, de wiki, GE-prijzen en money-making. Werkt alleen op deze pc. Wat de AI mag wijzigen, zet je hieronder per onderwerp aan.</span>
        </div>
        <Toggle on={info.enabled} onChange={(v) => set({ enabled: v }, v ? 'AI-koppeling staat aan' : 'AI-koppeling staat uit')} label="AI-koppeling" />
      </div>
      {info.enabled && <AiPerms info={info} busy={busy} set={set} />}
      {info.enabled && <AiLog />}
      {info.enabled && (
        <>
          <div className="row wrap" style={{ gap: 8 }}>
            <button className="btn primary" disabled={busy || !info.claudeFound} onClick={() => installClaude()} title={info.claudeFound ? `Schrijft naar ${info.claudeTargets.join(', ')}` : 'Claude Desktop is niet gevonden op deze pc'}>
              <Icon name="spark" size={15} /> Koppel aan Claude Desktop
            </button>
            <button className="btn primary" disabled={busy} onClick={() => install('chatgpt')} title={`Schrijft naar ${info.chatgptTarget}`}>
              <Icon name="spark" size={15} /> Koppel aan ChatGPT
            </button>
            <button className="btn ghost" onClick={() => setShow((v) => !v)}>{show ? 'Verberg' : 'Andere AI-app'} <Icon name={show ? 'minus' : 'plus'} size={14} /></button>
          </div>
          {done && (
            <div className="col small" style={{ gap: 2 }}>
              <span className="up">✓ tick. staat nu in {done.client === 'chatgpt' ? 'de ChatGPT-desktopapp' : 'Claude Desktop'}:</span>
              {done.files.map((f) => <code key={f} className="mono dim" style={{ wordBreak: 'break-all' }}>{f}</code>)}
              <span className="dim">{done.client === 'chatgpt'
                ? 'Sluit ChatGPT helemaal af en open hem opnieuw. tick staat dan onder Instellingen → MCP servers (je kunt daar ook op Restart klikken).'
                : 'Sluit Claude Desktop helemaal af (rechtsklik op het icoon in de tray → Afsluiten) en open hem opnieuw.'}</span>
            </div>
          )}
          {!done && (
            <div className="col small dim" style={{ gap: 2 }}>
              {info.claudeFound && <span>Claude Desktop: <code className="mono" style={{ wordBreak: 'break-all' }}>{info.claudeTargets.join(', ')}</code></span>}
              <span>ChatGPT-desktopapp: <code className="mono" style={{ wordBreak: 'break-all' }}>{info.chatgptTarget}</code>{!info.chatgptFound && ' (ChatGPT niet gevonden; het bestand wordt aangemaakt)'}</span>
            </div>
          )}
          {!info.claudeFound && <span className="small dim">Claude Desktop is niet automatisch gevonden. Gebruik je Claude, vul dan onder “Andere AI-app” zelf het pad naar claude_desktop_config.json in.</span>}
          {!info.bundle && <span className="small down">Een deel van de AI-functies ontbreekt in deze installatie (money-making, diaries, stappenplan, prijzen). Draai rebuild-tick.bat of installeer de nieuwste versie.</span>}
          {show && (
            <div className="col" style={{ gap: 10 }}>
              <div className="col" style={{ gap: 6 }}>
                <b className="small">Claude Desktop staat ergens anders?</b>
                <div className="row" style={{ gap: 8 }}>
                  <input className="input grow" style={{ height: 36 }} placeholder="Pad naar claude_desktop_config.json" value={file} onChange={(e) => setFile(e.target.value)} />
                  <button className="btn sm" disabled={busy || !file.trim()} onClick={() => installClaude(file)}>Koppel</button>
                </div>
                <span className="small dim">Tip: zoek in Verkenner in AppData naar claude_desktop_config.json en kopieer het pad (Shift + rechtsklik → Kopiëren als pad).</span>
              </div>
              <div className="col" style={{ gap: 6 }}>
                <div className="row between"><b className="small">Voor apps met een MCP-configbestand (stdio), zoals Claude Desktop</b><button className="btn sm ghost" onClick={() => copy(stdio, 'Configuratie')}><Icon name="plus" size={12} /> Kopieer</button></div>
                <pre className="mcp-code">{stdio}</pre>
                <span className="small dim">{info.stdio.env ? 'tick. hoeft niet open te staan: de AI-app start tick. zelf op de achtergrond als dat nodig is.' : 'In de browserversie moet tick. (start-tick.bat) draaien terwijl je de AI gebruikt.'}</span>
              </div>
              <div className="col" style={{ gap: 6 }}>
                <div className="row between"><b className="small">Voor apps die een MCP-URL met header ondersteunen (Streamable HTTP)</b><button className="btn sm ghost" onClick={() => copy(http, 'URL en sleutel')}><Icon name="plus" size={12} /> Kopieer</button></div>
                <pre className="mcp-code">{http}</pre>
                <span className="small dim">Werkt alleen terwijl tick. draait. De poort kan veranderen als 5180 bezet is.</span>
              </div>
            </div>
          )}
          <div className="row wrap between small" style={{ gap: 8 }}>
            <details className="dim"><summary style={{ cursor: 'pointer' }}>{info.tools.length} functies: {info.tools.filter((t) => !t.write).length} om te lezen, {info.tools.filter((t) => t.write).length} om toe te voegen{info.prompts ? `, ${info.prompts} snelle vragen` : ''}</summary><span>{info.tools.map((t) => t.title).join(' · ')}</span></details>
            <button className="btn sm ghost" disabled={busy} onClick={() => set({ newToken: true }, 'Nieuwe sleutel gemaakt. Koppel je AI-app opnieuw.')} title="Maakt de oude sleutel ongeldig"><Icon name="refresh" size={12} /> Nieuwe sleutel</button>
          </div>
        </>
      )}
    </section>
  );
}

// "Vraag AI": je vaste instructies (coachprofiel) en in welke app (Claude of ChatGPT) de knop standaard opent
function ClaudeCard() {
  const { settings, update, toast } = useApp();
  const c = settings.claude || {};
  const [text, setText] = useState(c.profile ?? DEFAULT_PROFILE);
  const set = (patch) => update('settings', (s) => ({ ...s, claude: { ...(s.claude || {}), ...patch } }));
  const dirty = text !== (c.profile ?? DEFAULT_PROFILE);
  const seg = (key, opts) => (
    <div className="seg" role="group" style={{ flexWrap: 'wrap', maxWidth: '100%' }}>
      {opts.map(([v, l, t]) => <button key={v} type="button" title={t} className={(c[key] || 'auto') === v ? 'on' : ''} onClick={() => set({ [key]: v })}>{l}</button>)}
    </div>
  );
  return (
    <section className="card col" style={{ gap: 12 }}>
      <div className="col" style={{ gap: 2 }}>
        <h3 className="h">Vraag AI (Claude of ChatGPT)</h3>
        <span className="small muted">De knop <b>Vraag AI</b> (bovenin, of Ctrl+J) maakt een vraag met de context van de pagina waar je bent, voor Claude of ChatGPT (ook de Codex-app). Je vaste instructies hieronder staan bovenaan elke vraag.</span>
      </div>
      <label className="field">Coachprofiel
        <textarea className="input" rows={5} value={text} onChange={(e) => setText(e.target.value)} style={{ resize: 'vertical', lineHeight: 1.5 }} />
      </label>
      <div className="row wrap" style={{ gap: 8 }}>
        <button type="button" className="btn sm primary" disabled={!dirty} onClick={() => { set({ profile: text }); toast('Coachprofiel opgeslagen', 'ok'); }}><Icon name="check" size={14} /> Opslaan</button>
        <button type="button" className="btn sm ghost" onClick={() => { setText(DEFAULT_PROFILE); set({ profile: DEFAULT_PROFILE }); toast('Standaardtekst teruggezet', 'ok'); }}><Icon name="refresh" size={13} /> Standaardtekst</button>
      </div>
      <div className="row wrap between" style={{ gap: 10 }}>
        <span className="small">Soort vraag</span>
        {seg('mode', [['auto', 'Automatisch', 'Met tick-tools als je een desktopapp gebruikt (Claude of ChatGPT) en de AI-koppeling aan staat, anders een momentopname'], ['mcp', 'Met tick-tools', 'Korte vraag; de AI haalt alles zelf op met de tick-tools'], ['snapshot', 'Momentopname', 'Stuurt een korte momentopname van je data mee (max. ~2.500 tekens)']])}
      </div>
      <div className="row wrap between" style={{ gap: 10 }}>
        <span className="small">Openen in</span>
        {seg('openIn', [['auto', 'Automatisch', 'Op de pc met de AI-koppeling aan: de Claude-app (of de ChatGPT-app als je geen Claude hebt), anders claude.ai'], ['desktop', 'Claude-app', 'De Claude-desktopapp (claude://). Vult je vraag in; je verstuurt hem zelf.'], ['web', 'claude.ai', 'claude.ai in je browser (ook op je telefoon)'], ['chatgpt', 'ChatGPT-app', 'De ChatGPT-desktopapp met Codex (codex://new). Vult je vraag in; je verstuurt hem zelf. Gebruikt dezelfde AI-koppeling.'], ['chatgptweb', 'chatgpt.com', 'chatgpt.com in je browser (ook op je telefoon), zonder tick-tools']])}
      </div>
      <span className="small dim">Sleutels, je koppelcode, paden en IP-adressen gaan nooit mee. Cash en bezittingen alleen vanaf Vermogen en de GE-terminal, en dan afgerond.</span>
    </section>
  );
}

export default function Settings() {
  const { settings, update, toast, journal, goals, allGoals, watchlist, history } = useApp();
  const askNotify = async (on) => {
    if (on && 'Notification' in window && Notification.permission !== 'granted') {
      const r = await Notification.requestPermission();
      if (r !== 'granted') { toast('Meldingen zijn geweigerd in je browser', 'warn'); return; }
    }
    update('settings', (s) => ({ ...s, notify: on }));
  };
  const exportAll = () => {
    // Alle doelen, van al je accounts (goals uit de context zijn alleen die van het actieve account)
    const blob = new Blob([JSON.stringify({ settings, journal, goals: allGoals, watchlist, history, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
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

  return (
    <div className="page">
      <PageHead eyebrow={<><span>tick.</span><span className="dim">alles staat lokaal op je pc</span></>} title="Instellingen" sub="Je accounts, meldingen en data" />
      <section className="grid g2">
        <AccountsCard g="osrs" />
        <AccountsCard g="rs3" />
      </section>
      <section className="card row wrap between" style={{ gap: 16 }}>
        <div className="col" style={{ gap: 4, maxWidth: 640 }}><h3 className="h">Legacy layout</h3><span className="small muted">Zet dit aan als je liever het oude ontwerp gebruikt, met het menu links en je eigen thema en kleuren. Je data blijft hetzelfde en je kunt altijd wisselen.</span></div>
        <Toggle on={!isV3(settings)} onChange={(v) => update('settings', (s) => ({ ...s, ui: v ? 'v2' : 'v3' }))} label="Legacy layout" />
      </section>
      {isV3(settings) && (
        <section className="card row wrap between" style={{ gap: 16 }}>
          <div className="col" style={{ gap: 4, maxWidth: 640 }}><h3 className="h">Jouw plek in RS3</h3><span className="small muted">Automatisch volgt het beeld wat je doet: de skill die je traint, of de boss of quest die je bekijkt. Kies een vaste plek als je er één het mooist vindt.</span></div>
          <select className="input" style={{ width: 300 }} aria-label="Jouw plek in RS3" value={fixedPlace(settings) || 'auto'} onChange={(e) => update('settings', (s) => ({ ...s, place: e.target.value }))}>
            <option value="auto">Automatisch</option>
            {Object.entries(SKILL_PLACES).map(([s, p]) => <option key={s} value={s}>{p.place} ({s})</option>)}
          </select>
        </section>
      )}
      {isV3(settings) && (
        <section className="card col" style={{ gap: 14 }}>
          <h3 className="h">Sfeer</h3>
          {[['motion', 'Beweging', 'Sneeuw, vonken, mist en een groot moment bij een level-up. Stopt vanzelf als je tick. niet voor je hebt.', settings.motion !== 'rust', (v) => (v ? 'dyn' : 'rust')],
            ['daylight', 'Dag en nacht', 'Het licht volgt je eigen klok.', settings.daylight !== false, (v) => v],
            ['seasons', 'Seizoenen', 'Van kerst en oud en nieuw tot zomer en Halloween, op de datum.', settings.seasons !== false, (v) => v]].map(([k, l, t, on, to]) => (
            <div key={k} className="row between" style={{ gap: 16 }}><span className="col" style={{ gap: 2 }}><b>{l}</b><span className="small muted">{t}</span></span><Toggle on={on} onChange={(v) => update('settings', (s) => ({ ...s, [k]: to(v) }))} label={l} /></div>
          ))}
        </section>
      )}
      {!isV3(settings) && <ThemeCard />}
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
        <span className="muted small">{(journal || []).length} flips · {(goals || []).length} doelen · {Object.values(watchlist || {}).flat().length} watchlist-items · alles staat lokaal in <span className="mono">RSBuddy/data/*.json</span></span>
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
