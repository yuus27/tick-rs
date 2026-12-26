// Titles (RS3, nieuw ontwerp): een kleedkamer. Eén keer je naam, groot; de rest pas je met een klik.
import { useBack } from '../../lib/scroll.js';
import { useEffect, useMemo, useRef } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { rs3Data } from '../../lib/rs3cost.js';
import { questStatus } from '../../lib/wiki.js';
import { titleFacts } from '../../lib/bossproof.js';
import { useQuestPlan } from '../../lib/useQuestPlan.js';
import { useScene } from '../../lib/scene.js';
import { placeScene, questScene, skillScene } from '../../lib/world.js';
import { sortTitles, titleParts, titleGroups, titleFrom, missText } from '../../lib/titles.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { reducedMotion } from '../../lib/motion.js';
import { nl } from '../../lib/format.js';
import { PageHead, ErrorBox, Skel } from '../ui.jsx';
import { pic, swapImg } from '../../lib/pic.js';

const Word = ({ t }) => <span className="ti-c" style={{ '--tc': t.c || 'var(--acc)' }}>{t.n}</span>;
const GROUP_SCENE = { Quests: () => placeScene('rs3', 'avontuur'), 'Bosses en skills': () => skillScene('Slayer'), Minigames: () => skillScene('Firemaking'), Feestdagen: () => skillScene('Dungeoneering'), 'Winkel en overig': () => placeScene('rs3', 'geld') };
const fallback = (e) => { const im = e.currentTarget; if (im.dataset.f) im.style.visibility = 'hidden'; else { im.dataset.f = '1'; swapImg(im, '/api/art/rs3-avontuur'); } };

export default function Wardrobe() {
  const { rsn, questMap, rs3log, update, player } = useApp();
  const key = acctKey('rs3', rsn);
  const data = useAsync(() => rs3Data('titles'), []);
  const { plan, data: quests } = useQuestPlan('zwak', !!rsn);
  const synced = !!player.data?.achIds?.length;
  const ach = useAsync(() => rs3Data('ach'), [synced], { enabled: synced });
  const manual = rs3log?.[key]?.titles;
  const s = useMemo(() => (data.data ? sortTitles(data.data.titles, { questStatus: (n) => questStatus(questMap, n), manual: manual || [], proven: titleFacts(data.data.titles, ach.data?.achievements, player.data?.achIds), missing: plan?.missing }) : null), [ach.data, player.data, data.data, questMap, manual, plan]);
  const groups = useMemo(() => (s ? titleGroups(s.list) : []), [s]);
  const [sel, setSel] = useBack('Wardrobe.sel', null), [group, setGroup] = useBack('Wardrobe.group', null), [q, setQ] = useBack('Wardrobe.q', ''), [max, setMax] = useBack('Wardrobe.max', 48);
  const name = rsn || 'Speler', byKey = useMemo(() => new Map((s?.list || []).map((t) => [t.key, t])), [s]);
  const cur = byKey.get(sel) || s?.wall[0] || s?.quests[0]?.ts[0] || s?.list[0] || null;
  const imgOf = (n) => { const im = quests.data?.quests?.find((x) => x.n === n)?.im; return im ? wikiFile('rs3', im) : null; };
  const scene = useMemo(() => { if (!cur) return null; const im = cur.q && imgOf(cur.q); return im ? questScene(cur.q, im) : (GROUP_SCENE[groups.find((g) => g.list.includes(cur))?.name] || GROUP_SCENE.Quests)(); }, [cur, groups, quests.data]); // eslint-disable-line react-hooks/exhaustive-deps
  useScene(scene);
  const wear = (t, up = true) => { setSel(t.key); if (up) window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); };
  // Bladeren: door wat je hebt, of door de groep die je open hebt staan
  const step = useRef(null);
  step.current = (d) => { if (!s || !cur) return; const g = groups.find((x) => x.name === group), l = g?.list.includes(cur) ? g.list : s.wall.includes(cur) && s.wall.length > 1 ? s.wall : s.list, i = l.indexOf(cur); wear(l[(i + d + l.length) % l.length], false); };
  useEffect(() => {
    const f = (e) => { if (!/^Arrow(Left|Right)$/.test(e.key) || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || document.querySelector('[role="dialog"]')) return; step.current(e.key === 'ArrowRight' ? 1 : -1); };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, []);
  if (!s || !cur) return <div className="page"><PageHead title="Titles" sub="Pas ze op je naam" />{data.error ? <ErrorBox error={data.error} onRetry={data.reload} /> : <Skel h={420} />}</div>;
  const toggle = (k) => update('rs3log', (all) => { const c = new Set(all?.[key]?.titles || []); if (c.has(k)) c.delete(k); else c.add(k); return { ...(all || {}), [key]: { ...((all || {})[key] || {}), titles: [...c] } }; });
  const p = titleParts(cur), word = <Word t={cur} />, miss = cur.q && !cur.own ? s.quests.find((x) => x.q === cur.q) : null, sure = !!cur.q && questStatus(questMap, cur.q) === 'done';
  const next = s.quests.slice(0, 5), find = q.trim().toLowerCase();
  const rows = find ? s.list.filter((t) => `${t.n} ${t.how}`.toLowerCase().includes(find)) : groups.find((g) => g.name === group)?.list || [];
  return (
    <div className="page tw">
      <section className="tw-wear">
        <p>{cur.own ? 'Deze heb je' : 'Deze heb je nog niet'}</p>
        <h1 key={cur.key}>{p.before && <>{word}{p.gap}</>}{name}{p.after && <>{p.gap}{word}</>}</h1>
        <p>{titleFrom(cur)}{miss ? `. ${missText(miss)}.` : ''}</p>
        <div className="row wrap" style={{ gap: 10, justifyContent: 'center' }}>
          <button type="button" className="btn" onClick={() => step.current(-1)}>Vorige</button>
          {miss ? <a className="btn primary" href={href('quests', cur.q)}>Bekijk de quest</a> : <button type="button" className="btn primary" onClick={() => wear(s.list[Math.floor(Math.random() * s.list.length)])}>Verras me</button>}
          <button type="button" className="btn" onClick={() => step.current(1)}>Volgende</button></div>
        {!sure && <label className="tw-own"><input type="checkbox" checked={cur.own} onChange={() => toggle(cur.key)} />Ik heb deze title</label>}
      </section>
      {s.wall.length > 0 && <section className="tw-mine" aria-label={`Je ${s.count} titles`}>{s.wall.map((t) => <button key={t.key} type="button" aria-pressed={t === cur} onClick={() => wear(t)}><Word t={t} /></button>)}</section>}
      {next.length > 0 && <section className="col" style={{ gap: 14 }}><h2 className="h" style={{ textAlign: 'left' }}>Volgende titles om te halen</h2>
        <div className={`tw-get n${next.length}`}>{next.map((r, i) => <button key={r.q} type="button" aria-pressed={r.ts.includes(cur)} onClick={() => wear(r.ts[0])}>
          <img {...pic(imgOf(r.q) || '/api/art/rs3-avontuur')} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallback} />
          {i ? <span>{r.q}<b><Word t={r.ts[0]} /></b></span> : <span>{missText(r)}<b>{r.q}</b>{r.ts.slice(0, 4).map((t, j) => <i key={t.key}>{j > 0 && ', '}<Word t={t} /></i>)}</span>}</button>)}</div></section>}
      <section className="tw-all"><h2 className="h">Pas alle {nl(s.list.length)} titles</h2>
        <div className="wst-pick" role="group" aria-label="Groep">{groups.map((g) => <button key={g.name} type="button" aria-pressed={!find && g.name === group} onClick={() => { setQ(''); setMax(48); setGroup(g.name === group && !find ? null : g.name); }}>{g.name} {nl(g.list.length)}</button>)}</div>
        <input className="input" value={q} onChange={(e) => { setQ(e.target.value); setMax(48); }} placeholder="Zoek een title, boss of quest" aria-label="Zoek een title" />
        {rows.length > 0 && <div className="tw-mine">{rows.slice(0, max).map((t) => <button key={t.key} type="button" aria-pressed={t === cur} onClick={() => wear(t)}><Word t={t} /></button>)}</div>}
        {rows.length > max && <button type="button" className="btn" onClick={() => setMax(max + 96)}>Toon meer</button>}
        {find && !rows.length && <p>Geen title gevonden.</p>}
        <p className="wst-small">Titles van quests vinkt tick. zelf af. Andere titles geeft Jagex niet door, die vink je zelf aan. Bron: RuneScape Wiki.</p>
      </section>
    </div>
  );
}
