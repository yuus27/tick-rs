import { useBack } from '../lib/scroll.js';
import { useMemo } from 'react';
import { useApp } from '../lib/store.jsx';
import { Icon, PageHead, SkillIcon, Bar, CountUp, delay, Empty, Toggle } from '../components/ui.jsx';
import { href } from '../lib/router.js';
import { nl, short } from '../lib/format.js';
import { MAX_XP } from '../lib/xp.js';
import { skillView, virtualOn } from '../lib/vlevels.js';
import { SKILL_COLORS } from '../lib/games.js';
import { wikiFile, skillCapeFile } from '../lib/theme.js';
import Skyline from '../components/v3/Skyline.jsx';
import SkillWall from '../components/v3/SkillWall.jsx';
import BossChain from '../components/v3/BossChain.jsx';
import { useBrain } from '../lib/useBrain.js';
import { useChain } from '../lib/useChain.js';
import { isV3 } from '../lib/places.js';
import { useTraining, advise } from '../lib/training.js';

export default function Skills() {
  const { cfg, player, rsn, game, settings, update, questMap } = useApp();
  const training = useTraining(game === 'rs3' ? game : null);
  const [sort, setSort] = useBack('Skills.sort', 'game');
  const by = useMemo(() => Object.fromEntries((player.data?.skills || []).map((s) => [s.name, s])), [player.data]);

  const virtual = virtualOn(settings, game);
  const setVirtual = (v) => update('settings', (st) => ({ ...st, virtualLevels: { ...(st.virtualLevels || {}), [game]: v } }));

  const rows = useMemo(() => {
    const r = cfg.skills.map((name, i) => ({ ...skillView(game, by[name] || { name }, virtual), i, f2p: cfg.f2p.includes(name) }));
    // Gemaxte skills achteraan: daar valt geen level meer te halen; onderling op XP.
    // Met virtual levels tellen skills op 99 gewoon door tot 120, dus dan sorteert het weer op (virtueel) level.
    if (sort === 'low') r.sort((a, b) => (a.maxed - b.maxed) || ((a.shown ?? 0) - (b.shown ?? 0)) || ((a.xp ?? 0) - (b.xp ?? 0)));
    if (sort === 'close') r.sort((a, b) => (a.maxed - b.maxed) || (a.maxed ? (b.xp ?? 0) - (a.xp ?? 0) : (b.prog || 0) - (a.prog || 0)));
    return r;
  }, [cfg, by, sort, game, virtual]);

  // Per skill de beste methode voor je level (tick.-advies, RS3)
  const tips = useMemo(() => {
    if (game !== 'rs3' || !training.data) return {};
    const levels = Object.fromEntries((player.data?.skills || []).map((s) => [s.name, s.level]));
    const iron = settings.acct?.[game]?.iron ?? player.data?.ironman ?? false;
    return Object.fromEntries(cfg.skills.map((n) => [n, advise(training.data, { game, skill: n, level: by[n]?.level, xp: by[n]?.xp, levels, quests: questMap, iron })?.main?.title]).filter(([, v]) => v));
  }, [game, training.data, player.data, cfg, by, questMap, settings]);

  const maxed = rows.filter((r) => r.realMaxed).length;
  const remaining = rows.reduce((a, r) => a + (r.toCap || 0), 0);
  const capLabel = game === 'rs3' ? 'max' : '99';

  const v3 = isV3(settings) && !!player.data, B = useBrain(v3), chain = useChain(B, v3);
  return (
    <div className="page">
      {v3 && <Skyline rows={rows} total={player.data.total?.level} now={B.brain?.of('skill')} tip={tips[B.brain?.of('skill')?.skill]} />}
      {v3 && <BossChain chain={chain} here="skill" />}
      {v3 ? <div className="sw-hd"><h2 className="h">Zo train je elke skill</h2><div className="row wrap" style={{ gap: '10px 18px' }}><div className="wst-pick" role="group" aria-label="Volgorde">{[['game', 'Standaard'], ['low', 'Laagste eerst'], ['close', 'Bijna een level']].map(([k, l]) => <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{l}</button>)}</div><label className="row" style={{ gap: 8, cursor: 'pointer' }} title={`Voorbij de echte max doortellen op XP, tot ${game === 'rs3' ? '120 (Invention 150)' : '126'}. Requirements gebruiken altijd je echte level.`}><Toggle on={virtual} onChange={setVirtual} label="Virtual levels" /> Virtual levels</label></div></div> : <PageHead
        eyebrow={<><span>{cfg.label}</span><span className="tag">F2P · P2P · Ironman · Questing</span></>}
        title="Skill guides"
        sub={game === 'rs3' ? 'Per skill de beste methode voor jouw level (tick.-advies), plus de volledige wiki-routes' : 'Voor elke skill de route naar 99 van de wiki, in meerdere varianten, afgezet tegen jouw level'}
        right={<div className="row wrap" style={{ gap: 14 }}>
          <label className="row small" style={{ gap: 8, cursor: 'pointer' }} title={`Voorbij de echte max doortellen op XP, tot ${game === 'rs3' ? '120 (Invention 150)' : '126'}. Requirements gebruiken altijd je echte level.`}><Toggle on={virtual} onChange={setVirtual} label="Virtual levels" /> Virtual levels</label>
          <div className="seg">{[['game', 'Standaard'], ['low', 'Laagste eerst'], ['close', 'Bijna level-up']].map(([k, l]) => <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{l}</button>)}</div>
        </div>}
      />}

      {!rsn && <div className="card accent rise row wrap between"><span>Vul je RSN in om je levels en voortgang te zien.</span><a className="btn primary sm" href="#/settings">Naar instellingen</a></div>}

      {player.data && !v3 && (
        <section className="grid g4">
          <div className="card rise stat"><div className="lbl">Total level</div><div className="val num"><CountUp value={player.data.total?.level} /></div></div>
          <div className="card rise stat" style={delay(1, 0, 0.06)}><div className="lbl">Total XP</div><div className="val num"><CountUp value={player.data.total?.xp} format={(v) => short(v)} /></div></div>
          <div className="card rise stat" style={delay(2, 0, 0.06)}><div className="lbl">Skills at {capLabel}</div><div className="val num"><CountUp value={maxed} /> <span className="muted" style={{ fontSize: 18 }}>/ {cfg.skills.length}</span></div></div>
          <div className="card rise stat" style={delay(3, 0, 0.06)}><div className="lbl">XP to all-{capLabel}</div><div className="val num"><CountUp value={remaining} format={(v) => short(v)} /></div></div>
        </section>
      )}

      {v3 ? <SkillWall rows={rows} tips={tips} game={game} now={B.brain?.of('skill')?.skill} /> : <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 }}>
        {rows.map((r, i) => (
          <a key={r.name} href={href('skills', r.name)} className={`card hover rise ${r.realMaxed ? 'skill-maxed' : ''}`} style={{ ...delay(i, 0.05, 0.02), padding: 16, color: 'var(--tx)', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="row" style={{ gap: 12 }}>
              <span className="icon-tile" style={{ width: 42, height: 42, borderColor: `color-mix(in srgb, ${SKILL_COLORS[r.name] || '#888'} 40%, var(--line2))` }}><SkillIcon skill={r.name} size={26} /></span>
              <div className="grow col" style={{ gap: 1, minWidth: 0 }}>
                <span className="trunc" style={{ fontWeight: 600 }}>{r.name}</span>
                <span className="small muted">{r.xp != null ? `${short(r.xp)} XP` : '—'}{r.f2p ? ' · F2P' : ''}</span>
              </div>
              {r.realMaxed && <img className="skill-cape" src={wikiFile(game, skillCapeFile(game, r.name))} alt={`${r.name} cape`} referrerPolicy="no-referrer" style={{ height: 30 }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
              <span className="num" style={{ flex: 'none', fontSize: r.shown >= 100 ? 24 : 28, color: r.realMaxed ? 'var(--acc)' : 'var(--tx)' }} title={r.virt ? `Virtueel level · echt level ${r.level}` : undefined}>{r.shown ?? '–'}{r.top > 99 && <span className="dim" style={{ fontSize: 13 }}>/{r.top}</span>}</span>
            </div>
            {tips[r.name] && <span className="small tr-tip trunc" title={`tick.-advies: ${tips[r.name]}`}><Icon name="spark" size={12} /> {tips[r.name]}</span>}
            <Bar value={r.prog} color={SKILL_COLORS[r.name]} label={r.toNext != null ? `${nl(r.toNext)} XP tot ${r.shown + 1 > r.cap ? 'virtueel ' : ''}${r.shown + 1}` : r.maxed && r.xp != null ? `${short(r.xp)} / 200M XP` : null} />
            <div className="row between small">
              <span className="dim">{r.maxed ? (r.xp >= MAX_XP ? '200M XP · helemaal gemaxt' : r.xp != null ? `Gemaxt · ${short(r.xp)} / 200M XP` : 'Gemaxt') : r.realMaxed ? `${r.cap} ✓ · ${short(r.toTop)} XP tot virtueel ${r.top}` : r.toCap != null ? `${short(r.toCap)} XP tot ${r.cap}` : `Bekijk de 1–${r.cap} route`}</span>
              <Icon name="arrow" size={15} style={{ color: 'var(--dim)' }} />
            </div>
          </a>
        ))}
      </section>}
      {!cfg.skills.length && <Empty title="Geen skills" />}
    </div>
  );
}
