// Combat Achievements (OSRS): je volgende hilt van Ghommal, wat je nu kunt pakken en wat er per boss nog openstaat.
import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { useBack } from '../../lib/scroll.js';
import { gameData } from '../../lib/rs3cost.js';
import { useBosses } from '../../lib/useBosses.js';
import { useBossBoard } from '../../lib/usePrep.js';
import { bossName } from '../../lib/bosses.js';
import { combatPlan, CA_TIERS } from '../../lib/combatach.js';
import { useScene } from '../../lib/scene.js';
import { bossScene, placeScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href, wikiHref } from '../../lib/router.js';
import { nl } from '../../lib/format.js';
import { ErrorBox, Skel, Empty, PageHead } from '../ui.jsx';

const f = (n) => wikiFile('osrs', n), gone = (e) => { e.currentTarget.style.display = 'none'; }, art = (k) => `/api/art/osrs-boss-${k}`;
const KIND = { 'Kill Count': 'Kills', Mechanical: 'Mechanic', Perfection: 'Zonder damage of fouten', Restriction: 'Met een beperking', Speed: 'Op tijd', Stamina: 'Zonder te vertrekken' };
const icon = (d) => f(`Combat Achievements - ${d.toLowerCase()} tier icon.png`), NONE = [];

export default function Combat() {
  const { game, rsn, player, rs3log, update, goals, toast } = useApp(), old = game === 'osrs';
  const data = useAsync(() => gameData('combat', 'osrs'), [old], { enabled: old }), bosses = useBosses(old), { board } = useBossBoard(bosses, old);
  const key = acctKey('osrs', rsn), mine = rs3log?.[key]?.ca || NONE, sync = player.data?.combatTasks || null;
  const have = useMemo(() => new Set([...(sync || []), ...mine].map(Number)), [sync, mine]);
  const status = useMemo(() => new Map(board ? Object.entries(board).flatMap(([group, l]) => l.map((y) => [y.x.b.key, { group, kills: y.x.kills || 0 }])) : []), [board]);
  const p = useMemo(() => (data.data ? combatPlan({ tasks: data.data.tasks, have, status }) : null), [data.data, have, status]);
  const [boss, setBoss] = useBack('Combat.boss', null), [sel, setSel] = useBack('Combat.sel', null), [more, setMore] = useState(false), [tier, setTier] = useBack('Combat.tier', null);
  const a = p?.list.find((t) => t.id === sel) || null, show = a?.boss || p?.near[0]?.boss || p?.now.find((t) => t.boss)?.boss;
  useScene(show ? bossScene(show.key) : placeScene('osrs', 'avontuur'));
  if (!old) return <div className="page"><PageHead title="Combat Achievements" /><Empty icon="sword" title="Alleen voor OSRS">Combat Achievements bestaan alleen in Old School. In RS3 vind je alles bij Achievements.</Empty></div>;
  if (data.error) return <div className="page"><ErrorBox error={data.error} onRetry={data.reload} /></div>;
  if (!p) return <div className="page cp"><div className="cp-top" aria-busy="true"><Skel h={320} /></div><Skel h={300} /></div>;
  const flip = (id) => update('rs3log', (all) => { const s = new Set(all?.[key]?.ca || []); if (s.has(id)) s.delete(id); else s.add(id); return { ...(all || {}), [key]: { ...((all || {})[key] || {}), ca: [...s] } }; });
  const n = p.next, part = n ? Math.max(0, Math.min(1, (p.points - p.from) / Math.max(1, n.need - p.from))) : 1, hilt = `Ghommal's hilt ${n ? n.n : 6} detail.png`;
  const title = a && `Combat Achievement: ${a.n}`, inGoals = a && (goals || []).some((g) => g.game === 'osrs' && g.title === title && !g.doneAt);
  const g = boss && p.bosses.find((x) => x.key === boss), base = g ? g.list : tier ? p.list.filter((t) => t.d === tier).sort((x, y) => x.done - y.done || (y.can === true) - (x.can === true)) : p.now, items = base.slice(0, more ? 999 : 12);
  const pick = (id) => { setSel(id === sel ? null : id); if (id !== sel) window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const nameOf = (t) => (t.boss ? bossName(t.boss) : t.b && t.b !== 'None' ? t.b : 'Overal');
  return (
    <div className="page cp ca">
      <section className="cp-top">
        <div key={a?.id ?? 'start'}>{a ? <>
          <h1 className={a.n.length > 24 ? 'lang' : ''}>{a.n}</h1><p>{a.t}</p>
          <p>{`${a.d}, ${a.p} ${a.p === 1 ? 'punt' : 'punten'}. ${KIND[a.k] || a.k}.`}{a.left > 0 && !a.done ? ` Nog ${nl(a.left)} ${a.left === 1 ? 'kill' : 'kills'}.` : ''}</p>
          <div className="row wrap" style={{ gap: 10 }}>
            {!(sync || NONE).includes(a.id) && <button type="button" className="btn primary" aria-pressed={a.done} onClick={() => flip(a.id)}>{a.done ? 'Toch nog niet' : 'Deze heb ik al'}</button>}
            {a.boss && <a className="btn" href={href('bosses', a.boss.key)}>Boss prep</a>}
            <button type="button" className="btn" disabled={inGoals} onClick={() => { update('goals', (l) => [...(l || []), { id: Date.now().toString(36), type: 'plan', game: 'osrs', title, steps: [{ text: a.t }], createdAt: Date.now() }]); toast(`${a.n} staat bij je Goals`, 'ok'); }}>{inGoals ? 'Staat bij je goals' : 'Zet bij mijn goals'}</button>
            <a className="btn" href={wikiHref(a.n)}>Op de wiki</a><button type="button" className="btn" onClick={() => setSel(null)}>Terug</button></div></>
          : n ? <><b className="cp-n">{nl(n.need - p.points)}</b><h1>{n.need - p.points === 1 ? 'punt' : 'punten'} tot de {n.d}-beloning</h1><p>Je hebt {nl(p.points)} van de {nl(n.need)} punten. Een taak uit elke tier telt mee, een moeilijke taak levert meer op.</p></>
            : <><h1>Je hebt alles</h1><p>Alle Combat Achievements zijn gehaald. Komt er een nieuwe bij, dan staat hij hier.</p></>}
        </div>
        <div className="cp-fig" key={`f${a?.id ?? 'h'}`}>{a?.boss ? <img className="los" src={art(a.boss.key)} alt="" onError={gone} /> : <><img className="grijs" src={f(hilt)} alt="" referrerPolicy="no-referrer" onError={gone} /><img src={f(hilt)} alt={`Voor ${Math.round(part * 100)}% behaald`} style={{ clipPath: `inset(${(1 - part) * 100}% 0 0 0)` }} referrerPolicy="no-referrer" onError={gone} /></>}</div>
      </section>
      <div className="ca-tiers" role="group" aria-label="Tier">{p.tiers.map((t) => <button key={t.d} type="button" className={t.got ? 'got' : ''} aria-pressed={!g && tier === t.d} onClick={() => { setTier(tier === t.d ? null : t.d); setBoss(null); setMore(false); }}><img src={icon(t.d)} alt="" referrerPolicy="no-referrer" onError={gone} /><b>{t.d}</b><small>{t.done} van {t.total}</small><i style={{ '--p': t.total ? t.done / t.total : 0 }} /></button>)}</div>
      {!sync && <p className="wst-small">tick. ziet nog niet welke taken je hebt. Installeer de plugin WikiSync in RuneLite en log één keer in, dan gaat het vanzelf. Je kunt ze ook zelf afvinken.</p>}
      <section className="cp-sec" id="ca-list"><h2>{g ? (g.boss ? bossName(g.boss) : 'Andere monsters') : tier ? `${tier}: ${p.tiers[CA_TIERS.indexOf(tier)].done} van ${p.tiers[CA_TIERS.indexOf(tier)].total}` : 'Deze kun je nu pakken'}</h2>
        <p>{g ? `${g.done} van de ${g.list.length} taken gehaald.` : tier ? 'Wat je aankunt staat vooraan.' : board ? 'Bij bosses die je al versloeg of die je aankunt. De makkelijkste staan vooraan.' : 'Even kijken welke bosses je aankunt.'}{(g || tier) && <> <button type="button" className="ca-back" onClick={() => { setBoss(null); setTier(null); setMore(false); }}>Terug naar mijn lijst</button></>}</p>
        <ul className="ca-list">{items.map((t) => <li key={t.id}><button type="button" className={t.done ? 'done' : t.can === false && !t.tight ? 'locked' : ''} aria-pressed={t.id === sel} onClick={() => pick(t.id)}>{t.boss ? <img src={art(t.boss.key)} alt="" loading="lazy" onError={gone} /> : <img src={icon(t.d)} alt="" referrerPolicy="no-referrer" onError={gone} />}<span><b>{t.n}</b><small>{t.t}</small><em>{t.done ? 'Gehaald' : t.left > 0 ? `Nog ${nl(t.left)} ${t.left === 1 ? 'kill' : 'kills'}` : `${nameOf(t)}, ${t.d}`}</em></span></button></li>)}</ul>
        {base.length > 12 && <button type="button" className="btn" onClick={() => setMore(!more)}>{more ? 'Toon minder' : `Toon alle ${base.length}`}</button>}</section>
      {!g && !tier && p.near.length > 0 && <section className="cp-sec"><h2>Bosses waar je bijna bent</h2><p>Zoveel kills heb je nog nodig voor de volgende taak.</p>
        <ul className="cp-near">{p.near.slice(0, 6).map((t) => <li key={t.id}><a href={href('bosses', t.boss.key)}><img src={bossScene(t.boss.key).img} alt="" className="plek" loading="lazy" onError={gone} /><img src={art(t.boss.key)} alt="" className="wie" loading="lazy" onError={gone} /><b>{t.left}</b><span>{t.left === 1 ? 'kill' : 'kills'} tot {t.want} keer {bossName(t.boss)}</span></a></li>)}</ul></section>}
      <section className="cp-sec"><h2>Per boss</h2><p>Klik op een boss om zijn taken te zien.</p>
        <ul className="ca-boss">{p.bosses.filter((x) => x.boss).sort((x, y) => (y.done / y.list.length < 1) - (x.done / x.list.length < 1) || ['done', 'now', 'tight', 'later', 'locked', null].indexOf(x.group) - ['done', 'now', 'tight', 'later', 'locked', null].indexOf(y.group)).map((x) => <li key={x.key}><button type="button" className={x.group === 'locked' || x.group === 'later' ? 'locked' : ''} aria-pressed={boss === x.key} onClick={() => { setBoss(x.key); setTier(null); setMore(true); document.getElementById('ca-list')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }}><img src={art(x.key)} alt="" loading="lazy" onError={gone} /><b>{bossName(x.boss)}</b><small>{x.done} van {x.list.length}</small><i style={{ '--p': x.done / x.list.length }} /></button></li>)}</ul></section>
    </div>
  );
}
