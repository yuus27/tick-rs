import { useBack } from '../lib/scroll.js';
import { DEC } from '../lib/lang.js';
import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { short, nl } from '../lib/format.js';
import { timeline, compare, lastActive, records, story, earnedBetween, countedBetween, goalsBetween, dropsBetween, threeWay } from '../lib/progress.js';
import { usePriceBook, priceOf } from '../lib/pricebook.js';
import { kindOf, dropItem } from '../lib/advlog.js';
import { PageHead, Empty, Skel, SkillIcon, Icon, delay } from '../components/ui.jsx';
import Period from '../components/v3/Period.jsx';
import DayWall from '../components/v3/DayWall.jsx';
import { isV3 } from '../lib/places.js';
import { AskButton } from '../components/AskClaude.jsx';
import { useAskClaude, TEMPLATES } from '../lib/askClaude.js';

const K = (v) => (v == null ? '–' : short(v));
const gpK = (v) => (v == null ? '–' : `${v < 0 ? '−' : v > 0 ? '+' : ''}${short(Math.abs(v))}`);
const dur = (ms) => {
  if (!ms) return '0m';
  const m = Math.round(ms / 60e3);
  return m >= 60 ? `${Math.floor(m / 60)}u ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
};
const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const dm = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const DAYS = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];

// Verschil als badge: +34%, −12%, nieuw of =
function Delta({ cur, prev }) {
  if (cur == null) return null;
  let txt;
  let up = cur >= (prev || 0);
  if (cur < 0 || prev < 0) { txt = cur === prev ? '=' : cur > prev ? 'beter' : 'minder'; return <span className={`rsp-delta ${cur >= prev ? 'up' : 'down'}`}>{txt}</span>; }
  if (!prev) { txt = cur ? 'nieuw' : '='; up = true; } else txt = `${cur >= prev ? '+' : '−'}${Math.abs(Math.round(((cur - prev) / prev) * 100))}%`;
  if (prev && cur === prev) txt = '=';
  return <span className={`rsp-delta ${up ? 'up' : 'down'}`}>{txt}</span>;
}

// Verschil met hetzelfde moment in de vorige periode; daaronder ook hoe die hele periode eindigde
function Tile({ label, cur, soFar, prev, fmt = nl, at, full, vs, i, note }) {
  return (
    <div className="rsp-panel rsp-tile rise" style={delay(i, 0.04)}>
      <span className="rsp-lbl">{label}</span>
      <div className="row between" style={{ alignItems: 'baseline', gap: 10 }}>
        <span className="rsp-big">{cur == null ? '–' : fmt(cur)}</span>
        {prev != null && <Delta cur={cur} prev={soFar} />}
      </div>
      <span className="small rsp-mut">{prev == null ? `${vs}: nog geen meting` : `${at}: ${fmt(soFar ?? 0)} · ${full}: ${fmt(prev)}`}{note ? ` · ${note}` : ''}</span>
    </div>
  );
}

// Lijn van nu tegenover een stippellijn van de vorige periode, opgeteld
function CumChart({ c }) {
  const cum = (arr) => { let t = 0; let seen = false; return arr.map((v) => { if (v == null) return null; seen = true; t += v; return seen ? t : null; }); };
  const cu = cum(c.curB);
  const pr = cum(c.prevB);
  const n = c.curB.length;
  const mx = Math.max(1, ...cu.filter((v) => v != null), ...pr.filter((v) => v != null)) * 1.08;
  const X = (i) => 8 + ((i + 1) * 624) / n;
  const Y = (v) => 232 - (v / mx) * 212;
  const path = (arr) => {
    const pts = [[8, 232], ...arr.map((v, i) => (v == null ? null : [X(i), Y(v)]))];
    let d = '';
    let pen = false;
    for (const p of pts) { if (!p) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)} `; pen = true; }
    return d.trim();
  };
  const lastI = cu.reduce((a, v, i) => (v != null ? i : a), -1);
  const dCur = path(cu);
  const area = lastI >= 0 ? `${dCur} L${X(lastI).toFixed(1)} 232 Z` : '';
  return (
    <svg viewBox="0 0 640 240" className="rsp-chart" role="img" aria-label={`XP opgebouwd: ${K(c.cur)} tegen ${K(c.prev)}`}>
      {[232, 162, 92].map((y) => <line key={y} x1="8" y1={y} x2="632" y2={y} stroke={y === 232 ? 'var(--rsp-axis, #4a3f30)' : 'var(--rsp-grid, #2f281f)'} />)}
      {pr.some((v) => v != null) && <path d={path(pr)} fill="none" stroke="var(--rsp-prev, #8a7c64)" strokeWidth="2.5" strokeDasharray="6 6" />}
      {area && <path d={area} fill="var(--rsp-area, rgba(255,200,61,.16))" />}
      {lastI >= 0 && <path d={dCur} fill="none" stroke="var(--rsp-cur, #FFC83D)" strokeWidth="3.5" strokeLinejoin="round" />}
      {lastI >= 0 && <circle cx={X(lastI)} cy={Y(cu[lastI])} r="6" fill="var(--rsp-dot, #FFFF00)" stroke="var(--rsp-dotline, #000)" strokeWidth="2" />}
    </svg>
  );
}

function Bars({ c }) {
  const mx = Math.max(1, ...c.curB.filter((v) => v != null), ...c.prevB.filter((v) => v != null));
  const h = (v) => `${v == null ? 0 : Math.max(v > 0 ? 2 : 0, (v / mx) * 100)}%`;
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="rsp-bars">
        {c.curB.map((v, i) => (
          <div key={i} className="rsp-barcol" title={`${c.P.labels[i]}: ${K(v)} tegen ${K(c.prevB[i])}`}>
            <i className="prev" style={{ height: h(c.prevB[i]) }} />
            <i className="cur" style={{ height: h(v) }} />
          </div>
        ))}
      </div>
      <div className="row" style={{ gap: 6 }}>{c.P.labels.slice(0, c.curB.length).map((l) => <span key={l} className="rsp-axis" style={{ flex: 1, textAlign: 'center' }}>{l}</span>)}</div>
    </div>
  );
}

function SkillRows({ rows }) {
  const list = rows.filter((r) => r.cur || r.prev);
  if (!list.length) return <span className="small rsp-mut">Nog geen XP gezien in deze twee periodes.</span>;
  const top = list.slice(0, 7);
  const rest = list.slice(7);
  if (rest.length) top.push({ skill: `Overige (${rest.length})`, cur: rest.reduce((a, r) => a + r.cur, 0), prev: rest.reduce((a, r) => a + r.prev, 0), other: true });
  const mx = Math.max(1, ...top.map((r) => Math.max(r.cur, r.prev)));
  return (
    <div className="col" style={{ gap: 10 }}>
      {top.map((r, i) => (
        <div key={r.skill} className="rsp-srow rise" style={delay(i, 0, 0.03)}>
          <span className="row" style={{ gap: 8, minWidth: 0 }}>{!r.other && <SkillIcon skill={r.skill} size={18} />}<span className="trunc" style={{ fontWeight: 600, fontSize: 13 }}>{r.skill}</span></span>
          <span className="col" style={{ gap: 3 }}>
            <span className="rsp-track"><i className="cur" style={{ width: `${(r.cur / mx) * 100}%` }} /></span>
            <span className="rsp-track thin"><i className="prev" style={{ width: `${(r.prev / mx) * 100}%` }} /></span>
          </span>
          <span className="rsp-num">{K(r.cur)}</span>
          <span style={{ textAlign: 'right' }}><Delta cur={r.cur} prev={r.prev} /></span>
        </div>
      ))}
    </div>
  );
}

function Records({ rec, c }) {
  const rows = [];
  if (rec?.day) rows.push({ what: 'Best day', when: `${DAYS[new Date(rec.day.start).getDay()]} ${dm(rec.day.start)}`, val: K(rec.day.total), isNew: c.P.kind === 'day' && rec.day.start === c.P.cur });
  if (rec?.week) rows.push({ what: 'Best week', when: `${dm(rec.week.start)} t/m ${dm(rec.week.end - 864e5)}`, val: K(rec.week.total), isNew: c.P.kind === 'week' && rec.week.start === c.P.cur });
  if (rec?.month) { const d = new Date(rec.month.start); rows.push({ what: 'Best month', when: `${['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'][d.getMonth()]} ${d.getFullYear()}`, val: K(rec.month.total), isNew: c.P.kind === 'month' && rec.month.start === c.P.cur }); }
  if (rec) rows.push({ what: 'Longest streak', when: rec.current ? `nu ${rec.current} dag${rec.current === 1 ? '' : 'en'} op rij` : 'dagen op rij met XP', val: nl(rec.longest), plain: true });
  if (!rows.length) return <span className="small rsp-mut">Records verschijnen zodra tick. een paar dagen heeft gemeten.</span>;
  return (
    <div className="col">
      {rows.map((r) => (
        <div key={r.what} className="rsp-rec">
          <Icon name={r.plain ? 'clock' : 'star'} size={18} style={{ color: r.plain ? 'var(--rsp-mut)' : 'var(--rsp-cur, #FFC83D)', flex: 'none' }} />
          <div className="col grow" style={{ gap: 1, minWidth: 0 }}><span style={{ fontWeight: 600 }}>{r.what}</span><span className="small rsp-mut">{r.when}</span></div>
          <div className="col" style={{ alignItems: 'flex-end', gap: 1 }}><span className="rsp-num">{r.val}</span>{r.isNew && <span className="rsp-new">NIEUW RECORD</span>}</div>
        </div>
      ))}
    </div>
  );
}

// "Inclusief inhaal-synchronisatie": XP uit een tijd waarin tick. niet mat, die nu in één keer meetelt
function CatchUpNote({ c }) {
  const when = (t) => new Date(t).toLocaleString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const parts = [['cur', c.P.curName.toLowerCase()], ['prev', c.P.prevName.toLowerCase()]].filter(([k]) => c.catchUp[k]);
  return (
    <div className="rsp-note small" role="note">
      <b>Inclusief inhaal-synchronisatie.</b>{' '}
      {parts.map(([k, name], i) => {
        const x = c.catchUp[k];
        return <span key={k}>{i ? ' ' : ''}Tussen {when(x.since)} en {when(x.until)} heeft tick. niet gemeten: {K(x.xp)} XP uit die tijd ({x.skills.slice(0, 4).join(', ')}{x.skills.length > 4 ? ', …' : ''}) telt mee voor {name}, maar kan deels van eerder zijn.</span>;
      })}
      {' '}Bij RS3 verdeelt tick. XP over de dagen met de level-ups uit je Adventurer's Log; wat daar niet in staat, blijft hier staan. Laat tick. openstaan (of start het met Windows) voor nauwkeurige dagen.
    </div>
  );
}

export default function Progress() {
  const { game, cfg, player, rsn, xphist, sessions, advlog, wealth, goals, settings } = useApp();
  const book = usePriceBook(game);
  const [kind, setKind] = useBack('Progress.kind', 'week');
  const skills = player.data?.skills;
  // Na het wisselen van account of spel heel even niet rekenen met de stats van de vorige
  const fresh = !!skills?.length && skills.every((s) => s.name === 'Overall' || cfg.skills.includes(s.name));
  const hist = useMemo(() => [...(sessions?.history || []), ...(sessions?.active ? [{ ...sessions.active, end: Date.now() }] : [])].filter((h) => h.game === game), [sessions, game]);
  const log = advlog?.[acctKey(game, rsn)] || null;
  // Met het Adventurer's Log (RS3) verdeelt tick. XP uit een periode zonder metingen over de juiste dagen
  const tl = useMemo(() => (fresh ? timeline(xphist, game, rsn, skills, Date.now(), Array.isArray(log) ? log : null) : []), [xphist, game, rsn, skills, fresh, log]);
  const [empty, setEmpty] = useState(false); // toch de lege periode van nu bekijken
  const fresh0 = useMemo(() => (tl.length ? compare(kind, { tl, game, log: Array.isArray(log) ? log : null, sessions: hist }) : null), [tl, kind, game, log, hist]);
  // Nog niets gedaan deze dag, week of maand? Dan laat tick. de laatste periode zien waarin je wel speelde
  const past = useMemo(() => (fresh0 && !fresh0.cur ? lastActive(kind, { tl, game, log: Array.isArray(log) ? log : null, sessions: hist }) : null), [fresh0, tl, kind, game, log, hist]);
  const c = past && !empty ? past : fresh0;
  const rec = useMemo(() => records(tl), [tl]);
  const quiet = { day: 'Vandaag nog niet gespeeld', week: 'Deze week nog niet gespeeld', month: 'Deze maand nog niet gespeeld' }[kind];
  const s = !c ? null : c.past ? { headline: quiet, text: `Dit is ${c.P.curName.toLowerCase()}, ${c.P.range}: ${K(c.cur)} XP en ${nl(c.levels.cur)} ${c.levels.cur === 1 ? 'level' : 'levels'}.${c.perSkill[0]?.cur ? ` De meeste XP ging naar ${c.perSkill[0].skill}.` : ''}` } : story(c, rec);
  // Het grote getal: tegen heel de vorige periode als je die al voorbij bent, anders tegen hetzelfde moment
  const beat = c && c.prev > 0 && c.cur >= c.prev;
  const ratio = !c || !c.cur ? null : beat ? c.cur / c.prev : c.prevSoFar > 0 ? c.cur / c.prevSoFar : null;
  const atLbl = c?.past ? 'Toen' : c?.P.kind === 'day' ? 'Gisteren rond nu' : `${c?.P.prevName} tot nu`;
  const ahead = c && c.prevSoFar != null && c.cur != null ? c.cur - c.prevSoFar : null;
  // GP, gehaalde doelen en (RS3) drops in dezelfde periodes
  const extra = useMemo(() => {
    if (!c) return null;
    const now = c.past ? c.P.curEdges[c.P.curEdges.length - 1] - 1 : Date.now();
    const owner = acctKey(game, rsn);
    const w = rsn ? wealth?.[owner] : null;
    const mine = (goals || []).filter((g) => g.game === game && (!g.owner || g.owner === owner));
    const gp = threeWay(c.P, now, (a, b) => earnedBetween(w, a, b)), counted = c.P ? threeWay(c.P, now, (a, b) => countedBetween(w, a, b)).cur || 0 : 0;
    const done = threeWay(c.P, now, (a, b) => goalsBetween(mine, a, b));
    const drops = game === 'rs3' && Array.isArray(log) ? threeWay(c.P, now, (a, b) => dropsBetween(log, a, b, kindOf, dropItem, (n) => priceOf(book.data, n)?.price ?? null)) : null;
    return { gp, counted, done, drops, hasW: !!w?.hist?.length };
  }, [c, game, rsn, wealth, goals, log, book.data]);

  const periodName = { day: 'vandaag', week: 'deze week', month: 'deze maand' }[kind];
  const ask = () => ({
    pagina: 'progress', titel: `Progressie (${periodName})`,
    vragen: [kind === 'week' ? TEMPLATES.mijn_week.vraag() : `Wat ging goed en wat minder ${periodName}?`, `Waar kan ik ${kind === 'day' ? 'morgen' : kind === 'week' ? 'volgende week' : 'volgende maand'} het meest winnen?`],
    context: { Game: cfg.short, Periode: kind },
    data: c ? [
      `XP ${periodName}: ${c.cur ?? 0}; ${c.P.vsShort} op dit moment: ${c.prevSoFar ?? '?'}; heel ${c.P.vsShort}: ${c.prev ?? '?'}${c.partialPrev ? ' (deels gemeten)' : ''}`,
      `Levels omhoog: ${c.levels.cur ?? 0} (ervoor: ${c.levels.prev ?? '?'}); quests: ${c.quests.cur ?? 0} (ervoor: ${c.quests.prev ?? '?'})`,
      (c.perSkill || []).filter((r) => r.cur || r.prev).length ? `XP per skill (nu / ervoor): ${(c.perSkill || []).filter((r) => r.cur || r.prev).slice(0, 10).map((r) => `${r.skill} ${r.cur}/${r.prev}`).join(', ')}` : null,
      s?.headline ? `tick. zegt: ${s.headline}` : null,
    ].filter(Boolean) : [],
    tools: ['progress_compare', 'activity_log'],
  });
  useAskClaude(ask);

  const numbers = c && (
          <>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 148px), 1fr))', gap: 14 }}>
              <Tile i={0} label="XP gained" cur={c.cur} soFar={c.prevSoFar} prev={c.prev} fmt={K} at={atLbl} full={c.P.full} vs={c.P.prevName} note={c.partialPrev ? 'deels gemeten' : null} />
              <Tile i={1} label="Levels gained" cur={c.levels.cur} soFar={c.levels.soFar} prev={c.prev == null ? null : c.levels.prev} at={atLbl} full={c.P.full} vs={c.P.prevName} />
              <Tile i={2} label="Quests" cur={c.quests.cur} soFar={c.quests.soFar} prev={c.quests.prev} at={atLbl} full={c.P.full} vs={c.P.prevName} note={game === 'rs3' && Array.isArray(log) && log.length ? null : 'uit je sessies'} />
              <Tile i={3} label="Play time" cur={c.play.cur} soFar={c.play.soFar} prev={c.play.prev} fmt={dur} at={atLbl} full={c.P.full} vs={c.P.prevName} note="uit je sessies" />
              {extra && <Tile i={4} label="GP gained" cur={extra.gp.cur} soFar={extra.gp.soFar} prev={extra.gp.prev} fmt={gpK} at={atLbl} full={c.P.full} vs={c.P.prevName} note={extra.hasW ? 'uit Wealth' : 'vul je cash in bij Wealth'} />}
              {extra && <Tile i={5} label="Goals reached" cur={extra.done.cur} soFar={extra.done.soFar} prev={extra.done.prev} at={atLbl} full={c.P.full} vs={c.P.prevName} />}
              {extra?.drops && <Tile i={6} label="Drops" cur={extra.drops.cur.n} soFar={extra.drops.soFar.n} prev={extra.drops.prev.n} at={atLbl} full={c.P.full} vs={c.P.prevName} note={extra.drops.cur.value ? `samen ${K(extra.drops.cur.value)} GP` : "uit je Adventurer's Log"} />}
            </div>
            {(c.catchUp?.cur || c.catchUp?.prev) && <CatchUpNote c={c} />}

            <div className="row wrap" style={{ gap: 20, alignItems: 'stretch' }}>
              <section className="rsp-panel col rise" style={{ flex: '999 1 600px', minWidth: 0 }}>
                <div className="rsp-title">
                  <h2>XP gained</h2>
                  <div className="row" style={{ gap: 14 }}>
                    <span className="rsp-legend"><i className="cur" />{c.P.curName}</span>
                    <span className="rsp-legend"><i className="prev" />{c.P.prevName}</span>
                  </div>
                </div>
                <div className="col" style={{ padding: '14px 18px 14px', gap: 6 }}>
                  <CumChart c={c} />
                  <div className="row between rsp-axis" style={{ padding: '0 2px' }}>{c.P.ticks.map((t) => <span key={t}>{t}</span>)}</div>
                  {ahead != null && c.prev != null && (
                    <span style={{ paddingTop: 6 }}>
                      <b style={{ color: ahead >= 0 ? 'var(--rsp-up)' : 'var(--rsp-down)' }}>{ahead >= 0 ? '+' : '−'}{K(Math.abs(ahead))}</b>{' '}
                      {ahead >= 0 ? 'voor' : 'achter'} op {c.P.vsShort} op hetzelfde moment
                    </span>
                  )}
                </div>
              </section>
              <section className="rsp-panel col rise" style={{ flex: '1 1 320px', minWidth: 0, animationDelay: '.05s' }}>
                <div className="rsp-title"><h2>Records</h2>{rec && <span className="small rsp-mut">sinds {dm(rec.since)}</span>}</div>
                <div style={{ padding: '6px 14px 12px' }}><Records rec={rec} c={c} /></div>
              </section>
            </div>

            <div className="row wrap" style={{ gap: 20, alignItems: 'stretch' }}>
              <section className="rsp-panel col rise" style={{ flex: '1 1 480px', minWidth: 0 }}>
                <div className="rsp-title"><h2>{c.P.barsTitle}</h2><span className="small rsp-mut">kleur = nu, grijs = ervoor</span></div>
                <div style={{ padding: '16px 18px 14px' }}><Bars c={c} /></div>
              </section>
              <section className="rsp-panel col rise" style={{ flex: '1 1 480px', minWidth: 0, animationDelay: '.05s' }}>
                <div className="rsp-title"><h2>Where you grew</h2><span className="small rsp-mut">XP per skill, nu tegen ervoor</span></div>
                <div style={{ padding: '16px 18px' }}><SkillRows rows={c.perSkill} /></div>
              </section>
            </div>
            <span className="small dim">tick. meet je XP elke keer dat het je stats ophaalt. Dagen waarop tick. dicht was, tellen mee bij de eerstvolgende meting.</span>
          </>
  );
  // Nog geen XP gemeten in deze of een eerdere periode? Dan laat tick. zien wat er al in je log staat
  if (game === 'rs3' && isV3(settings) && rsn && player.data && (!c || (!c.cur && !c.prev && !past))) return <DayWall />;
  if (game === 'rs3' && isV3(settings) && rsn && c) return (
    <Period c={c} rec={rec} kind={kind} setKind={(k) => { setKind(k); setEmpty(false); }} hist={hist} log={log} note={c.past ? `${quiet}. Dit is ${c.P.curName.toLowerCase()}, ${c.P.range}.` : null}
      actions={<div className="row wrap" style={{ gap: 10, marginTop: 14 }}>{past && <button type="button" className="btn" onClick={() => setEmpty(!empty)}>{empty ? `Toon ${past.P.curName.toLowerCase()}` : `Toon toch ${periodName}`}</button>}<AskButton ask={() => ({ ...ask(), vraag: `Wat ging goed en wat minder ${periodName}?` })} label="Vraag AI wat goed ging" /></div>}>{numbers}</Period>
  );

  return (
    <div className="page col rsp" style={{ gap: 20 }}>
      <PageHead
        eyebrow={<><span>{cfg.label}</span><span className="dim">{rsn ? `progress van ${rsn}` : 'progress'}</span></>}
        title="Hoe ver ben je gekomen?"
        sub={c ? `${c.P.curName}${c.P.range ? ` (${c.P.range})` : ''}, vergeleken met ${c.P.vsShort}` : 'Je XP, levels en quests, vergeleken met de dag, week of maand ervoor'}
        right={<div className="rsp-seg" role="group" aria-label="Periode">{[['day', 'Dag'], ['week', 'Week'], ['month', 'Maand']].map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}</div>}
      />

      {!rsn ? <Empty icon="info" title="Stel je RSN in">Dan meet tick. je XP en zie je hier hoe je vooruitgaat.</Empty>
        : player.loading && !player.data ? <Skel h={320} />
        : !c ? <Empty icon="chart" title="tick. meet vanaf nu">Elke keer dat tick. je stats ophaalt, bewaart het een meting. Morgen zie je hier je eerste vergelijking.</Empty>
        : (
          <>
            <section className="rsp-scroll rise">
              <div className="col grow" style={{ gap: 6, minWidth: 0, flex: '1 1 380px' }}>
                <span className="rsp-kicker">{c.P.kicker}</span>
                <h2 className="rsp-headline">{s.headline}</h2>
                <p style={{ margin: 0, lineHeight: 1.55 }}>{s.text}</p>
                <div className="row wrap" style={{ gap: 10 }}>{past && <button type="button" className="btn sm" onClick={() => setEmpty(!empty)}>{empty ? `Toon ${past.P.curName.toLowerCase()}` : `Toon toch ${periodName}`}</button>}<AskButton ask={() => ({ ...ask(), vraag: `Wat ging goed en wat minder ${periodName}?` })} label={`Wat ging goed of slecht ${periodName}?`} /></div>
              </div>
              {ratio != null && c.cur > 0 && (
                <div className="rsp-mult">
                  <span className="rsp-multv" style={{ color: ratio >= 1 ? 'var(--rsp-good, #1F6A1F)' : 'var(--rsp-bad, #8A2A12)' }}>{ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1).replace('.', DEC)}×</span>
                  <span>zoveel XP als {beat ? `heel ${c.P.vsShort}` : `${c.P.vsShort} op dit moment`}</span>
                </div>
              )}
            </section>

            {numbers}
          </>
        )}
    </div>
  );
}
