// "Vraag AI": de dialoog met de prompt (bewerkbaar), en de knoppen om hem te openen in Claude of ChatGPT (ook de Codex-app) of te kopiëren.
// Openen kan via de vaste knop in de bovenbalk (Ctrl+J), of via een kleine knop op een kaart of rij (<AskButton>).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useRoute } from '../lib/router.js';
import { rs3Combat, osrsCombat } from '../lib/xp.js';
import { Icon } from './ui.jsx';
import { DEFAULT_PROFILE, buildPrompt, aiLink, currentAsk, openAi, askClaude, TARGETS, targetOf } from '../lib/askClaude.js';

const PAGE_TITLES = {
  '': 'Dashboard', progress: 'Progress', play: 'Play now', path: 'Pathway', map: 'Map', diaries: 'Achievements', sessions: 'Sessions', radar: 'Unlock radar',
  ge: 'GE-terminal', market: 'Market radar', wealth: 'Wealth', quests: 'Quests', skills: 'Skill guides', wiki: 'Wiki', money: 'Money making', pvm: 'PvM',
  gear: 'Gear-advisor', goals: 'Goals', tools: 'Calculators', invention: 'Invention', archaeology: 'Archaeology', clues: 'Clue helper', cape: 'Comp cape', settings: 'Instellingen', diag: 'Diagnose',
};

// Is de AI-koppeling aan? (Alleen op de pc zelf te zien; op de telefoon antwoordt de server met 403.)
let mcpCache = null;
async function mcpInfo() {
  if (mcpCache && Date.now() - mcpCache.at < 60e3) return mcpCache;
  try {
    const r = await fetch('/api/mcp/info', { headers: { 'X-Tick': '1' } });
    const j = r.ok ? await r.json() : null;
    mcpCache = { at: Date.now(), enabled: !!j?.enabled, secrets: j?.token ? [j.token] : [], claude: !!j?.claudeFound, chatgpt: !!j?.chatgptFound };
  } catch { mcpCache = { at: Date.now(), enabled: false, secrets: [] }; }
  return mcpCache;
}

// Wat er over je account altijd mee mag in een momentopname
function accountLines(game, player, levels, settings) {
  const d = player.data;
  if (!d) return [];
  const lv = levels || {};
  const combat = game === 'rs3' ? rs3Combat(lv) : osrsCombat(lv);
  const acct = settings.acct?.[game] || {};
  return [
    `${game === 'rs3' ? 'RuneScape 3' : 'Old School'}-account: total level ${d.total?.level ?? '?'}, combat ${combat ?? '?'}${acct.iron ? ', ironman' : ''}${acct.members === false ? ', F2P' : ''}`,
  ];
}

// Waar de vraag standaard heen gaat: wat je koos (Instellingen of de laatste keer in de dialoog), anders automatisch:
// op de pc met de AI-koppeling aan de desktopapp die er is (Claude, anders ChatGPT), anders claude.ai
export function resolveMode(settings, { desktop, mcp, claude = true, chatgpt = false, mobile = false }) {
  const c = settings.claude || {};
  let target = TARGETS[c.openIn] ? c.openIn : desktop && mcp ? (claude || !chatgpt ? 'desktop' : 'chatgpt') : 'web';
  // Op je telefoon bestaat de ChatGPT-desktopapp (codex://) niet: dan chatgpt.com (opent in de ChatGPT-app als je die hebt)
  if (mobile && target === 'chatgpt') target = 'chatgptweb';
  const withTools = c.mode === 'mcp' ? true : c.mode === 'snapshot' ? false : targetOf(target).tools && mcp;
  return { target, withTools };
}

export function AskButton({ ask, label, className = '', title = 'Vraag AI' }) {
  return (
    <button type="button" className={`btn sm ${label ? 'ghost' : 'icon ghost'} ask-btn ${className}`} title={title} aria-label={title}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); askClaude(typeof ask === 'function' ? ask() : ask); }}>
      <Icon name="chat" size={14} />{label ? ` ${label}` : null}
    </button>
  );
}

export function AskTopButton() {
  return (
    <button type="button" className="btn sm icon" onClick={() => askClaude(null)} aria-label="Vraag AI" title="Vraag AI (Ctrl+J): een vraag over deze pagina aan Claude of ChatGPT, met de context erbij">
      <Icon name="chat" size={16} />
    </button>
  );
}

export default function AskClaudeDialog() {
  const { game, player, levels, settings, toast, update } = useApp();
  const route = useRoute();
  const [spec, setSpec] = useState(null);
  const [vraag, setVraag] = useState('');
  const [mcp, setMcp] = useState({ enabled: false, secrets: [] });
  const [mode, setMode] = useState({ target: 'web', withTools: false });
  const [edited, setEdited] = useState(null);
  const area = useRef(null);
  const desktop = !!window.tick?.desktop;

  // Openen: met een eigen vraag (kaart/rij) of met wat de pagina registreerde
  useEffect(() => {
    const open = async (e) => {
      const page = route.parts[0] || '';
      const base = { pagina: page, titel: PAGE_TITLES[page] || 'tick.', vragen: [], context: {}, data: [], tools: [] };
      const reg = e?.detail || currentAsk() || {};
      const s = { ...base, ...reg, pagina: reg.pagina || page };
      const info = await mcpInfo();
      setMcp(info);
      setMode(resolveMode(settings, { desktop, mcp: info.enabled, claude: info.claude, chatgpt: info.chatgpt, mobile: /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) }));
      setSpec(s);
      setVraag(s.vraag || s.vragen?.[0] || '');
      setEdited(null);
    };
    const onAsk = (e) => { open(e); };
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'j') { e.preventDefault(); open(null); }
    };
    window.addEventListener('tick:ask', onAsk);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('tick:ask', onAsk); window.removeEventListener('keydown', onKey); };
  }, [route.parts, settings, desktop]);

  useEffect(() => {
    if (!spec) return undefined;
    const k = (e) => e.key === 'Escape' && setSpec(null);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [spec]);

  const generated = useMemo(() => {
    if (!spec) return '';
    const profiel = settings.claude?.profile ?? DEFAULT_PROFILE;
    const data = [...accountLines(game, player, levels, settings), ...(spec.data || [])];
    return buildPrompt({ ...spec, vraag, data, mcp: mode.withTools, profiel, secrets: mcp.secrets });
  }, [spec, vraag, mode.withTools, settings, game, player, levels, mcp.secrets]);

  if (!spec) return null;
  const prompt = edited ?? generated;
  const T = targetOf(mode.target);
  const link = aiLink(prompt, { target: mode.target });
  const close = () => setSpec(null);
  const copy = async () => { if (!navigator.clipboard) throw new Error('geen klembord'); await navigator.clipboard.writeText(prompt); };
  const go = async () => {
    try {
      if (link.tooLong) {
        await copy();
        toast('De vraag is te lang voor een link: hij staat op je klembord. Plak hem in de lege chat (Ctrl+V).', 'info');
      }
      await openAi(link.url);
      close();
    } catch (e) { toast(`Openen lukte niet: ${e.message}`, 'warn'); }
  };
  const setOpt = (patch) => { setMode((m) => ({ ...m, ...patch })); setEdited(null); };
  // Een andere app kiezen: onthouden voor de volgende keer, en de soort vraag laten meebewegen (tools alleen in een desktopapp)
  const pickTarget = (t) => {
    const withTools = settings.claude?.mode === 'mcp' ? true : settings.claude?.mode === 'snapshot' ? false : TARGETS[t].tools && mcp.enabled;
    setOpt({ target: t, withTools });
    update('settings', (s) => ({ ...s, claude: { ...(s.claude || {}), openIn: t } }));
  };

  return (
    <div className="firstrun" role="dialog" aria-modal="true" aria-labelledby="ask-title" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="firstrun-card ask-card rise">
        <div className="row between" style={{ width: '100%' }}>
          <span className="row" style={{ gap: 10 }}>
            <Icon name="chat" size={20} style={{ color: 'var(--acc)' }} />
            <span className="col" style={{ gap: 0, textAlign: 'left' }}>
              <span id="ask-title" className="eyebrow">Vraag AI · {T.app}</span>
              <span className="small dim">{spec.titel}</span>
            </span>
          </span>
          <button type="button" className="btn sm icon ghost" onClick={close} aria-label="Sluiten"><Icon name="x" size={16} /></button>
        </div>

        {spec.vragen?.length > 0 && (
          <div className="row wrap" style={{ gap: 6, width: '100%' }}>
            {spec.vragen.slice(0, 2).map((q) => <button key={q} type="button" className={`chip ask-chip ${vraag === q ? 'on' : ''}`} onClick={() => { setVraag(q); setEdited(null); }}>{q}</button>)}
          </div>
        )}
        <label className="field" style={{ width: '100%' }}>Je vraag
          <textarea className="input ask-q" rows={2} value={vraag} onChange={(e) => { setVraag(e.target.value); setEdited(null); }} placeholder="Typ je eigen vraag…" autoFocus />
        </label>

        <div className="row wrap between" style={{ gap: 10, width: '100%' }}>
          <div className="seg" role="group" aria-label="Soort prompt">
            <button type="button" className={mode.withTools ? 'on' : ''} onClick={() => setOpt({ withTools: true })} title="De AI haalt alles zelf op met de tick-tools (alleen in de Claude- of ChatGPT-desktopapp met de AI-koppeling)">Met tick-tools</button>
            <button type="button" className={!mode.withTools ? 'on' : ''} onClick={() => setOpt({ withTools: false })} title="Stuurt een korte momentopname van je data mee, voor Claude zonder koppeling (bijv. op je telefoon)">Momentopname</button>
          </div>
          <div className="seg" role="group" aria-label="Openen in" style={{ flexWrap: 'wrap', maxWidth: '100%' }}>
            {Object.entries(TARGETS).map(([k, t]) => (
              <button key={k} type="button" className={mode.target === k ? 'on' : ''} onClick={() => pickTarget(k)}
                title={t.tools ? `${t.label}: vult je vraag in, je verstuurt hem zelf. Kan de tick-tools gebruiken als de AI-koppeling in die app staat.` : `${t.label} in je browser (ook op je telefoon), zonder tick-tools`}>{t.label}</button>
            ))}
          </div>
        </div>
        {mode.withTools && !mcp.enabled && <span className="small warn-txt" style={{ width: '100%' }}>De AI-koppeling staat uit (of je zit op je telefoon). Zonder koppeling kan {T.app} de tick-tools niet gebruiken: kies dan Momentopname.</span>}
        {mode.withTools && !T.tools && mcp.enabled && <span className="small dim" style={{ width: '100%' }}>Let op: {T.label} in de browser kan niet bij tick. op je pc. De tick-tools werken alleen in de Claude-app of de ChatGPT-app (Codex).</span>}
        {mode.withTools && T.tools && mcp.enabled && ((mode.target === 'desktop' && mcp.claude === false) || (mode.target === 'chatgpt' && mcp.chatgpt === false)) && <span className="small warn-txt" style={{ width: '100%' }}>tick. vond de {T.label} niet op deze pc. Koppel hem bij Instellingen → AI-koppeling, of kies een andere app.</span>}

        <label className="field" style={{ width: '100%' }}>
          <span className="row between"><span>Wat er naar {T.app} gaat</span><span className={`mono small ${link.tooLong ? 'warn-txt' : 'dim'}`}>{prompt.length.toLocaleString('nl-NL')} tekens{link.tooLong ? ' · te lang voor een link' : ''}</span></span>
          <textarea ref={area} className="input ask-prompt" rows={9} value={prompt} onChange={(e) => setEdited(e.target.value)} aria-label="Prompt" />
        </label>
        {edited != null && <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setEdited(null)}><Icon name="refresh" size={13} /> Terug naar de gemaakte prompt</button>}

        <div className="row wrap" style={{ gap: 8, justifyContent: 'flex-end', width: '100%' }}>
          <button type="button" className="btn ghost" onClick={close}>Annuleren</button>
          <button type="button" className="btn" onClick={() => copy().then(() => toast('Gekopieerd', 'ok'), () => toast('Kopiëren lukte niet', 'warn'))}><Icon name="copy" size={15} /> Kopieer</button>
          <button type="button" className="btn primary" onClick={go}><Icon name="ext" size={15} /> {link.tooLong ? 'Kopieer en open lege chat' : `Open in ${T.label}`}</button>
        </div>
        <span className="small dim" style={{ width: '100%', textAlign: 'left' }}>{T.app === 'ChatGPT' && !T.tools ? 'chatgpt.com kan de vraag soms meteen versturen; wil je hem eerst nalezen, kies dan Kopieer.' : 'Er wordt niets vanzelf verstuurd: je ziet de vraag eerst in de chat.'} Sleutels, je koppelcode, paden en IP-adressen gaan nooit mee.</span>
      </div>
    </div>
  );
}
