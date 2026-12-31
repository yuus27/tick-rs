// Calculators (RS3, nieuw ontwerp): één vraag. "Ik wil naar 99 Prayer." Daaronder de manieren, met tijd, kosten en boodschappen.
import { useBack } from '../../lib/scroll.js';
import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { useAsync } from '../../lib/api.js';
import { useTraining, fmtHours } from '../../lib/training.js';
import { gameData } from '../../lib/rs3cost.js';
import { usePriceBook } from '../../lib/pricebook.js';
import { wealthNow, parseGp } from '../../lib/wealth.js';
import { plansFor, prayerPlans, altarOf, dryChance } from '../../lib/calcplan.js';
import { artOf } from '../../lib/trainnow.js';
import { stepsFromPath } from '../../lib/goals.js';
import { virtualMax } from '../../lib/vlevels.js';
import { skillMax, GAMES, curGame } from '../../lib/games.js';
import { xpFor, levelFor } from '../../lib/xp.js';
import { useScene } from '../../lib/scene.js';
import { skillScene, placeScene } from '../../lib/world.js';
import { wikiFile } from '../../lib/theme.js';
import { href } from '../../lib/router.js';
import { nl, short } from '../../lib/format.js';
import { Skel, ErrorBox } from '../ui.jsx';
import { AskButton } from '../AskClaude.jsx';
import { ItemImg } from './Mannequin.jsx';
import { fallImg } from './GoalWall.jsx';

const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l.at(-1)}` : l[0] || '');
const time = (p) => (p.hours == null ? null : `${p.open ? 'minstens ' : ''}${fmtHours(p.hours)}`);
const WORK = {
  powder: ['Ga bij een bank staan en strooi een powder of burials.', 'Begraaf je inventory vanaf je action bar.', 'Pak een nieuwe inventory en ga door. Na 30 minuten strooi je een nieuwe powder.'],
  chapel: ['Teleporteer naar Fort Forinthry. De bank chest staat naast de ingang van de chapel.', 'Vul je inventory en klik één keer op de altar.', 'Loop terug naar de chest en begin opnieuw.'],
  gilded: ['Zet je house portal dicht bij een bank en steek beide burners naast de altar aan.', 'Vul je inventory en klik één keer op de altar.', 'Terug naar de bank en opnieuw.'],
  open: ['Ga naar World 330 en teleporteer naar Rimmington. Daar staan huizen van andere spelers open.', 'Neem je bones noted mee. Phials bij de portal pakt ze voor je uit.', 'Gebruik je bones op de gilded altar en begin opnieuw.'],
  wild: ['Teleporteer met een burning amulet naar de Lava Maze en ren naar de Chaos Temple.', 'Neem je bones noted mee en laat ze daar uitpakken door de Elder Chaos druid.', 'Gebruik ze op de altar. De helft van je bones blijft vanzelf over.'],
  none: ['Vul je inventory bij een bank.', 'Begraaf of strooi alles vanaf je action bar.', 'Pak een nieuwe inventory en ga door.'],
};
const PLACE = { open: ['Rimmington.png'], wild: [null], powder: ['Grand Exchange (Varrock).png'], chapel: ['Fort Forinthry.png'], gilded: ['Player-owned house (initial).png'], none: ['Lumbridge.png'] };

function text(p, skill) {
  if (skill === 'Prayer' && p.how === 'open') return `${p.bone} op een gilded altar in een open huis. Je hebt zelf geen huis nodig.`;
  if (skill === 'Prayer' && p.how === 'wild') return `${p.bone} bij de Chaos Temple in de Wilderness. Je hebt maar de helft nodig.`;
  if (skill === 'Prayer') return p.how === 'powder' ? `${p.bone} begraven met powder of burials. Dat kan naast elke bank.` : p.how === 'none' ? `${p.bone} gewoon gebruiken. Vanaf 15 Construction kun je naar de chapel in Fort Forinthry.` : `${p.bone} offeren. ${p.altar.name}. Eén klik per inventory.`;
  if (p.forge) return 'Steeds het beste metaal voor je level, en daarna verkopen wat je maakt.';
  if (p.path) return `${and([...new Set(p.path.steps.map((s) => s.m.o))].slice(0, 3))}${p.path.steps.length > 3 ? ' en meer' : ''}.`;
  const l = p.r.steps.filter((s) => s.m).map((s) => s.m), top = [...p.r.steps].sort((a, b) => b.xp - a.xp)[0]?.m;
  if (p.quests) return `Je mist nog ${and(p.quests)}. Daarna wordt ${top?.title || skill} een stuk sneller.`;
  return l.length > 1 ? `Eerst ${l[0].title}. De meeste XP haal je met ${top.title}.` : `${l[0]?.title || ''}.${l[0]?.where && l[0].where !== 'n.v.t.' ? ` ${l[0].where.charAt(0).toUpperCase()}${l[0].where.slice(1)}.` : ''}`;
}
function money(p) {
  if (p.gp != null) return p.gp > 0 ? `${short(p.gp)} gp` : `levert ongeveer ${short(-p.gp)} op`;
  return { cost: 'kost geld', profit: 'levert geld op', none: 'kost niks' }[p.r?.gp] || null;
}
const art = (p, skill) => {
  if (skill === 'Prayer') return { bg: PLACE[p.how][0], item: p.bone };
  if (p.path || p.forge) return { bg: null, item: p.shop.list[0]?.n };
  const s = [...p.r.steps].filter((x) => x.m).sort((a, b) => b.xp - a.xp)[0], a = artOf(skill, s?.m);
  return { bg: a.bg, fig: a.fig };
};

export default function CalcDesk({ query = {}, children }) {
  const { cfg, player, rsn, questMap, settings, wealth, journal, update, toast, goals } = useApp();
  const training = useTraining(curGame()), recipes = useAsync(() => gameData('recipes'), []), book = usePriceBook(curGame());
  const levels = useMemo(() => Object.fromEntries((player.data?.skills || []).map((s) => [s.name, s.level])), [player.data]);
  const [own, setSkill] = useBack('CalcDesk.own', cfg.skills.includes(query.skill) ? query.skill : null);
  // Eerst de skill die je zelf koos, anders Prayer, en als die klaar is de eerste die nog verder kan
  const free = (s, max) => (levels[s] ?? 1) < max(s);
  const skill = own || (free('Prayer', () => 99) ? 'Prayer' : [...cfg.skills].sort((a, b) => (levels[b] || 0) - (levels[a] || 0)).find((s) => free(s, () => 99)) || cfg.skills.find((s) => free(s, (x) => skillMax(curGame(), x))) || 'Prayer');
  useEffect(() => { if (cfg.skills.includes(query.skill)) setSkill(query.skill); }, [query.skill, cfg.skills]);
  const me = (player.data?.skills || []).find((x) => x.name === skill), lvl = me?.level ?? 1, xp = me?.xp ?? xpFor(lvl, skill), cap = skillMax(curGame(), skill), top = virtualMax(curGame(), skill);
  const first = lvl < 99 ? 99 : lvl < cap ? cap : null;
  const [to, setTo] = useBack('CalcDesk.to', null), [con, setCon] = useBack('CalcDesk.con', null), [pick, setPick] = useBack('CalcDesk.pick', 0);
  useEffect(() => { setTo(null); setPick(0); }, [skill, rsn]);
  const goal = Math.min(cap, Math.max(2, to === '' || to == null ? first || cap : Number(to)));
  const iron = settings.acct?.[curGame()]?.iron ?? player.data?.ironman ?? false, need = xpFor(goal, skill) - xp;
  const plans = useMemo(() => (training.data && (skill !== 'Prayer' || book.data) ? plansFor({ data: training.data, recipes: recipes.data?.recipes, book: book.data, skill, xp, target: goal, levels, quests: questMap, iron, con: con ?? levels.Construction ?? 1 }) : null), [training.data, recipes.data, book.data, skill, xp, goal, levels, questMap, iron, con]);
  useScene(skillScene(skill) || placeScene(curGame(), 'skills'));
  const key = acctKey(curGame(), rsn), w = wealth?.[key], cash = useMemo(() => (w?.cash != null && book.data ? wealthNow(w, journal, curGame(), key, settings, book.data)?.cashNow : null), [w, book.data, journal, key, settings]);
  const p = plans?.[Math.min(pick, plans.length - 1)] || null;
  const has = (goals || []).some((g) => g.game === curGame() && g.type === 'skill' && g.skill === skill && g.level === goal && !g.doneAt);
  const save = () => { update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'skill', game: curGame(), skill, level: goal, startXp: xp, createdAt: Date.now(), ...(p?.path ? { plan: { gp: Math.round(p.path.total), steps: p.path.steps.map((s) => ({ o: s.m.o, from: s.from, to: s.to, actions: s.actions, gp: Math.round(s.gp) })) }, steps: stepsFromPath(skill, p.path) } : p?.bone ? { steps: p.shop.map((s, i) => ({ id: `${Date.now().toString(36)}${i}`, text: `${nl(s.q)}x ${s.n}`, item: s.n, qty: s.q })) } : {}) }]); toast(`${skill} ${goal} staat bij je Goals`, 'ok'); };
  const names = useMemo(() => [...cfg.skills].sort((a, b) => a.localeCompare(b)), [cfg.skills]);
  return (
    <div className="page cq">
      <h1 className="cq-zin">Ik wil naar <input type="number" min="2" max={cap} value={to ?? goal} onChange={(e) => { setTo(e.target.value.slice(0, 3)); setPick(0); }} onBlur={() => to != null && setTo(String(goal))} aria-label="Level" /> <select value={skill} onChange={(e) => setSkill(e.target.value)} aria-label="Skill" style={{ width: `${skill.length * 0.56 + 0.5}em` }}>{names.map((s) => <option key={s}>{s}</option>)}</select></h1>
      <p className="cq-nu">{!me ? (player.loading ? 'Je stats worden opgehaald.' : `Zonder RSN rekent tick. vanaf level 1. Dat is ${nl(need)} XP.`) : need > 0 ? `Je bent nu ${lvl}. Nog ${nl(need)} XP te gaan.` : lvl >= cap ? `Je hebt het hoogste level al${top > cap ? ` en ${nl(xp)} XP` : ''}. Kies een andere skill.` : `Dat heb je al: je bent ${lvl}. Kies een hoger level.`}</p>
      {skill === 'Prayer' && need > 0 && curGame() === 'rs3' && <div className="wst-pick" role="group" aria-label="Construction level">{[...new Set([levels.Construction ?? 1, 15, 55, 75])].filter((c) => c >= (levels.Construction ?? 1)).sort((a, b) => a - b).filter((c, i, l) => !i || altarOf(c).x > altarOf(l[0]).x).map((c, i) => <button key={c} type="button" aria-pressed={(con ?? levels.Construction ?? 1) === c} onClick={() => setCon(c)}>{i ? `Als ik eerst Construction ${c} haal` : `Mijn Construction: ${c}`}</button>)}</div>}
      {training.error && <ErrorBox error={training.error} onRetry={training.reload} />}
      {need > 0 && (!plans ? <Skel h={330} /> : !plans.length ? <p className="bk-tip">De GE geeft nu geen betrouwbare prijzen. Probeer het zo nog eens.</p> : <>
        <div className="cq-keus" style={{ '--n': plans.length }} role="group" aria-label="Manieren">{plans.map((o, i) => { const a = art(o, skill), t = time(o), g = money(o), pay = !iron && cash != null && o.gp > 0; return (
          <button key={o.key} type="button" aria-pressed={o === p} onClick={(e) => { if (e.detail) e.currentTarget.blur(); setPick(i); }}>
            <img className="ph" src={a.bg ? wikiFile(curGame(), a.bg) : skillScene(skill)?.img} alt="" referrerPolicy="no-referrer" onError={(e) => { const s = skillScene(skill)?.img; if (s && e.currentTarget.dataset.t !== '1') { e.currentTarget.dataset.t = '1'; e.currentTarget.src = s; } else fallImg(e); }} />
            <span className="it">{a.item ? <ItemImg name={a.item} /> : a.fig ? <img src={wikiFile(curGame(), a.fig)} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null}</span>
            <b className="t">{o.title}</b><span className="g">{t ? <strong>{t}</strong> : <strong className="s">Tijd niet bekend</strong>}{g && <em>{g}</em>}</span>
            {pay && <span className={`kan ${o.gp <= cash ? 'ok' : ''}`}>{o.gp <= cash ? 'Kun je nu betalen' : `Nog ${short(o.gp - cash)} nodig`}</span>}
            <span className="d">{text(o, skill)}</span>
          </button>); })}</div>
        {p && <Detail {...{ p, plans, skill, goal, need, book: book.data, levels, con: con ?? levels.Construction ?? 1, iron, save, has, xp, cash }} />}
      </>)}
      <Quick />
      <details className="nx-more"><summary>Alle recepten, je tempo en meer rekenwerk</summary><div className="col" style={{ gap: 18, paddingTop: 14 }}>{children}</div></details>
    </div>
  );
}

function Detail({ p, plans, skill, goal, need, book, levels, con, iron, save, has, cash }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [p]);
  const shop = p.shop ? (Array.isArray(p.shop) ? { list: p.shop, more: 0 } : p.shop) : null;
  const act = <div className="row wrap" style={{ gap: 10, marginTop: 20 }}><button type="button" className="btn primary" onClick={save} disabled={has}>{has ? 'Staat bij je Goals' : 'Zet als goal'}</button>{shop && <button type="button" className="btn" onClick={() => { navigator.clipboard?.writeText(shop.list.map((s) => `${s.q} ${s.n}`).join('\n')).then(() => setCopied(true)).catch(() => {}); }}>{copied ? 'Gekopieerd' : 'Kopieer de lijst'}</button>}<a className="btn" href={href('skills', skill)}>{shop ? 'Skill guide' : 'Begin met trainen'}</a>
    <AskButton label="Vraag AI" ask={() => ({ pagina: 'tools', titel: `${skill} naar ${goal}`, vragen: [`Welke manier past het best bij mijn account om ${goal} ${skill} te halen?`], context: { Skill: skill, 'Huidig level': levels[skill] ?? 1, 'Goal level': goal }, data: [...plans.map((x) => `${x.title}: ${time(x) || 'tijd onbekend'}, ${money(x) || 'kosten onbekend'}. ${text(x, skill)}`), ...(cash != null ? [`Cash: ${short(cash)}`] : [])], tools: ['rs3_xp_cost', 'get_ge_prices', 'read_wiki_page'] })} /></div>;
  const steps = p.r?.steps || (p.path ? p.path.steps.map((s) => ({ ...s, item: s.m.o, title: s.m.o, n: s.actions })) : p.forge ? p.forge.segments.map((g) => ({ from: g.from, to: g.to, item: g.product || g.bar, title: g.product || g.metal, hours: g.hours, xp: g.xp })) : null);
  const tips = [];
  if (skill === 'Prayer' && p.how === 'wild') tips.push('Andere spelers kunnen je hier aanvallen. Neem niets mee dat je niet kwijt wilt.');
  if (skill === 'Prayer' && curGame() === 'rs3') {
    const cheap = plans.find((x) => x.key === 'goedkoop');
    if (p.key !== 'goedkoop' && cheap && p.gp != null && p.gp > cheap.gp && cheap.hours - p.hours > 1) tips.push(<>Je betaalt <b>{short(p.gp - cheap.gp)}</b> meer dan de goedkoopste manier en je bent <b>{fmtHours(cheap.hours - p.hours)}</b> eerder klaar.</>);
    if (p.key === 'goedkoop') { const up = [15, 55, 75].find((c) => altarOf(c).x > altarOf(con).x), z = up && prayerPlans({ need, con: up, book, iron }).find((x) => x.key === 'goedkoop'); if (z) tips.push(<>Met <b>Construction {up}</b> scheelt dit je {p.gp != null && p.gp > z.gp ? `${short(p.gp - z.gp)} en ` : ''}{fmtHours(Math.max(0.1, p.hours - z.hours))}.</>); }
    if (p.how === 'powder') tips.push(<>Tijdens <b>Double XP</b> werkt powder of burials niet, en Prayer gaat dan ook niet sneller.</>);
    if ((levels.Prayer ?? 1) < 99) tips.push(<>Heb je <b>River of Blood</b> gedaan? Dan train je vanaf 80 ook Prayer door met de Sunspear vyres te verslaan, zonder bones te kopen.</>);
  }
  if (p.quests) tips.push(<>Begin met {p.quests.slice(0, 3).map((q, i) => <span key={q}>{i ? (i === Math.min(3, p.quests.length) - 1 ? ' en ' : ', ') : ''}<a href={href('quests', q)}>{q}</a></span>)}.</>);
  if (p.note) tips.push(p.note);
  if (p.open) tips.push('Voor een deel van de levels noemt de wiki geen XP per uur. Die tijd komt er nog bij.');
  if (p.path && p.hours == null) tips.push('Hoeveel je er per uur maakt, staat niet op de wiki. Daarom zie je hier geen tijd.');
  if (p.path && p.gp < 0) tips.push('Of je dit echt verdient, hangt af van hoe snel je alles verkoopt. Koop en verkoop dus in delen.');
  return (
    <div className={shop ? 'cq-det' : 'cq-det een'}>
      {shop && <section><h2 className="h">Boodschappen</h2><ul className="cq-shop">{shop.list.map((s) => <li key={s.n}><ItemImg name={s.n} /><div><b>{nl(s.q)} x {s.n}</b>{iron ? 'Zelf verzamelen' : s.limit && s.q > s.limit ? `GE-limiet ${nl(s.limit)} per 4 uur, dus ${nl(Math.ceil(s.q / s.limit))} keer kopen` : s.limit ? 'Past binnen de GE-limiet' : ''}</div><em>{s.gp ? short(s.gp) : ''}</em></li>)}
        {shop.more > 0 && <li className="meer"><span>En nog {shop.more} goedkopere dingen</span></li>}
        {p.gp != null && <li className="tot"><span>{skill === 'Prayer' ? 'Samen' : p.gp > 0 ? 'Na verkoop kost het je' : 'Na verkoop hou je over'}</span><span>{short(Math.abs(p.gp))} gp</span></li>}</ul>{act}</section>}
      <section>{skill === 'Prayer' ? <><h2 className="h">Zo doe je het</h2><ol className="cq-how">{WORK[p.how].map((t) => <li key={t}>{t}</li>)}</ol></> : steps && <><h2 className="h">Zo ziet je route eruit</h2><ol className="cq-film">{steps.map((s, i) => { const a = s.item ? null : artOf(skill, s.m), big = steps.reduce((t, x) => t + x.xp, 0); return <li key={s.from} className={i ? '' : 'nu'} style={{ '--m': Math.max(6, (s.xp / big) * 100) }}>{s.item ? <span className="it"><ItemImg name={s.item} /></span> : a?.bg ? <img className="ph" src={wikiFile(curGame(), a.bg)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={fallImg} /> : <><img className="ph" src={skillScene(skill)?.img} alt="" loading="lazy" onError={fallImg} />{a?.fig && <span className="it"><img src={wikiFile(curGame(), a.fig)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} /></span>}</>}<span className="n">{s.title || s.m?.title || 'Geen methode bekend'}<small>{s.from} tot {s.to}{s.n ? `, ${nl(s.n)} keer` : s.open ? '' : s.hours ? `, ${fmtHours(s.hours)}` : ''}</small></span></li>; })}</ol></>}
        {tips.length > 0 && <div className="cq-tips">{tips.map((t, i) => <p key={i} className="bk-tip">{t}</p>)}</div>}{!shop && act}</section>
    </div>
  );
}

function Quick() {
  const { settings } = useApp();
  const [r, setR] = useState('512'), [k, setK] = useState('700'), [s, setS] = useState('25M');
  const rate = parseGp(r) || 0, kills = parseGp(k) ?? 0, c = dryChance(rate, kills), pct = c == null ? null : c * 100, sell = parseGp(s) || 0, tax = GAMES[curGame()].tax(sell, settings), n = pct == null ? 0 : Math.round(pct);
  return (
    <section className="cp-sec"><h2>Snel even rekenen</h2><div className="cq-duo">
      <div><p className="cq-klein">De kans is 1 op <input inputMode="numeric" value={r} onChange={(e) => setR(e.target.value)} aria-label="Droprate" /> en ik heb <input inputMode="numeric" value={k} onChange={(e) => setK(e.target.value)} aria-label="Kills" /> kills zonder drop.</p>
        {pct != null && <><strong>{pct > 0 && pct < 1 ? 'Minder dan 1 op 100' : `${n} op 100`}</strong><p>{`Zoveel spelers hebben hem dan ook nog niet. ${pct > 50 ? 'Je bent nog helemaal niet dry.' : pct > 20 ? 'Beetje pech, meer niet.' : 'Ja, je bent echt dry.'}`}</p><div className="cq-honderd" aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</div></>}</div>
      <div><p className="cq-klein">Ik verkoop voor <input value={s} onChange={(e) => setS(e.target.value)} aria-label="Verkoopprijs" /> gp op de GE.</p><strong>{nl(sell - tax)}</strong><p>Zoveel hou je over. {nl(tax)} gp gaat naar de GE tax.</p></div>
    </div></section>
  );
}
