// Instellingen (nieuw ontwerp): zeven groepen met hun stand erbij, één zin uitleg per instelling, en zoeken.
import { useEffect, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { SKILL_PLACES, fixedPlace } from '../../lib/places.js';
import { useScene } from '../../lib/scene.js';
import { skillScene } from '../../lib/world.js';
import { virtualOn } from '../../lib/vlevels.js';
import { VERSION } from '../../lib/changelog.js';
import { DEFAULT_PROFILE } from '../../lib/askClaude.js';
import { AI_TOPICS } from '../../lib/aiops.js';
import { openWhatsNew } from '../WhatsNew.jsx';
import BackupCard from '../BackupCard.jsx';
import { AccountsCard, UpdateCard, LanCard, LocalOnly, AiLog, McpOther, mcpApi } from '../SettingsCards.jsx';
import { Toggle } from '../ui.jsx';
import { fallImg } from './GoalWall.jsx';
import { lang } from '../../lib/lang.js';
import { setLang } from '../../lib/setlang.js';
import { pic } from '../../lib/pic.js';

const Pick = ({ label, value, options, onChange }) => <div className="wst-pick" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>;
function Hit({ text, q }) {
  const i = q ? String(text).toLowerCase().indexOf(q.toLowerCase()) : -1;
  return i < 0 ? text : <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}
const Row = ({ r, q }) => <div className="pf-row"><div><b><Hit text={r.l} q={q} /></b>{r.t && <span><Hit text={r.t} q={q} /></span>}</div>{r.c}</div>;

function Places() {
  const { settings, update } = useApp();
  const [all, setAll] = useState(false);
  const cur = fixedPlace(settings) || 'auto', list = Object.entries(SKILL_PLACES);
  const set = (v) => update('settings', (s) => ({ ...s, place: v }));
  const first = ['Necromancy', 'Attack', 'Slayer', 'Prayer', 'Magic', 'Crafting', 'Mining'], shown = all ? list : list.filter(([s]) => first.includes(s) || s === cur);
  return (<>
    <p>Laat het beeld meebewegen met wat je doet, of kies een vaste plek.</p>
    <div className="pf-places" role="group" aria-label="Jouw plek in RS3"><button type="button" aria-pressed={cur === 'auto'} onClick={() => set('auto')}><img src="/api/art/rs3-vandaag-start" alt="" onError={fallImg} />Automatisch</button>
      {shown.map(([s, p]) => <button key={s} type="button" aria-pressed={cur === s} title={s} onClick={() => set(s)}><img {...pic(`/api/art/rs3-skill-${s.toLowerCase()}`)} alt="" loading="lazy" onError={fallImg} />{p.place}</button>)}</div>
    <button type="button" className="btn" onClick={() => setAll(!all)}>{all ? 'Toon minder' : `Toon alle ${list.length} plekken`}</button>
  </>);
}

function AiPane({ info, err, load }) {
  const { settings, update, toast } = useApp();
  const [busy, setBusy] = useState(false), [open, setOpen] = useState(null), [done, setDone] = useState(null);
  const c = settings.claude || {};
  const [text, setText] = useState(c.profile ?? DEFAULT_PROFILE);
  const setC = (patch) => update('settings', (s) => ({ ...s, claude: { ...(s.claude || {}), ...patch } }));
  const set = async (body, msg) => { setBusy(true); try { await mcpApi('/api/mcp/config', body); await load(); if (msg) toast(msg, 'ok'); } catch (e) { toast(e.message, 'warn'); } setBusy(false); };
  const install = async (client, file) => {
    setBusy(true);
    try { const r = await mcpApi(`/api/mcp/install/${client}`, file ? { file } : {}); await load(); setDone({ client, files: r.written }); toast('Gekoppeld. Sluit de app helemaal af, ook in de tray, en open hem opnieuw.', 'ok'); } catch (e) { toast(e.message, 'warn'); }
    setBusy(false);
  };
  const more = (k, l, t, b) => <div className="pf-row"><div><b>{l}</b><span>{t}</span></div><button type="button" className="btn" aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)}>{open === k ? 'Sluiten' : b}</button></div>;
  const topics = info?.topics || AI_TOPICS.map(([key, label, about]) => ({ key, label, about }));
  return (<>
    {err ? <LocalOnly title="AI-koppeling" err={err} /> : info && <>
      <Row r={{ l: 'AI-koppeling', t: 'Je AI leest je levels, goals en prijzen. Dat blijft op deze pc.', c: <Toggle on={info.enabled} onChange={(v) => set({ enabled: v }, v ? 'AI-koppeling staat aan' : 'AI-koppeling staat uit')} label="AI-koppeling" /> }} />
      {info.enabled && <>
        <div className="pf-apps">{[['claude', 'Claude', info.claudeFound ? 'Gevonden op deze pc' : 'Niet gevonden op deze pc', !info.claudeFound], ['chatgpt', 'ChatGPT', info.chatgptFound ? 'Gevonden op deze pc' : 'Niet gevonden, maar koppelen kan', false]].map(([k, l, t, off]) => <div key={k}><b>{l}</b><span>{t}</span><button type="button" className="btn" disabled={busy || off} onClick={() => install(k)}>Koppel {l}</button></div>)}</div>
        {done && <p className="up">tick. staat nu in {done.client === 'chatgpt' ? 'ChatGPT' : 'Claude'}. Sluit die app helemaal af, ook in de tray, en open hem opnieuw.</p>}
        {!info.bundle && <p className="down">Een deel van de AI-functies ontbreekt in deze installatie. Installeer de nieuwste versie.</p>}
        <div className="pf-perm"><b>Wat mag je AI aanpassen?</b><span>Lezen mag altijd.</span><div>{topics.map((t) => <button key={t.key} type="button" disabled={busy} title={t.about} aria-label={`AI mag ${t.label} wijzigen`} aria-pressed={!!info.perms?.[t.key]} onClick={() => set({ perms: { [t.key]: !info.perms?.[t.key] } })}>{t.label}</button>)}</div></div>
        {more('log', 'Wat je AI veranderde', 'Per regel terug te draaien.', 'Bekijk logboek')}{open === 'log' && <div className="pf-open"><AiLog /></div>}
      </>}
    </>}
    <Row r={{ l: 'Vraag AI opent in', c: <Pick label="Vraag AI opent in" value={c.openIn || 'auto'} onChange={(v) => setC({ openIn: v })} options={[['auto', 'Automatisch'], ['desktop', 'Claude'], ['web', 'claude.ai'], ['chatgpt', 'ChatGPT'], ['chatgptweb', 'chatgpt.com']]} /> }} />
    <Row r={{ l: 'Wat gaat er mee?', t: 'Tools: je AI haalt het zelf op. Momentopname: tick. stuurt een korte samenvatting.', c: <Pick label="Soort vraag" value={c.mode || 'auto'} onChange={(v) => setC({ mode: v })} options={[['auto', 'Automatisch'], ['mcp', 'Tools'], ['snapshot', 'Momentopname']]} /> }} />
    {more('txt', 'Je vaste instructies', 'Staan bovenaan elke vraag.', 'Aanpassen')}
    {open === 'txt' && <div className="pf-open"><textarea className="input" rows={6} aria-label="Vaste instructies" value={text} onChange={(e) => setText(e.target.value)} /><div className="row wrap" style={{ gap: 8 }}><button type="button" className="btn primary" disabled={text === (c.profile ?? DEFAULT_PROFILE)} onClick={() => { setC({ profile: text }); toast('Instructies opgeslagen', 'ok'); }}>Opslaan</button><button type="button" className="btn" onClick={() => { setText(DEFAULT_PROFILE); setC({ profile: DEFAULT_PROFILE }); }}>Standaardtekst</button></div></div>}
    {info?.enabled && more('other', 'Andere app of nieuwe sleutel', 'Voor wie het zelf wil instellen.', 'Openen')}
    {open === 'other' && info?.enabled && <div className="pf-open"><McpOther info={info} busy={busy} installClaude={(f) => install('claude', f)} /><p>{info.tools.length} functies: {info.tools.map((x) => x.title).join(', ')}.</p><button type="button" className="btn" disabled={busy} onClick={() => set({ newToken: true }, 'Nieuwe sleutel gemaakt. Koppel je AI-app opnieuw.')}>Nieuwe sleutel</button></div>}
  </>);
}

export default function Prefs({ part, askNotify, exportAll }) {
  const { settings, update, toast, game } = useApp();
  const [sel, setSel] = useState(part || 'account'), [q, setQ] = useState('');
  useEffect(() => { if (part) setSel(part); }, [part]);
  const mcp = useAsync(() => mcpApi('/api/mcp/info'), []), lan = useAsync(() => mcpApi('/api/lan/info'), []);
  const [fresh, setFresh] = useState(null);
  const loadMcp = () => mcpApi('/api/mcp/info').then(setFresh);
  const info = fresh || mcp.data;
  const set = (patch) => update('settings', (s) => ({ ...s, ...patch }));
  const tg = (l, t, on, f) => ({ l, t, c: <Toggle on={on} onChange={f} label={l} /> });
  const place = fixedPlace(settings);
  useScene(game === 'rs3' && place ? skillScene(place) : null);
  const acct = settings.acct?.[game] || {}, name = game === 'osrs' ? settings.osrsName : settings.rs3Name, G = game === 'osrs' ? 'OSRS' : 'RS3';
  const same = (a) => String(a.name || '').trim().toLowerCase() === String(name || '').trim().toLowerCase();
  const flag = (patch) => update('settings', (s) => ({ ...s, acct: { ...(s.acct || {}), [game]: { ...(s.acct?.[game] || {}), ...patch } }, accounts: { ...(s.accounts || {}), [game]: (s.accounts?.[game] || []).map((a) => (same(a) ? { ...a, ...patch } : a)) } }));
  const v = (g) => (on) => update('settings', (s) => ({ ...s, virtualLevels: { ...(s.virtualLevels || {}), [g]: on } }));
  const go = (l, t, k) => ({ l, t, go: k, c: <button type="button" className="btn" onClick={() => { setSel(k); setQ(''); }}>Open</button> });

  const parts = {
    account: { n: 'Account', st: name ? `${name}, ${acct.members === false ? 'F2P' : 'Members'}${acct.iron ? ', ironman' : ''}` : 'Nog geen account', rows: [
      ...(name ? [{ l: 'Lidmaatschap', t: `Voor ${name} in ${G}.`, c: <Pick label="Members of F2P" value={acct.members === false ? 'f2p' : 'mem'} options={[['mem', 'Members'], ['f2p', 'F2P']]} onChange={(x) => flag({ members: x === 'mem' })} /> }, tg('Ironman', 'Geen GE-flips of koopmethodes in je advies.', !!acct.iron, (on) => flag({ iron: on }))] : [])],
    top: <div className="pf-accts"><AccountsCard g={game} lean /><AccountsCard g={game === 'rs3' ? 'osrs' : 'rs3'} lean /></div>, find: [go('Account toevoegen of wisselen', 'RSN van RS3 of OSRS.', 'account')] },
    look: { n: 'Uiterlijk', st: game === 'rs3' ? (place ? SKILL_PLACES[place].place : 'Beeld volgt wat je doet') : settings.motion === 'rust' ? 'Rustig' : 'Met beweging', top: game === 'rs3' ? <Places /> : null, rows: [
      { l: 'Taal', t: 'De app opent even opnieuw.', c: <Pick label="Taal" value={lang} options={[['nl', 'Nederlands'], ['en', 'English']]} onChange={(l) => l !== lang && setLang(l)} /> },
      tg('Beweging', 'Sneeuw, vonken en een groot moment bij een level-up.', settings.motion !== 'rust', (on) => set({ motion: on ? 'dyn' : 'rust' })),
      tg('Dag en nacht', 'Het licht volgt je eigen klok.', settings.daylight !== false, (on) => set({ daylight: on })),
      tg('Seizoenen', 'Van kerst tot zomer, op de datum.', settings.seasons !== false, (on) => set({ seasons: on })),
      tg('Legacy layout', 'Het oude ontwerp, met menu links en je eigen kleuren.', false, () => set({ ui: 'v2' }))], find: game === 'rs3' ? [go('Achtergrond en plek', 'Kies een vaste plek in Gielinor.', 'look')] : [] },
    sound: { n: 'Geluid en meldingen', st: `Muziek ${settings.music?.on ? 'aan' : 'uit'}, meldingen ${settings.notify ? 'aan' : 'uit'}`, rows: [
      tg('RuneScape-muziek', 'Volume en nummer regel je bovenin.', !!settings.music?.on, (on) => update('settings', (s) => ({ ...s, music: { vol: 0.35, ...(s.music || {}), on } }))),
      tg('Windows-meldingen', 'Bij een prijsalert, zolang tick. open staat.', !!settings.notify, askNotify)] },
    game: { n: 'Levels en GE-tax', st: `Virtual levels ${virtualOn(settings, game) ? 'aan' : 'uit'}`, rows: [
      tg('Virtual levels in RS3', 'Tel door tot 120. Eisen gebruiken altijd je echte level.', virtualOn(settings, 'rs3'), v('rs3')),
      tg('Virtual levels in OSRS', 'Tel door tot 126.', virtualOn(settings, 'osrs'), v('osrs')),
      { l: 'GE-tax in RS3', t: 'Percentage bij verkoop. Jagex rekent sinds 2023 in beide games 2%, dus dat is de standaard.', c: <input className="input" style={{ width: 90 }} type="number" min="0" max="10" step="0.5" aria-label="GE-tax in RS3" value={settings.rs3TaxPct ?? 0} onChange={(e) => set({ rs3TaxPct: Math.max(0, Math.min(10, Number(e.target.value) || 0)) })} /> }] },
    ai: { n: 'AI', st: info ? (info.enabled ? 'Koppeling aan' : 'Koppeling uit') : 'Claude of ChatGPT', top: <AiPane info={info} err={mcp.error?.message} load={loadMcp} />, rows: [], find: [go('AI-koppeling', 'Claude of ChatGPT (Codex) koppelen.', 'ai'), go('Wat je AI mag aanpassen', 'Per onderwerp aan of uit.', 'ai'), go('Vaste instructies', 'Staan bovenaan elke vraag.', 'ai')] },
    phone: { n: 'Telefoon', st: lan.data ? (lan.data.enabled ? 'Aan' : 'Uit') : 'Via je eigen wifi', top: <><p>Open tick. op je telefoon via je eigen wifi, zonder account.</p><LanCard /></>, rows: [], find: [go('tick. op je telefoon', 'Koppelen met een QR-code.', 'phone')] },
    data: { n: 'Back-ups en updates', st: `Versie ${VERSION}`, rows: [
      { l: 'Wat is er nieuw?', t: `Je hebt versie ${VERSION}.`, c: <button type="button" className="btn" onClick={openWhatsNew}>Bekijk</button> },
      { l: 'Werkt er iets niet?', t: 'Test de wiki, prijzen en je account.', c: <a className="btn" href="#/diag">Start diagnose</a> },
      { l: 'Je data als leesbaar bestand', t: 'Settings, goals en flips in .json.', c: <button type="button" className="btn" onClick={exportAll}>Exporteer</button> },
      { l: 'Zoekgeschiedenis', c: <button type="button" className="btn" onClick={() => { update('history', []); toast('Geschiedenis gewist', 'ok'); }}>Wissen</button> }],
    top: <>{window.tick?.desktop && <UpdateCard />}<BackupCard /></>, after: <p className="wst-small">Data van de RuneScape Wiki en Old School RuneScape Wiki (CC BY-NC-SA 3.0), de officiële hiscores en WikiSync. tick. leest alleen en doet niets in de game. Alles staat op je eigen pc.</p>, find: [go('Back-up maken of terugzetten', 'Ook naar een eigen map of een nieuwe pc.', 'data'), ...(window.tick?.desktop ? [go('Updates', 'Zoeken en installeren.', 'data')] : [])] },
  };
  const cur = parts[sel] || parts.account, term = q.trim();
  const hits = term ? Object.values(parts).flatMap((p) => [...(p.find || []), ...p.rows].filter((r) => `${r.l} ${r.t || ''} ${p.n}`.toLowerCase().includes(term.toLowerCase()))) : [];
  return (
    <div className="page pf">
      <header className="pf-hd"><h1>Instellingen</h1><input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Wat wil je aanpassen?" aria-label="Zoek een instelling" /></header>
      <div className="pf-grid">
        <nav aria-label="Groepen">{Object.entries(parts).map(([k, p]) => <button key={k} type="button" aria-current={!term && p === cur ? 'true' : undefined} onClick={() => { setSel(k); setQ(''); }}><b>{p.n}</b><span>{p.st}</span></button>)}</nav>
        <section className="pf-pane" aria-live="polite">
          {term ? <><h2>{hits.length ? `${hits.length} gevonden` : 'Niets gevonden'}</h2>{hits.length ? hits.map((r, i) => <Row key={r.l + i} r={r} q={term} />) : <p>Probeer een ander woord, zoals muziek, ironman of back-up.</p>}</>
            : <div key={sel}><h2>{cur.n}</h2>{cur.top}{cur.rows.map((r) => <Row key={r.l} r={r} />)}{cur.after}</div>}
        </section>
      </div>
    </div>
  );
}
