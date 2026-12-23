import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { Icon, PageHead, Ring, Bar, SkillIcon, ItemIcon, Empty, delay, CountUp, Gp } from '../components/ui.jsx';
import { isV3 } from '../lib/places.js';
import { href } from '../lib/router.js';
import { nl, short } from '../lib/format.js';
import { xpFor, levelFor, MAX_XP } from '../lib/xp.js';
import { goalTargetXp, goalLabel, parseXp } from '../lib/xptrack.js';
import { virtualMax } from '../lib/vlevels.js';
import { goalMax } from '../lib/games.js';
import { questStatus } from '../lib/wiki.js';
import { acctKey } from '../lib/store.jsx';
import { usePriceBook } from '../lib/pricebook.js';
import { wealthNow, ratePerDay, parseGp } from '../lib/wealth.js';
import { timeseries } from '../lib/market.js';
import { useAsync } from '../lib/api.js';
import { AskButton } from '../components/AskClaude.jsx';
import { useAskClaude } from '../lib/askClaude.js';
import GoalWall from '../components/v3/GoalWall.jsx';
import { completeGoal, reopenGoal, removeGoal, restoreGoal, toggleStep, parseSteps, stepDone, openCost } from '../lib/goals.js';

// Hoeveel de prijs van een item de afgelopen week veranderde
function WeekTrend({ game, id, price }) {
  const ts = useAsync(() => timeseries(game, id, game === 'osrs' ? '1h' : '7d'), [game, id]);
  const pts = (ts.data || []).map((p) => ({ t: p.t < 1e12 ? p.t * 1000 : p.t, v: p.hi != null && p.lo != null ? (p.hi + p.lo) / 2 : p.hi ?? p.lo })).filter((p) => p.v);
  if (!pts.length || !price) return null;
  const cut = Date.now() - 7 * 864e5;
  const then = pts.filter((p) => p.t <= cut).pop() || pts[0];
  const ch = (price - then.v) / then.v;
  if (!Number.isFinite(ch) || Math.abs(ch) < 0.001) return <span className="small dim">prijs deze week gelijk gebleven</span>;
  return <span className={`small ${ch < 0 ? 'up' : 'down'}`}>{ch < 0 ? 'goedkoper' : 'duurder'} geworden: {ch > 0 ? '+' : ''}{(ch * 100).toFixed(1)}% deze week</span>;
}

function Streak({ days = [] }) {
  const set = new Set(days);
  const cells = [];
  const today = new Date();
  for (let i = 7 * 12 - 1; i >= 0; i--) {
    const d = new Date(today); d.setDate(today.getDate() - i);
    cells.push({ key: d.toISOString().slice(0, 10), on: set.has(d.toISOString().slice(0, 10)) });
  }
  let streak = 0;
  for (let i = cells.length - 1; i >= 0 && cells[i].on; i--) streak++;
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 14 }}>
        <span className="icon-tile" style={{ width: 46, height: 46, borderRadius: 13 }}><Icon name="flame" size={22} style={{ color: 'var(--down)', animation: 'flame 1.6s ease-in-out infinite' }} /></span>
        <div className="col" style={{ gap: 1 }}>
          <span className="num" style={{ fontSize: 26 }}>{streak} {streak === 1 ? 'dag' : 'dagen'}</span>
          <span className="small muted">op rij tick. geopend · {days.length} dagen totaal</span>
        </div>
      </div>
      <div role="img" aria-label="Activiteit laatste 12 weken" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 15px)', gridAutoFlow: 'column', gridTemplateRows: 'repeat(7, 15px)', gap: 4 }}>
        {cells.map((c, i) => <span key={c.key} title={c.key} style={{ borderRadius: 4, background: c.on ? 'var(--acc)' : 'var(--s3)', opacity: c.on ? 1 : 0.7, animation: `pop .4s ${0.2 + i * 0.006}s both` }} />)}
      </div>
    </div>
  );
}

// Afvinkbare checklist van een doel: materialen met aantal en kosten, en levels (die vinkt tick. zelf af)
function Steps({ goal, levels, book, onToggle }) {
  const steps = goal.steps || [];
  if (!steps.length) return null;
  const price = (n) => book?.byName?.[String(n).toLowerCase()]?.price ?? null;
  const cost = openCost(goal, price, levels);
  const done = steps.filter((st) => stepDone(st, levels)).length;
  return (
    <div className="col goal-steps" style={{ gap: 4 }}>
      <span className="row between small"><span className="dim">Plan · {done}/{steps.length} klaar</span>{cost.gp > 0 && <span className="row dim" style={{ gap: 4 }}>nog nodig <Gp value={Math.round(cost.gp)} size={12} />{cost.unknown ? ` + ${cost.unknown} zonder prijs` : ''}</span>}</span>
      {steps.map((st) => {
        const ok = stepDone(st, levels);
        const auto = !!(st.skill && st.level);
        const p = st.item && st.qty ? price(st.item) : null;
        return (
          <label key={st.id} className={`row small goal-step ${ok ? 'ok' : ''}`} style={{ gap: 8 }} title={auto ? `Vinkt vanzelf af als je ${st.level} ${st.skill} hebt (nu ${levels[st.skill] ?? '?'})` : undefined}>
            <input type="checkbox" checked={ok} disabled={auto} onChange={() => onToggle(st.id)} />
            {auto && <SkillIcon skill={st.skill} size={13} />}
            <span className="grow">{st.text}{auto && !ok ? <span className="dim"> (nu {levels[st.skill] ?? '?'})</span> : null}</span>
            {p != null && <span className="dim mono"><Gp value={Math.round(p * st.qty)} size={11} /></span>}
            {!p && st.gp ? <span className="dim mono">{st.gp < 0 ? '+' : ''}<Gp value={Math.abs(st.gp)} size={11} /></span> : null}
          </label>
        );
      })}
    </div>
  );
}

export default function Goals() {
  const { game, cfg, goals, update, player, levels, settings, toast, questMap, rsn, wealth, journal } = useApp();
  const book = usePriceBook(game);
  const akey = rsn ? acctKey(game, rsn) : null;
  const w = akey ? wealth?.[akey] : null;
  const wnow = useMemo(() => (w && w.cash != null && book.data ? wealthNow(w, journal, game, akey, settings, book.data) : null), [w, book.data, journal, game, akey, settings]);
  const gpRate = wnow ? ratePerDay(w, wnow, journal, game, akey, settings) : null;
  const [gpKind, setGpKind] = useState('gp');
  const [gpVal, setGpVal] = useState('');
  const skills = player.data?.skills || [];
  const pq = questMap;
  const [skill, setSkill] = useState(cfg.skills[0]);
  const [lvl, setLvl] = useState('70');
  const [rate, setRate] = useState({});

  const mine = (goals || []).filter((g) => g.game === game);
  const rows = useMemo(() => mine.map((g) => {
    if (g.type === 'skill') {
      const s = skills.find((x) => x.name === g.skill);
      const start = g.startXp ?? 0;
      const target = goalTargetXp(g);
      const left = s?.xp != null ? Math.max(0, target - s.xp) : null;
      const prog = s?.xp != null ? Math.max(0, Math.min(1, (s.xp - start) / Math.max(1, target - start))) : 0;
      return { ...g, prog, left, done: left === 0, cur: s?.level };
    }
    if (g.type === 'gp' || g.type === 'item') {
      const price = g.type === 'item' ? book.data?.byId?.[g.itemId]?.buy ?? book.data?.byId?.[g.itemId]?.price ?? null : null;
      const target = g.type === 'gp' ? g.amount : price;
      // Vermogensdoel: alles wat je hebt. Item kopen: alleen je cash (je Tbow verkopen voor een Masori telt niet).
      const have = wnow ? (g.type === 'item' ? wnow.cashNow : wnow.total) : null;
      const left = target != null && have != null ? Math.max(0, target - have) : null;
      const prog = target && have != null ? Math.max(0, Math.min(1, have / target)) : 0;
      const eta = left > 0 && gpRate > 0 ? Date.now() + (left / gpRate) * 864e5 : null;
      return { ...g, target, price, have, left, prog, eta, done: left === 0 };
    }
    if (g.type === 'plan') {
      const steps = g.steps || [];
      const ok = steps.filter((st) => stepDone(st, levels)).length;
      return { ...g, prog: steps.length ? ok / steps.length : 0, done: steps.length > 0 && ok === steps.length };
    }
    const reqs = (g.skills || []).map((r) => ({ ...r, mine: levels[r.skill] ?? null, ok: (levels[r.skill] ?? 1) >= r.level, left: Math.max(0, xpFor(r.level, r.skill) - (skills.find((x) => x.name === r.skill)?.xp ?? 0)) }));
    const st = questStatus(pq, g.title);
    const prog = st === 'done' ? 1 : reqs.length ? reqs.filter((r) => r.ok).length / reqs.length * 0.9 : 0;
    return { ...g, reqs, prog, done: st === 'done', status: st };
  }), [mine, skills, levels, pq, book.data, wnow, gpRate]);

  const add = (e) => { e.preventDefault(); addSkill(skill, lvl); };
  // Geeft true als het goal erbij staat
  const addSkill = (skill, lvl) => {
    const s = skills.find((x) => x.name === skill);
    // Een level (tot de virtuele max) of een XP-bedrag zoals 50m of 200m
    const v = parseXp(lvl);
    const vmax = virtualMax(game, skill);
    if (!v || v < 2) { toast('Vul een level of XP in, bv. 85 of 50m', 'warn'); return false; }
    if (v <= 200) {
      if (v > vmax) { toast(`${skill} gaat tot level ${vmax}; voor meer vul je XP in, bv. 200m`, 'warn'); return false; }
      if (s && (s.xp != null ? s.xp >= xpFor(v, skill) : s.level >= v)) { toast(`Je bent al ${s.level} ${skill}`, 'warn'); return false; }
      update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'skill', game, skill, level: v, startXp: s?.xp ?? 0, createdAt: Date.now() }]);
    } else {
      const xp = Math.min(MAX_XP, v);
      if (s?.xp != null && s.xp >= xp) { toast(`Je hebt al ${nl(s.xp)} XP in ${skill}`, 'warn'); return false; }
      update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'skill', game, skill, level: Math.min(goalMax(game, skill), levelFor(xp, skill, goalMax(game, skill))), targetXp: xp, startXp: s?.xp ?? 0, createdAt: Date.now() }]);
    }
    return true;
  };
  const del = (id) => {
    let removed = null;
    update('goals', (g) => { const r = removeGoal(g, id); removed = r; return r.list; });
    toast('Doel verwijderd', { kind: 'info', ms: 7000, action: { label: 'Ongedaan maken', run: () => removed?.goal && update('goals', (g) => restoreGoal(g, removed.goal, removed.index)) } });
  };
  const complete = (id) => {
    update('goals', (g) => completeGoal(g, id).list);
    toast('Doel afgevinkt', { kind: 'ok', ms: 7000, action: { label: 'Ongedaan maken', run: () => update('goals', (g) => reopenGoal(g, id)) } });
  };
  const reopen = (id) => { update('goals', (g) => reopenGoal(g, id)); toast('Doel staat weer open', 'ok'); };
  const tick = (gid, stepId) => update('goals', (g) => toggleStep(g, gid, stepId));
  const [planTitle, setPlanTitle] = useState('');
  const [planText, setPlanText] = useState('');
  const addPlan = (e, after) => {
    e.preventDefault();
    const steps = parseSteps(planText, cfg.skills);
    if (!planTitle.trim() || !steps.length) { toast('Geef je doel een naam en minstens één stap', 'warn'); return; }
    update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'plan', game, title: planTitle.trim().slice(0, 80), steps, createdAt: Date.now() }]);
    setPlanTitle(''); setPlanText('');
    toast('Doel met plan toegevoegd', 'ok');
    after?.();
  };
  const addQuest = (title) => { if (active.some((r) => r.type === 'quest' && r.title === title)) { toast('Dit doel staat al bij je Goals', 'info'); return; } update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'quest', game, title, skills: [], createdAt: Date.now() }]); };
  const addGp = (e, after) => {
    e.preventDefault();
    if (gpKind === 'gp') {
      const v = parseGp(gpVal);
      if (!v || v < 1000) { toast('Vul een bedrag in, bv. 1b of 500m', 'warn'); return; }
      update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'gp', game, amount: v, createdAt: Date.now() }]);
    } else {
      const it = book.data?.byName?.[gpVal.trim().toLowerCase()];
      if (!it) { toast('Kies een item uit de lijst', 'warn'); return; }
      update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'item', game, itemId: it.id, name: it.name, createdAt: Date.now() }]);
    }
    setGpVal('');
    after?.();
  };
  const itemOptions = useMemo(() => Object.values(book.data?.byId || {}).filter((x) => x.price >= 1e6).sort((a, b) => b.price - a.price).slice(0, 2500), [book.data]);
  const active = rows.filter((r) => !r.doneAt);
  const achieved = rows.filter((r) => r.doneAt).sort((a, b) => b.doneAt - a.doneAt);
  const avg = active.length ? active.reduce((a, r) => a + r.prog, 0) / active.length : 0;

  // Vraag Claude: per doel, en voor de pagina als geheel
  const goalName = (r) => (r.type === 'skill' ? goalLabel(r).replace(' → ', ' ') : r.type === 'gp' ? `${short(r.amount)} wealth` : r.type === 'item' ? `Buy ${r.name}` : r.title);
  const stepLine = (r) => ((r.steps || []).length ? `; plan: ${r.steps.map((st) => `${stepDone(st, levels) ? '[x]' : '[ ]'} ${st.text}`).join(', ')}` : '');
  const goalLine = (r) => (r.type === 'skill' ? `${goalName(r)}: nu level ${r.cur ?? '?'}${r.left != null ? `, nog ${nl(r.left)} XP` : ''}${r.plan ? `, opgeslagen plan: ${r.plan.steps.map((st) => `${st.from}-${st.to} ${st.o}`).join('; ')}` : ''}`
    : r.type === 'gp' || r.type === 'item' ? `${goalName(r)}${r.price ? ` (prijs nu ${short(r.price)})` : ''}`
      : r.type === 'plan' ? `${r.title}${stepLine(r)}`
      : `${r.title}: ${r.status === 'done' ? 'voltooid' : r.status === 'started' ? 'bezig' : 'nog niet begonnen'}${(r.reqs || []).length ? `; skill-eisen ${r.reqs.map((q) => `${q.skill} ${q.level} (ik: ${q.mine ?? '?'})`).join(', ')}` : ''}`) + (r.type !== 'plan' ? stepLine(r) : '');
  const askGoal = (r) => ({
    pagina: 'goals', titel: `Goal: ${goalName(r)}`,
    vragen: r.type === 'plan' ? [`Wat is de slimste volgorde voor "${r.title}", en mis ik nog eisen?`] : r.type === 'quest' ? [`Wat heb ik nog nodig voor ${r.title} en wat is de snelste route daarheen?`] : r.type === 'skill' ? [`Wat is de snelste route naar ${goalName(r)}?`, `Wat is de goedkoopste route naar ${goalName(r)}?`] : [`Wat is de snelste manier om ${goalName(r)} te halen met mijn account?`],
    context: { Game: cfg.short, Doel: goalName(r), Soort: r.type, Voortgang: `${Math.round(r.prog * 100)}%` },
    data: [goalLine(r)],
    tools: r.type === 'skill' && game === 'rs3' ? ['rs3_xp_cost', 'get_tick_data'] : r.type === 'quest' ? ['read_wiki_page', 'list_quests'] : ['money_making_for_me', 'get_tick_data'],
  });
  useAskClaude(() => ({
    pagina: 'goals', titel: 'Goals',
    vragen: ['In welke volgorde pak ik mijn doelen het best aan?', 'Welk doel kan ik deze week het makkelijkst halen?'],
    context: { Game: cfg.short, 'Open doelen': active.length },
    data: active.slice(0, 12).map(goalLine),
    tools: ['get_tick_data'],
  }));

  const v3 = isV3(settings);
  // Het doel dat het dichtst bij de finish is
  const lead = [...active].sort((a, b) => b.prog - a.prog)[0];

  // weekplan: openstaande XP per skill-doel, verdeeld over stappen
  const plan = active.flatMap((r) => r.type === 'skill' && !r.done && r.left ? [{ key: r.id, label: goalLabel(r), skill: r.skill, xp: r.left }] : (r.reqs || []).filter((q) => !q.ok).map((q) => ({ key: r.id + q.skill, label: `${q.skill} ${q.mine ?? '?'} → ${q.level} (voor ${r.title})`, skill: q.skill, xp: q.left })));

  const gpForm = (after) => (
          <form onSubmit={(e) => addGp(e, after)} className="row wrap">
            <div className="seg" role="group" aria-label="Soort GP-doel">
              <button type="button" className={gpKind === 'gp' ? 'on' : ''} onClick={() => { setGpKind('gp'); setGpVal(''); }}>Wealth</button>
              <button type="button" className={gpKind === 'item' ? 'on' : ''} onClick={() => { setGpKind('item'); setGpVal(''); }}>Buy an item</button>
            </div>
            {gpKind === 'gp'
              ? <input className="input mono" style={{ width: 160 }} value={gpVal} onChange={(e) => setGpVal(e.target.value)} placeholder="bv. 1b of 500m" aria-label="Bedrag" />
              : <><input className="input" style={{ flex: '1 1 200px' }} list="goal-items" value={gpVal} onChange={(e) => setGpVal(e.target.value)} placeholder="bv. Twisted bow" aria-label="Item" /><datalist id="goal-items">{itemOptions.map((o) => <option key={o.id} value={o.name} />)}</datalist></>}
            <button className="btn primary" type="submit"><Icon name="plus" size={16} /> Toevoegen</button>
          </form>
  );
  const planForm = (after) => (
          <form onSubmit={(e) => addPlan(e, after)} className="col" style={{ gap: 8 }}>
            <input className="input" value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} placeholder="bv. Tier 60-deathwarden-robes" aria-label="Naam van je doel" />
            <textarea className="input" rows={4} value={planText} onChange={(e) => setPlanText(e.target.value)} style={{ resize: 'vertical', lineHeight: 1.5, paddingTop: 8 }} aria-label="Stappen, één per regel"
              placeholder={'Eén stap per regel, bijvoorbeeld:\n7x Ensouled cloth\n5x Ensouled thread\n125 Spirit rune\nCrafting 55\nDefence 60 om te dragen'} />
            <button className="btn primary" type="submit" style={{ alignSelf: 'flex-start' }}><Icon name="plus" size={16} /> Toevoegen</button>
          </form>
  );

  if (v3 && game === 'rs3') return (
    <GoalWall active={active} achieved={achieved} goalName={goalName} levels={levels} wnow={wnow} gpRate={gpRate} addSkill={addSkill} addQuest={addQuest} gpForm={gpForm} planForm={planForm} onDone={complete} onDelete={del} onReopen={reopen}
      askButton={(r) => <AskButton ask={() => askGoal(r)} label="Vraag AI" />}
      renderMore={(r) => (r.steps?.length ? <section className="gw-steps"><Steps goal={r} levels={levels} book={book.data} onToggle={(sid) => tick(r.id, sid)} /></section> : null)} />
  );

  return (
    <div className="page">
      <PageHead eyebrow={<><span>{cfg.label}</span><span className="dim">voortgang uit hiscores &amp; {cfg.questSourceName}</span></>} title={v3 && lead ? lead.type === 'plan' ? `${goalName(lead)}: ${Math.round(lead.prog * 100)}% klaar` : `${Math.round(lead.prog * 100)}% op weg naar ${goalName(lead)}` : 'Goals'} sub={v3 && lead ? `${active.length} ${active.length === 1 ? 'doel' : 'doelen'} open, ${achieved.length} gehaald.` : 'Grote doelen, opgeknipt in stappen die je per sessie kunt afvinken'} />

      <section className="row wrap v3-last" style={{ gap: 16, alignItems: 'stretch' }}>
        <div className="card accent rise col v3-hide" style={{ flex: '1 1 280px', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Ring value={avg} size={170} stroke={14}><span className="num" style={{ fontSize: 40 }}>{Math.round(avg * 100)}%</span><span className="small muted">gemiddeld</span></Ring>
          <span className="muted small">{active.length} open · {achieved.length} behaald</span>
        </div>
        <div className="card rise col" style={{ flex: '2 1 420px', animationDelay: '.06s', gap: 16 }}>
          <h2 className="h">New skill goal</h2>
          <form onSubmit={add} className="row wrap">
            <select className="input" style={{ flex: '1 1 180px' }} value={skill} onChange={(e) => setSkill(e.target.value)} aria-label="Skill">{cfg.skills.map((s) => <option key={s}>{s}</option>)}</select>
            <input className="input mono" style={{ width: 130 }} type="text" inputMode="decimal" value={lvl} onChange={(e) => setLvl(e.target.value)} placeholder="85 of 200m" aria-label="Doel: level of XP" />
            <button className="btn primary" type="submit"><Icon name="plus" size={16} /> Toevoegen</button>
          </form>
          <span className="small muted">Doel als level (tot {virtualMax(game, skill)}) of als XP, bijvoorbeeld <span className="mono">50m</span> of <span className="mono">200m</span>. Quest-doelen voeg je toe vanaf een questpagina (“Maak er een doel van”). De skill-requirements komen dan automatisch mee.</span>
          <h2 className="h" style={{ marginTop: 4 }}>New GP goal</h2>
          {gpForm()}
          <span className="small muted">Je voortgang komt uit je <a href={href('wealth')}>Wealth</a>{wnow ? ` (nu ${short(wnow.total)})` : ': vul daar eerst je cash in'}. Een item-doel loopt mee met de live GE-prijs.</span>
          <h2 className="h" style={{ marginTop: 4 }}>Custom goal with a plan</h2>
          {planForm()}
          <span className="small muted">Regels met een aantal (<span className="mono">7x Ensouled cloth</span>) tellen mee in de kosten tegen GE-prijs. Regels met een skill en level (<span className="mono">Crafting 55</span>) vinkt tick. zelf af zodra je dat level hebt. De rest vink je zelf af.</span>
          <Streak days={settings.days || []} />
        </div>
      </section>

      {!rows.length && <div className="card"><Empty icon="target" title="Nog geen doelen" action={<a className="btn sm" href={href('quests')}>Kies een quest</a>}>Begin met een skill-doel hierboven of een quest uit de optimale route.</Empty></div>}

      <section className="grid g2 v3-goals">
        {active.map((r, i) => (
          <div key={r.id} className="card hover rise col" style={{ ...delay(i, 0.1, 0.05), gap: 14 }}>
            <div className="row between">
              <a className="row" style={{ gap: 12, color: 'var(--tx)' }} href={r.type === 'skill' ? href('skills', r.skill) : r.type === 'gp' || r.type === 'item' ? href('wealth') : r.type === 'plan' ? href('goals') : href('quests', r.title)}>
                <span className="icon-tile" style={{ width: 44, height: 44 }}>{r.type === 'skill' ? <SkillIcon skill={r.skill} size={26} /> : r.type === 'gp' ? <Icon name="coins" size={20} style={{ color: 'var(--acc)' }} /> : r.type === 'plan' ? <Icon name="steps" size={20} style={{ color: 'var(--acc)' }} /> : r.type === 'item' ? <ItemIcon item={book.data?.byId?.[r.itemId] || { name: r.name, icon: `${r.name}.png` }} size={28} /> : <Icon name="quest" size={20} style={{ color: 'var(--acc)' }} />}</span>
                <div className="col" style={{ gap: 1 }}>
                  <span className="hname" style={{ fontSize: 17 }}>{goalName(r)}</span>
                  <span className="small muted">{r.type === 'plan' ? `${(r.steps || []).filter((st) => stepDone(st, levels)).length} van ${(r.steps || []).length} stappen klaar` : r.type === 'skill' ? (r.cur ? `nu level ${r.cur}` : '–') : r.type === 'gp' || r.type === 'item' ? (r.have != null ? `nu ${short(r.have)}${r.type === 'item' ? ' cash' : ''}${r.type === 'item' && r.price ? ` · kost ${short(r.price)}` : ''}` : 'vul je cash in bij Wealth') : r.status === 'done' ? 'voltooid' : r.status === 'started' ? 'bezig' : `${(r.reqs || []).filter((q) => !q.ok).length} skill-reqs open`}</span>
                </div>
              </a>
              <div className="row" style={{ gap: 6 }}>
                {r.done && <span className="tag ok">Gehaald</span>}
                {!r.done && <AskButton ask={() => askGoal(r)} title="Vraag AI: wat is de snelste of goedkoopste route?" />}
                <button className="btn sm icon ghost" onClick={() => complete(r.id)} aria-label="Afvinken" title="Afvinken: zet dit doel bij Behaald"><Icon name="check" size={14} /></button>
                <button className="btn sm icon ghost" onClick={() => del(r.id)} aria-label="Verwijder doel"><Icon name="trash" size={14} /></button>
              </div>
            </div>
            <div className="row between small"><span className="muted">{r.type === 'skill' ? (r.left != null ? `${nl(r.left)} XP te gaan` : 'stel je RSN in') : r.type === 'gp' || r.type === 'item' ? (r.left != null ? (r.left ? `nog ${short(r.left)} nodig` : 'je kunt het betalen') : '–') : r.type === 'plan' ? 'stappen' : 'requirements'}</span><span className="mono acc">{Math.round(r.prog * 100)}%</span></div>
            <Bar value={r.prog} />
            {(r.type === 'gp' || r.type === 'item') && !r.done && r.have != null && (
              <div className="row between wrap small" style={{ gap: 8 }}>
                <span className="dim">{r.eta ? `Rond ${new Date(r.eta).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: new Date(r.eta).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined })} bij je huidige tempo` : gpRate != null && gpRate <= 0 ? 'Je vermogen groeit nu niet' : 'Verwachte datum volgt na een paar dagen meten'}</span>
                {r.type === 'item' && <WeekTrend game={game} id={r.itemId} price={r.price} />}
              </div>
            )}
            <Steps goal={r} levels={levels} book={book.data} onToggle={(sid) => tick(r.id, sid)} />
            {r.type === 'skill' && r.plan && !r.steps?.length && !r.done && (
              <div className="col small" style={{ gap: 3 }}>
                <span className="row between"><span className="dim">Plan (goedkoopste route)</span><span className="row" style={{ gap: 4 }}>{r.plan.gp <= 0 ? <span className="up">verdient</span> : <span className="dim">kost</span>}<Gp value={Math.abs(r.plan.gp)} size={12} /></span></span>
                {r.plan.steps.slice(0, 4).map((st, i) => <span key={i} className="dim">{st.from}–{st.to}: {nl(st.actions)}× {st.o}</span>)}
                {r.plan.steps.length > 4 && <span className="dim">+ {r.plan.steps.length - 4} stappen</span>}
              </div>
            )}
            {r.reqs?.length > 0 && (
              <div className="row wrap" style={{ gap: 6 }}>
                {r.reqs.map((q) => <span key={q.skill} className={`tag ${q.ok ? 'ok' : 'no'}`}><SkillIcon skill={q.skill} size={13} /> {q.mine ?? '?'}/{q.level}</span>)}
              </div>
            )}
          </div>
        ))}
      </section>

      {achieved.length > 0 && (
        <details className="card goal-done">
          <summary className="row between" style={{ cursor: 'pointer' }}><span className="h" style={{ fontSize: 16 }}>Completed ({achieved.length})</span><span className="small dim">klik om te tonen</span></summary>
          <div className="col" style={{ gap: 6, marginTop: 12 }}>
            {achieved.map((r) => (
              <div key={r.id} className="row small" style={{ gap: 10 }}>
                <Icon name="check" size={14} style={{ color: 'var(--up)' }} />
                <span className="grow trunc">{goalName(r)}</span>
                <span className="dim">{new Date(r.doneAt).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' })}{r.manual ? ' · zelf afgevinkt' : ''}</span>
                <button className="btn sm ghost" onClick={() => reopen(r.id)} title="Weer bij de open doelen zetten">Heropenen</button>
                <button className="btn sm icon ghost" onClick={() => del(r.id)} aria-label="Verwijder doel"><Icon name="trash" size={14} /></button>
              </div>
            ))}
          </div>
        </details>
      )}

      {plan.length > 0 && (
        <section className="card rise" style={{ animationDelay: '.2s' }}>
          <div className="row between" style={{ marginBottom: 12 }}>
            <div className="col" style={{ gap: 2 }}><h2 className="h">Pathway</h2><span className="small muted">Vul je eigen XP/uur in per skill voor een tijdsschatting</span></div>
          </div>
          <div className="route">
            {plan.map((s, i) => {
              const r = Number(rate[s.skill]) || 0;
              return (
                <div key={s.key} className={`route-step ${i === 0 ? 'now' : ''} rise`} style={delay(i, 0.25, 0.05)}>
                  <div className="rail"><span className="node">{i + 1}</span><span className="line" /></div>
                  <div className="body row wrap between" style={{ gap: 12 }}>
                    <div className="col" style={{ gap: 2 }}>
                      <a className="t" href={href('skills', s.skill)} style={{ fontWeight: 600, color: 'var(--tx)' }}>{s.label}</a>
                      <span className="small muted mono">{nl(s.xp)} XP{r ? ` · ~${(s.xp / r).toLocaleString('nl-NL', { maximumFractionDigits: 1 })} uur` : ''}</span>
                    </div>
                    <label className="row small muted" style={{ gap: 8 }}>XP/u<input className="input mono" style={{ width: 120, height: 34 }} type="number" placeholder="bv. 60000" value={rate[s.skill] || ''} onChange={(e) => setRate({ ...rate, [s.skill]: e.target.value })} /></label>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
