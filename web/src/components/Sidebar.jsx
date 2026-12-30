import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { Icon, BrandRune } from './ui.jsx';
import { href } from '../lib/router.js';
import { initials, nl } from '../lib/format.js';
import { osrsCombat, rs3Combat } from '../lib/xp.js';

const GROUPS = [
  { title: 'Overview', items: [
    { key: '', label: 'Dashboard', icon: 'home' },
    { key: 'progress', label: 'Progress', icon: 'chart' },
    { key: 'play', label: 'Play now', icon: 'spark' },
    { key: 'path', label: 'Pathway', icon: 'steps' },
    { key: 'radar', label: 'Unlock radar', icon: 'route' },
    { key: 'goals', label: 'Goals', icon: 'target' },
  ] },
  { title: 'Money', items: [
    { key: 'ge', label: 'GE-terminal', icon: 'chart', badge: 'LIVE' },
    { key: 'market', label: 'Market radar', icon: 'bell' },
    { key: 'patch', label: 'Patch impact', icon: 'chart', only: 'rs3' },
    { key: 'wealth', label: 'Wealth', icon: 'bank' },
    { key: 'money', label: 'Money making', icon: 'coins' },
  ] },
  { title: 'Game', items: [
    { key: 'quests', label: 'Quests', icon: 'quest' },
    { key: 'lodestones', label: 'Lodestones', icon: 'map', only: 'rs3' },
    { key: 'questroute', label: 'Quest route', icon: 'route', only: 'rs3' },
    { key: 'skills', label: 'Skill guides', icon: 'skills' },
    { key: 'diaries', label: 'Diaries', rs3: 'Achievements', icon: 'star' },
    { key: 'titles', label: 'Titles', icon: 'star', only: 'rs3' },
    { key: 'bosses', label: 'Boss ladder', icon: 'sword', only: 'rs3' },
    { key: 'pvm', label: 'PvM', icon: 'sword' },
    { key: 'gear', label: 'Gear-advisor', icon: 'shield' },
    { key: 'bars', label: 'Action bars', icon: 'bolt', only: 'rs3' },
    { key: 'ask', label: 'Ask tick.', icon: 'spark', only: 'rs3' },
    { key: 'map', label: 'Map', icon: 'map' },
    { key: 'wiki', label: 'Wiki', icon: 'book' },
  ] },
  { title: 'Tools', items: [
    { key: 'sessions', label: 'Sessions', icon: 'clock' },
    { key: 'wrapped', label: 'Wrapped', icon: 'spark' },
    { key: 'tools', label: 'Calculators', icon: 'calc' },
    { key: 'invention', label: 'Invention', icon: 'bolt', only: 'rs3' },
    { key: 'archaeology', label: 'Archaeology', icon: 'flag', only: 'rs3' },
    { key: 'house', label: 'House planner', icon: 'map', only: 'rs3' },
    { key: 'clues', label: 'Clue helper', icon: 'search', only: 'rs3' },
  ] },
];
const NAV = GROUPS.flatMap((g) => g.items);

// De markering achter het actieve menu-item glijdt mee naar de nieuwe plek
function useIndicator(navRef, section) {
  const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    const measure = () => {
      const nav = navRef.current;
      const el = nav?.querySelector('.nav.on');
      if (!nav || !el) return setPos(null);
      setPos({ y: el.offsetTop, h: el.offsetHeight });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [navRef, section]);
  return pos;
}

export default function Sidebar({ section }) {
  const { game, setGame, cfg, rsn, player, levels, accounts, switchAccount, settings, update } = useApp();
  const [pick, setPick] = useState(false);
  const meRef = useRef(null);
  useEffect(() => {
    if (!pick) return;
    const off = (e) => { if (meRef.current && !meRef.current.contains(e.target)) setPick(false); };
    const esc = (e) => e.key === 'Escape' && setPick(false);
    document.addEventListener('mousedown', off);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); window.removeEventListener('keydown', esc); };
  }, [pick]);
  useEffect(() => setPick(false), [game]);
  // Op de telefoon klapt het menu in; na het kiezen van een pagina gaat het weer dicht
  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); }, [section]);
  const navRef = useRef(null);
  const ind = useIndicator(navRef, section);
  const p = player.data;
  const combat = !p ? null : game === 'osrs' ? osrsCombat(levels) : (p.combat || rs3Combat(levels));

  return (
    <aside className={`side ${menu ? 'open' : ''}`}>
      <div className="side-head">
        <a className="brand" href={href()} aria-label="tick. home">
          <BrandRune size={36} />
          <span className="brand-name">tick<b>.</b></span>
        </a>
        <span className="side-now">{NAV.find((n) => n.key === section)?.label || ''}</span>
        <button type="button" className="btn sm icon side-menu" aria-expanded={menu} aria-label={menu ? 'Menu sluiten' : 'Menu openen'} onClick={() => setMenu((m) => !m)}>
          {menu ? <Icon name="x" size={18} /> : <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16 M4 12h16 M4 17h16" /></svg>}
        </button>
      </div>

      <div className="switch" role="tablist" aria-label="Game">
        <span className={`knob ${game === 'rs3' ? 'r' : ''}`} />
        <button role="tab" aria-selected={game === 'osrs'} className={game === 'osrs' ? 'on' : ''} onClick={() => setGame('osrs')}>OSRS<small>Old School</small></button>
        <button role="tab" aria-selected={game === 'rs3'} className={game === 'rs3' ? 'on' : ''} onClick={() => setGame('rs3')}>RS3<small>RuneScape</small></button>
      </div>

      <nav aria-label="Hoofdmenu" ref={navRef} className="nav-groups">
        {ind && <span className="nav-ind" aria-hidden="true" style={{ transform: `translateY(${ind.y}px)`, height: ind.h }} />}
        {GROUPS.map((g) => (
          <div key={g.title} className="nav-group">
            <div className="nav-title">{g.title}</div>
            <div className="nav-list">
              {g.items.filter((n) => !n.only || n.only === game).map((n) => (
                <a key={n.key} href={'#/' + n.key} className={`nav ${section === n.key ? 'on' : ''}`} aria-current={section === n.key ? 'page' : undefined}>
                  <Icon name={n.icon} size={19} />
                  <span>{game === 'rs3' && n.rs3 ? n.rs3 : n.label}</span>
                  {n.badge && <span className="badge tag ok" style={{ fontSize: 10, padding: '2px 7px' }}>{n.badge}</span>}
                </a>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="side-extra col" style={{ gap: 4 }}>
        <div className="nav-title">Bronnen · {cfg.short}</div>
        {[
          ['Wiki-prijzen', 'live'],
          ['Hiscores', p ? (p.sources?.hiscores || '–') : rsn ? '…' : 'geen RSN'],
          ['WikiSync', p ? (p.sources?.wikisync || '–') : '–'],
        ].map(([a, b]) => (
          <div key={a} className="row small" style={{ padding: '6px 10px', color: 'var(--tx2)' }} title={String(b)}>
            <span className={`dot ${b === 'live' || String(b).startsWith('ok') ? 'live' : ''}`} style={{ background: b === 'live' || String(b).startsWith('ok') ? 'var(--up)' : b === '…' ? 'var(--acc)' : String(b).startsWith('fout') ? 'var(--down)' : 'var(--dim)' }} />
            <span className="grow">{a}</span>
            <span className="mono dim" style={{ fontSize: 11 }}>{String(b).split(/[:(]/)[0].trim()}</span>
          </div>
        ))}
      </div>

      <button type="button" className="btn sm" onClick={() => update('settings', (s) => ({ ...s, ui: 'v3' }))} title="Je kunt altijd terug"><Icon name="spark" size={14} /> Naar het nieuwe ontwerp</button>
      <div className="me" ref={meRef}>
        {pick && (
          <div className="acct-pop" role="menu" aria-label="Account kiezen">
            <div className="nav-title" style={{ padding: '2px 8px 6px' }}>{cfg.short}-accounts</div>
            {accounts.map((a) => {
              const on = a.name.toLowerCase() === (rsn || '').toLowerCase();
              return (
                <button key={a.name} type="button" role="menuitemradio" aria-checked={on} className={`acct-opt ${on ? 'on' : ''}`} onClick={() => { if (!on) switchAccount(game, a.name); setPick(false); }}>
                  <span className="avatar sm">{initials(a.name) || '?'}</span>
                  <span className="grow trunc">{a.name}</span>
                  {(on ? settings.acct?.[game]?.iron : a.iron) && <span className="tag" style={{ fontSize: 10, padding: '2px 7px' }}>Iron</span>}
                  {on && <Icon name="check" size={15} />}
                </button>
              );
            })}
            <a className="acct-opt" href="#/settings" onClick={() => setPick(false)}><span className="avatar sm"><Icon name="plus" size={15} /></span><span className="grow">{accounts.length ? 'Accounts beheren' : 'Account toevoegen'}</span></a>
          </div>
        )}
        <div className="me-row">
          <button type="button" className="me-pick" onClick={() => setPick((x) => !x)} aria-expanded={pick} aria-haspopup="menu" title="Wissel van account">
            <span className="avatar">{rsn ? initials(rsn) || 'S' : '?'}</span>
            <span className="grow col" style={{ gap: 1, minWidth: 0, textAlign: 'left' }}>
              <span className="row" style={{ gap: 6 }}><span className="trunc" style={{ fontWeight: 600 }}>{rsn || 'Geen RSN'}</span><svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" style={{ flex: 'none', color: 'var(--mut)', transform: pick ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}><path d="M6 9l6 6 6-6" /></svg></span>
              <span className="small muted trunc">
                {p ? `Combat ${combat ?? '–'} · Total ${nl(p.total?.level)}` : rsn ? (player.loading ? 'Laden…' : 'Niet gevonden') : 'Stel in bij Instellingen'}
              </span>
            </span>
          </button>
          <a className={`btn sm icon ghost ${section === 'settings' ? 'on' : ''}`} href="#/settings" aria-label="Instellingen"><Icon name="gear" size={17} /></a>
        </div>
        <div className="tickrow"><span>Game tick</span><TickCount /></div>
      </div>
    </aside>
  );
}

// De game-tick-teller: past alleen zijn eigen tekst aan (zonder React), dus de sidebar hoeft niet elke 0,6 s
// opnieuw te tekenen. Staat het venster op de achtergrond, dan stopt hij helemaal.
function TickCount() {
  const ref = useRef(null);
  useEffect(() => {
    let t = null;
    const fmt = new Intl.NumberFormat('nl-NL');
    const paint = () => { if (ref.current) ref.current.textContent = `#${fmt.format(Math.floor(Date.now() / 600) % 1_000_000)}`; };
    const start = () => { if (t || document.hidden) return; paint(); t = setInterval(paint, 600); };
    const stop = () => { clearInterval(t); t = null; };
    const vis = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener('visibilitychange', vis);
    return () => { stop(); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return <span ref={ref} />;
}
