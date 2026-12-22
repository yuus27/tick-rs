import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { wrapped, wrappedYears, wrappedText, bigXp } from '../lib/wrapped.js';
import { drawWrapped, artFor } from '../lib/wrappedcard.js';
import { SkillIcon, PageHead, Empty, Icon } from '../components/ui.jsx';
import Story from '../components/v3/Story.jsx';
import { isV3 } from '../lib/places.js';
import { nl, short } from '../lib/format.js';

const hide = (e) => { e.currentTarget.style.display = 'none'; };
const day = (t) => new Date(t).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });

// RS3 in het nieuwe ontwerp: het verhaal. OSRS en Legacy layout houden deze pagina.
export default function Wrapped() {
  const { game, settings } = useApp();
  return game === 'rs3' && isV3(settings) ? <Story /> : <Classic />;
}

function Classic() {
  const { game, sessions, toast } = useApp();
  const hist = useMemo(() => (sessions?.history || []).filter((h) => h.game === game), [sessions, game]);
  const years = useMemo(() => wrappedYears(hist), [hist]);
  const [pick, setPick] = useState(null);
  const year = years.includes(pick) ? pick : years[0];
  const w = useMemo(() => (year ? wrapped(hist, year) : null), [hist, year]);
  const [busy, setBusy] = useState(false);
  if (!w || !w.xp) {
    return (
      <div className="page"><PageHead title="Wrapped" sub="Je jaar in RuneScape, gemaakt van je tick.-sessies" />
        <div className="card"><Empty icon="spark" title="Nog niets om te laten zien">Speel een sessie met tick. open, dan verschijnt hier je jaaroverzicht.</Empty>
          <div className="row" style={{ justifyContent: 'center' }}><a className="btn primary" href="#/sessions">Naar Sessies</a></div></div></div>
    );
  }
  const art = artFor(game, w);
  const max = Math.max(...w.bars.map((b) => b.xp), 1);
  const few = w.bars.length <= 14;
  const save = async () => {
    setBusy(true);
    try {
      const blob = await drawWrapped(w, game);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `tick-wrapped-${w.year}-${game}.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      toast('Afbeelding opgeslagen', 'ok');
    } catch { toast('De afbeelding kon niet worden gemaakt', 'warn'); } finally { setBusy(false); }
  };
  const facts = [
    ['Levels gained', nl(w.levels)], ['Quests completed', nl(w.quests)], ['Sessions', nl(w.sessions)],
    ['Longest session', `${(w.longest.ms / 36e5).toLocaleString('nl-NL', { maximumFractionDigits: 1 })} uur`, day(w.longest.at)],
    ...(w.gp ? [['GE profit', `${short(w.gp)} gp`]] : []),
  ];
  return (
    <div className="page">
      <section className="art-hero wr-hero" style={{ '--bar': art.bar, '--shade': art.shade }}>
        <img className="art-bg" src={art.bg} alt="" referrerPolicy="no-referrer" onError={hide} />
        {art.fig && <img className="wr-fig" src={art.fig} alt="" referrerPolicy="no-referrer" onError={hide} />}
        <div className="wr-lead"><p>Jouw {w.year} in Gielinor</p><h1>{bigXp(w.xp)}</h1><p className="wr-text">{wrappedText(w)}</p></div>
        <div className="wr-bars" role="img" aria-label={`XP per ${w.unit === 'day' ? 'dag' : w.unit === 'week' ? 'week' : 'maand'}: ${w.bars.map((b) => `${b.label} ${short(b.xp)}`).join(', ')}`}>
          {w.bars.map((b, i) => (
            <div key={i} className={b.xp === max ? 'peak' : ''}>
              <span className="v">{b.xp && (few || b.xp === max) ? short(b.xp, 0) : ''}</span>
              <i style={{ height: `${b.xp ? Math.max(1.5, (b.xp / max) * 100) : 0.6}%` }} />
              <span className="l">{b.label}</span>
            </div>
          ))}
        </div>
      </section>
      <div className="row wrap between" style={{ gap: 12 }}>
        <div className="row wrap" style={{ gap: 8 }}><button className="btn primary" onClick={save} disabled={busy}><Icon name="copy" size={15} />{busy ? 'Bezig…' : 'Bewaar als afbeelding'}</button>
          {years.length > 1 && <div className="seg" role="group" aria-label="Jaar">{years.map((y) => <button key={y} className={y === year ? 'on' : ''} aria-pressed={y === year} onClick={() => setPick(y)}>{y}</button>)}</div>}</div>
        <span className="small dim">Bijgehouden sinds {day(w.since)}. Je naam staat niet op de afbeelding.</span>
      </div>
      <section className="wr-more">
        <div>
          <h2 className="h">Waar je XP naartoe ging</h2>
          {w.top.map((s) => <div key={s.skill} className="wr-skill"><SkillIcon skill={s.skill} size={22} /><span>{s.skill}</span><i><b style={{ width: `${(s.xp / w.top[0].xp) * 100}%` }} /></i><b className="num">{short(s.xp)}</b></div>)}
        </div>
        <dl>{facts.map(([l, v, sub]) => <div key={l}><dt>{l}</dt><dd><b className="num">{v}</b>{sub && <span className="small muted">{sub}</span>}</dd></div>)}</dl>
      </section>
    </div>
  );
}
