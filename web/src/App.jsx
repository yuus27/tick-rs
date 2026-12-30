import { Component, Suspense, lazy, useEffect, useLayoutEffect } from 'react';
import MapPop from './components/MapPop.jsx';
import { topOrBack } from './lib/scroll.js';
import { useApp } from './lib/store.jsx';
import { useRoute } from './lib/router.js';
import Sidebar from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import { Icon, ErrorBox, Skel, BrandRune } from './components/ui.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Welcome from './components/v3/Welcome.jsx';
import FirstRun from './components/FirstRun.jsx';
import WhatsNew from './components/WhatsNew.jsx';
import AiSync from './components/AiSync.jsx';
import WealthWatcher from './components/WealthWatcher.jsx';
import { useAchFromMini } from './lib/miniach.js';
import { themeColors } from './lib/theme.js';
import AutoSession from './components/AutoSession.jsx';
import LevelWatcher from './components/LevelWatcher.jsx';
import GoalWatcher from './components/GoalWatcher.jsx';
import LimitWatcher from './components/LimitWatcher.jsx';
import TopNav from './components/v3/TopNav.jsx';
import { useFocus } from './lib/useFocus.js';
import { isV3, fixedPlace } from './lib/places.js';
import { routeScene } from './lib/world.js';
import { useSceneOverride } from './lib/scene.js';
import World from './components/v3/World.jsx';
import Moments from './components/v3/Moments.jsx';
import { MusicEngine } from './components/Music.jsx';
import Watcher from './components/Watcher.jsx';
import AskClaudeDialog from './components/AskClaude.jsx';
import WrongDialog, { WrongButton } from './components/Wrong.jsx';

// Pagina's laden pas als je ze opent (Dashboard direct, de rest los). Na het opstarten laden we ze stil vooruit.
const reloadOnce = (e) => {
  if (!sessionStorage.getItem('tick:chunk-reload')) { sessionStorage.setItem('tick:chunk-reload', '1'); window.location.reload(); }
  throw e;
};
const PAGES = {
  GE: () => import('./pages/GE.jsx').catch(reloadOnce),
  Quests: () => import('./pages/Quests.jsx').catch(reloadOnce),
  QuestDetail: () => import('./pages/QuestDetail.jsx').catch(reloadOnce),
  Skills: () => import('./pages/Skills.jsx').catch(reloadOnce),
  SkillGuide: () => import('./pages/SkillGuide.jsx').catch(reloadOnce),
  Wiki: () => import('./pages/Wiki.jsx').catch(reloadOnce),
  WikiPage: () => import('./pages/WikiPage.jsx').catch(reloadOnce),
  Money: () => import('./pages/Money.jsx').catch(reloadOnce),
  PvM: () => import('./pages/PvM.jsx').catch(reloadOnce),
  Gear: () => import('./pages/Gear.jsx').catch(reloadOnce),
  Wealth: () => import('./pages/Wealth.jsx').catch(reloadOnce),
  Progress: () => import('./pages/Progress.jsx').catch(reloadOnce),
  Goals: () => import('./pages/Goals.jsx').catch(reloadOnce),
  Tools: () => import('./pages/Tools.jsx').catch(reloadOnce),
  Settings: () => import('./pages/Settings.jsx').catch(reloadOnce),
  Play: () => import('./pages/Play.jsx').catch(reloadOnce),
  Radar: () => import('./pages/Radar.jsx').catch(reloadOnce),
  Market: () => import('./pages/Market.jsx').catch(reloadOnce),
  Diag: () => import('./pages/Diag.jsx').catch(reloadOnce),
  Sessions: () => import('./pages/Sessions.jsx').catch(reloadOnce),
  Diaries: () => import('./pages/Diaries.jsx').catch(reloadOnce),
  MapView: () => import('./pages/MapView.jsx').catch(reloadOnce),
  Pathway: () => import('./pages/Pathway.jsx').catch(reloadOnce),
  Invention: () => import('./pages/Invention.jsx').catch(reloadOnce),
  Archaeology: () => import('./pages/Archaeology.jsx').catch(reloadOnce),
  Clues: () => import('./pages/Clues.jsx').catch(reloadOnce),
  Lodestones: () => import('./pages/Lodestones.jsx').catch(reloadOnce),
  House: () => import('./pages/House.jsx').catch(reloadOnce),
  ActionBars: () => import('./pages/ActionBars.jsx').catch(reloadOnce),
  QuestRoute: () => import('./pages/QuestRoute.jsx').catch(reloadOnce),
  Bosses: () => import('./pages/Bosses.jsx').catch(reloadOnce),
  Patch: () => import('./pages/Patch.jsx').catch(reloadOnce),
  Titles: () => import('./pages/Titles.jsx').catch(reloadOnce),
  Unlocks: () => import('./components/v3/Unlocks.jsx').catch(reloadOnce),
  Cape: () => import('./components/v3/Cape.jsx').catch(reloadOnce),
  Ask: () => import('./pages/Ask.jsx').catch(reloadOnce),
  Wrapped: () => import('./pages/Wrapped.jsx').catch(reloadOnce),
};
const GE = lazy(PAGES.GE);
const Unlocks = lazy(PAGES.Unlocks);
const Quests = lazy(PAGES.Quests);
const QuestDetail = lazy(PAGES.QuestDetail);
const Skills = lazy(PAGES.Skills);
const SkillGuide = lazy(PAGES.SkillGuide);
const Wiki = lazy(PAGES.Wiki);
const WikiPage = lazy(PAGES.WikiPage);
const Money = lazy(PAGES.Money);
const PvM = lazy(PAGES.PvM);
const Gear = lazy(PAGES.Gear);
const Wealth = lazy(PAGES.Wealth);
const Progress = lazy(PAGES.Progress);
const Goals = lazy(PAGES.Goals);
const Tools = lazy(PAGES.Tools);
const Settings = lazy(PAGES.Settings);
const Play = lazy(PAGES.Play);
const Radar = lazy(PAGES.Radar);
const Market = lazy(PAGES.Market);
const Diag = lazy(PAGES.Diag);
const Sessions = lazy(PAGES.Sessions);
const Diaries = lazy(PAGES.Diaries);
const MapView = lazy(PAGES.MapView);
const Pathway = lazy(PAGES.Pathway);
const Invention = lazy(PAGES.Invention);
const Archaeology = lazy(PAGES.Archaeology);
const Clues = lazy(PAGES.Clues);
const Lodestones = lazy(PAGES.Lodestones);
const ActionBars = lazy(PAGES.ActionBars);
const House = lazy(PAGES.House);
const QuestRoute = lazy(PAGES.QuestRoute);
const Bosses = lazy(PAGES.Bosses);
const Patch = lazy(PAGES.Patch);
const Titles = lazy(PAGES.Titles);
const Cape = lazy(PAGES.Cape);
const Wrapped = lazy(PAGES.Wrapped);
const Ask = lazy(PAGES.Ask);

function prefetchPages() {
  const run = () => Object.values(PAGES).forEach((load, i) => setTimeout(() => load().catch(() => {}), i * 120));
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 6000 }); else setTimeout(run, 3000);
}

function PageLoading() {
  return <div className="page col" style={{ gap: 18 }} aria-busy="true"><Skel h={64} /><Skel h={220} /><Skel h={160} /></div>;
}

class Boundary extends Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidUpdate(prev) { if (prev.k !== this.props.k && this.state.err) this.setState({ err: null }); }
  render() { return this.state.err ? <div className="page"><div className="card"><ErrorBox error={this.state.err} /></div></div> : this.props.children; }
}

function View({ route }) {
  const [a, b] = route.parts;
  const { game, settings } = useApp();
  const un = game === 'rs3' && isV3(settings); // Unlock radar en Pathway zijn daar één pagina
  switch (a) {
    case undefined: return <Dashboard />;
    case 'play': return <Play />;
    case 'radar': return un ? <Unlocks /> : <Radar />;
    case 'market': return <Market />;
    case 'ge': return <GE query={route.query} />;
    case 'quests': return b ? <QuestDetail title={b} /> : <Quests />;
    case 'skills': return b ? <SkillGuide skill={b} query={route.query} /> : <Skills />;
    case 'wiki': return b ? <WikiPage title={b} anchor={route.query.a} /> : <Wiki query={route.query} />;
    case 'money': return <Money />;
    case 'pvm': return <PvM boss={b} />;
    case 'gear': return <Gear />;
    case 'wealth': return <Wealth />;
    case 'progress': return <Progress />;
    case 'goals': return <Goals />;
    case 'tools': return <Tools query={route.query} />;
    case 'settings': return <Settings query={route.query} />;
    case 'diag': return <Diag />;
    case 'sessions': return <Sessions />;
    case 'diaries': return <Diaries />;
    case 'map': return <MapView query={route.query} />;
    case 'path': return un ? <Unlocks /> : <Pathway />;
    case 'invention': return <Invention />;
    case 'archaeology': return <Archaeology />;
    case 'clues': return <Clues />;
    case 'questroute': return <QuestRoute />;
    case 'lodestones': return <Lodestones />;
    case 'bosses': return <Bosses boss={b} />;
    case 'patch': return <Patch />;
    case 'bars': return <ActionBars query={route.query} />;
    case 'house': return <House />;
    case 'titles': return <Titles />;
    case 'cape': return un ? <Cape /> : <Diaries />;
    case 'wrapped': return <Wrapped />;
    case 'ask': return game === 'rs3' ? <Ask query={route.query} /> : <Dashboard />;
    default: return <div className="page"><div className="card"><ErrorBox error={new Error('Pagina bestaat niet')} /></div></div>;
  }
}

const WIDE = ['ask', 'wrapped', 'sessions', 'titles', 'goals', 'play', 'progress', 'gear', 'pvm', 'quests', 'money', 'wealth', 'radar', 'path', 'clues', 'diaries', 'cape', 'lodestones', 'bars', 'house', 'questroute', 'archaeology', 'invention'];

export default function App() {
  const { ready, cfg, game, toasts, settings, dismissToast, update } = useApp();
  useAchFromMini(update);
  const route = useRoute();
  const v3 = isV3(settings);
  const { skill: focusSkill } = useFocus();
  // De plek: wat de pagina zelf kiest, en anders wat bij de pagina hoort. Een vaste plek uit Instellingen wint overal van je skill.
  const chosen = useSceneOverride();
  const fixed = game === 'rs3' ? fixedPlace(settings) : null;
  const scene = chosen && !(fixed && route.parts[0] && route.parts[0] !== 'wrapped') ? chosen : routeScene({ game, parts: route.parts, skill: focusSkill, fixed });
  const colors = themeColors(settings, game, cfg, scene);

  // useLayoutEffect: de kleuren staan er al vóór het tekenen, zodat een overgang (View Transition) het nieuwe thema vastlegt
  useLayoutEffect(() => {
    if (!ready) return; // tot dan het uiterlijk van de vorige keer (zie index.html), anders flitst het verkeerde ontwerp
    const root = document.documentElement;
    const r = root.style;
    r.setProperty('--acc', colors.accent);
    r.setProperty('--acc-soft', colors.soft);
    r.setProperty('--acc-ink', colors.ink);
    root.dataset.theme = colors.theme;
    root.dataset.base = colors.base;
    root.dataset.game = game;
    if (v3) { root.dataset.ui = 'v3'; r.setProperty('--ground', colors.ground); } else { delete root.dataset.ui; r.removeProperty('--ground'); }
    root.style.colorScheme = colors.base === 'dag' ? 'light' : 'dark';
    document.title = `tick. · ${cfg.short}`;
    // Onthouden voor de volgende start, zodat het laadscherm meteen in het goede thema staat
    try { localStorage.setItem('tick.look', JSON.stringify({ theme: colors.theme, base: colors.base, game, ui: v3 ? 'v3' : 'v2', ground: v3 ? colors.ground : null, acc: colors.accent, soft: colors.soft, ink: colors.ink })); } catch { /* geen opslag */ }
  }, [ready, cfg, game, colors.theme, colors.base, colors.accent, colors.soft, colors.ink, colors.ground, v3]);

  useEffect(() => { if (ready) window.tick?.overlay?.(v3)?.catch?.(() => {}); }, [v3, ready]);
  useEffect(() => { topOrBack(); }, [route.path]);
  useEffect(() => { if (ready) prefetchPages(); }, [ready]);

  // Spotlight: een zachte gloed volgt de muis over kaarten. Eén luisteraar voor de hele app, hooguit één keer per frame.
  useEffect(() => {
    if (!window.matchMedia?.('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let lit = null, raf = 0, ev = null;
    const paint = () => {
      raf = 0;
      const card = ev?.target?.closest?.('.card');
      if (card !== lit) { lit?.classList.remove('lit'); lit = card || null; lit?.classList.add('lit'); }
      if (lit) { const r = lit.getBoundingClientRect(); lit.style.setProperty('--mx', `${ev.clientX - r.left}px`); lit.style.setProperty('--my', `${ev.clientY - r.top}px`); }
    };
    const move = (e) => { ev = e; if (!raf) raf = requestAnimationFrame(paint); };
    const leave = () => { lit?.classList.remove('lit'); lit = null; };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    return () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf); };
  }, []);

  if (!ready) {
    return (
      <div className="boot">
        <div className="boot-in">
          <BrandRune size={72} />
          <span className="boot-name">tick<b>.</b></span>
          <span className="boot-bar" aria-hidden="true"><i /></span>
          <span className="sr-only">tick. laden…</span>
        </div>
      </div>
    );
  }

  const section = route.parts[0] || '';
  return (
    <>
      <Watcher />
      <LevelWatcher />
      <GoalWatcher />
      <LimitWatcher />
      <AutoSession />
      <MusicEngine section={route.parts[0] || ''} />
      {!v3 && <div className="ambient" aria-hidden="true"><div className="orb a" /><div className="orb b" /><div className="grain" /></div>}
      <div className="shell">
        {v3 && !['map', 'patch', ...(game === 'rs3' ? [] : ['questroute']), ...(game === 'rs3' ? [] : ['wrapped'])].includes(section) && <World scene={scene} tall={['', 'skills', 'bosses', ...WIDE].includes(section)} full={game === 'rs3' && (section === 'wrapped' || (section === 'quests' && !!route.parts[1]))} alive={section === '' || (game === 'rs3' && WIDE.includes(section)) || (!!route.parts[1] && ['skills', 'bosses', 'quests'].includes(section))} home={section === ''} />}
        {!v3 && <Sidebar section={section} />}
        <div className="content">
          {v3 ? <TopNav section={section} /> : <Topbar />}
          <Boundary k={route.path + game}>
            <div key={route.path + '|' + game} className="page-enter">
              <Suspense fallback={<PageLoading />}>
                <View route={route} />
              </Suspense>
              {v3 && <div className="wr-foot"><WrongButton /></div>}
            </div>
          </Boundary>
        </div>
      </div>
      {v3 ? <Welcome /> : <FirstRun />}
      <WhatsNew />
      <AiSync />
      <AskClaudeDialog />
      <WrongDialog />
      <WealthWatcher />
      <MapPop path={route.path} />
      {v3 && <Moments />}
      <div className="toasts" aria-live="polite">
        {toasts.filter((t) => !(v3 && t.kind === 'milestone')).map((t) => t.kind === 'milestone' ? (
          <div key={t.id} className="toast milestone" role="status">
            <span className="ms-glow" aria-hidden="true">{t.img && <img src={t.img} alt="" referrerPolicy="no-referrer" />}</span>
            <span className="col" style={{ gap: 2 }}><span className="ms-eyebrow">{t.eyebrow || 'Level-up'}</span><span className="ms-title">{t.msg}</span>{t.sub && <span className="small muted">{t.sub}</span>}</span>
            <i className="ms-spark" aria-hidden="true" />
          </div>
        ) : (
          <div key={t.id} className={`toast ${t.kind}`}>
            <Icon name={t.kind === 'ok' ? 'check' : t.kind === 'warn' ? 'bell' : t.kind === 'ai' ? 'spark' : 'info'} size={17} style={{ color: t.kind === 'ok' ? 'var(--up)' : t.kind === 'warn' ? 'var(--down)' : 'var(--acc)', marginTop: 2 }} />
            <span className="grow">{t.msg}</span>
            {t.action && <button type="button" className="btn sm" style={{ marginLeft: 8, flex: 'none' }} onClick={() => { dismissToast(t.id); t.action.run(); }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </>
  );
}
