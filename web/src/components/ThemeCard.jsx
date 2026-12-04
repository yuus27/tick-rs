// Instellingen → Uiterlijk: sfeer (RuneScape of minimaal), basis (nacht/schemer/dag) en accentkleur.
import { useApp } from '../lib/store.jsx';
import { BASES, ACCENTS, themeOf, baseOf, accentOf, autoAccent } from '../lib/theme.js';
import { withTransition } from '../lib/motion.js';
import { Rune } from './ui.jsx';

// Kleuren voor de mini-voorbeelden: [achtergrond, paneel, lijn]
const PREVIEW = {
  ingame: {
    osrs: { nacht: ['#0B0907', '#1C160F', '#4A3D2B'], schemer: ['#1A150F', '#342B1F', '#605039'], dag: ['#F3ECDD', '#FFFCF5', '#C9B48C'] },
    rs3: { nacht: ['#070A12', '#16223A', '#2F4560'], schemer: ['#0F1726', '#1E2F4B', '#3F5880'], dag: ['#EDF1F7', '#FFFFFF', '#B6C4D7'] },
  },
  strak: {
    osrs: { nacht: ['#08090C', '#101318', '#2B323E'], schemer: ['#12151B', '#1C2129', '#3A4350'], dag: ['#F4F5F8', '#FFFFFF', '#CBD1DA'] },
    rs3: { nacht: ['#08090C', '#101318', '#2B323E'], schemer: ['#12151B', '#1C2129', '#3A4350'], dag: ['#F4F5F8', '#FFFFFF', '#CBD1DA'] },
  },
};

export default function ThemeCard() {
  const { settings, update, game, cfg } = useApp();
  const theme = themeOf(settings);
  const base = baseOf(settings);
  const acc = accentOf(settings);
  const set = (patch) => withTransition(() => update('settings', (s) => ({ ...s, ...patch })));
  const autoHex = theme === 'ingame' ? ACCENTS[autoAccent(game)].c : cfg.accent;

  return (
    <section className="card col" style={{ gap: 18 }}>
      <div className="row between wrap" style={{ gap: 12 }}>
        <div className="col" style={{ gap: 2 }}>
          <h3 className="h">Uiterlijk</h3>
          <span className="small muted">Kies de sfeer, hoe licht of donker, en je accentkleur. Werkt voor OSRS en RS3 apart mee.</span>
        </div>
        <div className="seg" role="group" aria-label="Sfeer">
          {[['ingame', 'RuneScape'], ['strak', 'Minimaal']].map(([k, l]) => (
            <button key={k} type="button" className={theme === k ? 'on' : ''} aria-pressed={theme === k} onClick={() => set({ theme: k })}>{l}</button>
          ))}
        </div>
      </div>

      <div className="theme-pick" role="radiogroup" aria-label="Basis">
        {BASES.map((b) => {
          const [bg, panel, line] = PREVIEW[theme][game][b.key];
          const on = base === b.key;
          return (
            <button key={b.key} type="button" role="radio" aria-checked={on} className={`theme-opt ${on ? 'on' : ''}`} onClick={() => set({ base: b.key })}>
              <span className="mini" style={{ background: bg, boxShadow: `inset 0 0 0 1px ${line}` }}>
                <i style={{ width: 18, background: panel, boxShadow: `inset 0 0 0 1px ${line}` }} />
                <span className="col" style={{ flex: 1, gap: 5 }}>
                  <i style={{ height: 12, width: '70%', background: panel, boxShadow: `inset 0 0 0 1px ${line}` }} />
                  <i style={{ flex: 1, background: panel, boxShadow: `inset 0 0 0 1px ${line}` }} />
                </span>
              </span>
              <span className="row between" style={{ gap: 6 }}>
                <span className="col" style={{ gap: 0 }}><span className="lbl">{b.label}</span><span className="hint">{b.hint}</span></span>
                {on && <Rune size={18} />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="col" style={{ gap: 8 }}>
        <span className="small" style={{ fontWeight: 600 }}>Accentkleur</span>
        <div className="accent-pick" role="radiogroup" aria-label="Accentkleur">
          <button type="button" role="radio" aria-checked={acc === 'auto'} className={`accent-opt ${acc === 'auto' ? 'on' : ''}`} onClick={() => set({ accent: 'auto' })}>
            <i style={{ background: `conic-gradient(${ACCENTS.goud.c} 0 50%, ${ACCENTS.staal.c} 50% 100%)` }} />Per game
            <span className="small dim" style={{ fontWeight: 500 }}>(<span style={{ color: autoHex }}>●</span> {cfg.short})</span>
          </button>
          {Object.entries(ACCENTS).map(([k, a]) => (
            <button key={k} type="button" role="radio" aria-checked={acc === k} className={`accent-opt ${acc === k ? 'on' : ''}`} onClick={() => set({ accent: k })}>
              <i style={{ background: base === 'dag' ? a.d : a.c }} />{a.label}
            </button>
          ))}
        </div>
      </div>
      <span className="small dim">RuneScape: steen en goud bij OSRS, staal en gloed bij RS3, met echte game-plaatjes, het RuneScape-lettertype en game-kleuren. Minimaal: rustig en zonder game-details.</span>
    </section>
  );
}
