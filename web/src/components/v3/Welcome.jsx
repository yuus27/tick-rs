// Eerste start (nieuw ontwerp): je naam, je account dat oplicht, waar je zin in hebt, en meteen een eerste stap die bij je past.
import { Rune } from '../ui.jsx';
import { nextBoss } from '../../lib/home.js';
import { quickJudge } from '../../lib/bossprep.js';
import { useEffect, useMemo, useState } from 'react';
import { useApp, acctKey } from '../../lib/store.jsx';
import { playerApi, useAsync } from '../../lib/api.js';
import { rs3Data } from '../../lib/rs3cost.js';
import { questPlanFor, bossPlanFor } from '../../lib/rs3plans.js';
import { bossName } from '../../lib/bosses.js';
import { questTime } from '../../lib/hall.js';
import { useTraining, fmtHours } from '../../lib/training.js';
import { trainNow, artOf } from '../../lib/trainnow.js';
import { fine } from '../../lib/stages.js';
import { usePriceBook } from '../../lib/pricebook.js';
import { bossScene, skillScene } from '../../lib/world.js';
import { GAMES } from '../../lib/games.js';
import { osrsCombat } from '../../lib/xp.js';
import { wikiFile } from '../../lib/theme.js';
import { nl } from '../../lib/format.js';
import { lang } from '../../lib/lang.js';
import { setLang } from '../../lib/setlang.js';
import QuickDone from './QuickDone.jsx';
import { Count } from './Bank.jsx';
import { fallImg } from './GoalWall.jsx';
import { hideImg } from './TopNav.jsx';

const PICK = [['rs3', 'RuneScape 3'], ['osrs', 'Old School'], ['both', 'Allebei']];
// Een account dat nog niet in de hiscores staat: alles op 1, Constitution op 10
const fresh = () => ({ skills: GAMES.rs3.skills.map((name) => ({ name, level: name === 'Constitution' ? 10 : 1, xp: name === 'Constitution' ? 1154 : 0 })), quests: {} });
const COMBAT = new Set(['Attack', 'Strength', 'Defence', 'Constitution', 'Ranged', 'Magic', 'Necromancy', 'Prayer', 'Slayer', 'Summoning', 'Dungeoneering', 'Invention']);
const kept = () => { try { return JSON.parse(sessionStorage.getItem('tick.wl') || 'null') || {}; } catch { return {}; } };

export default function Welcome() {
  const { settings, update, toast } = useApp();
  // Alleen bij de allereerste start openen; daarna blijft het scherm staan tot je zelf klaar bent
  const [open] = useState(() => !(settings.welcomed || settings.osrsName || settings.rs3Name)), [closed, setClosed] = useState(false);
  const [pick, setPick] = useState(() => kept().pick || 'rs3'), [names, setNames] = useState(() => ({ rs3: '', osrs: '', ...(kept().names || {}) }));
  const [state, setState] = useState(null), [step, setStep] = useState('naam'), [marks, setMarks] = useState({}), [want, setWant] = useState(null), [bank, setBank] = useState(null);
  const games = pick === 'both' ? ['rs3', 'osrs'] : [pick], game = games[0], n = names[game]?.trim(), p = state?.data, need = !!p && game === 'rs3' && open && !closed;
  const qs = useAsync(() => rs3Data('quests'), [need], { enabled: need }), wikiPrep = useAsync(() => rs3Data('prep'), [need], { enabled: need }), train = useTraining(need ? 'rs3' : null), book = usePriceBook(step === 'bank' ? 'rs3' : null);
  const known = p?.quests || (Object.keys(marks).length ? marks : null);
  const lv = useMemo(() => Object.fromEntries((p?.skills || []).filter((s) => s.name !== 'Overall').map((s) => [s.name, s.level])), [p]);
  const plans = useMemo(() => {
    if (!need) return null;
    const out = {}, q = qs.data && known ? questPlanFor({ player: p, questMap: known, quests: qs.data.quests })?.route?.[0] : null;
    if (q) { const j = q.jumps.filter((x) => x.to > x.from); out.quest = { img: q.im ? wikiFile('rs3', q.im) : null, when: questTime(q.len), name: q.n, text: j.length > 1 ? `Je ${j[0].skill} gaat van ${j[0].from} naar ${j[0].to}, en je ${j[1].skill} van ${j[1].from} naar ${j[1].to}.` : j.length ? `Je ${j[0].skill} gaat van ${j[0].from} naar ${j[0].to}.` : 'Je kunt meteen beginnen.', b: 'Laat de stappen zien', to: `#/quests/${encodeURIComponent(q.n)}` }; }
    const nx = wikiPrep.data || wikiPrep.error ? nextBoss(bossPlanFor({ player: p, levels: lv, questMap: known, stored: [], manual: null, ach: null })?.list, wikiPrep.data ? (x) => quickJudge(x, wikiPrep.data.bosses?.[x.b.key] || null, lv) : null) : null, b = nx?.x;
    if (b) { const s = bossScene(b.b.key), ok = nx.ok; out.boss = { img: s.img, fig: s.fig, when: Math.max(lv.Attack || 1, lv.Ranged || 1, lv.Magic || 1, lv.Necromancy || 1) >= 70 ? 'Een boss voor jou' : 'Je eerste boss', name: bossName(b.b), text: ok ? 'Je levels zijn hoog genoeg om erheen te gaan.' : out.quest ? `Daar moet je sterker voor zijn. ${out.quest.name} is een goede eerste stap.` : 'Daar moet je eerst sterker voor worden.', b: ok ? 'Help me voorbereiden' : 'Zo word je sterk genoeg', to: `#/bosses/${b.b.key}` }; }
    if (train.data) {
      const l = GAMES.rs3.skills.filter((s) => !COMBAT.has(s)).map((s) => { const x = p.skills.find((k) => k.name === s), t = x && trainNow(fine(s, train.data.skills?.[s]?.methods || []), { skill: s, level: x.level, xp: x.xp, levels: lv, quests: known || undefined }); return t?.m && t.hours >= 0.2 && t.to > x.level ? { s, t } : null; }).filter(Boolean).sort((a, z) => a.t.hours - z.t.hours);
      const x = l.find((y) => y.s === 'Mining' && y.t.hours < 12) || l[0];
      if (x) { const a = artOf(x.s, x.t.m), s = skillScene(x.s), w = x.t.m.where && x.t.m.where !== 'n.v.t.' ? `${x.t.m.where.charAt(0).toUpperCase()}${x.t.m.where.slice(1)}` : ''; out.skill = { img: a.bg ? wikiFile('rs3', a.bg) : s?.img, fig: a.fig ? wikiFile('rs3', a.fig) : null, when: `Ongeveer ${fmtHours(x.t.hours)}`, name: `${x.s} naar ${x.t.to}`, text: `${x.t.m.title}${w ? `. ${w}` : ''}.`, b: 'Breng me erheen', to: `#/skills/${x.s}` }; }
    }
    return out;
  }, [need, qs.data, train.data, p, lv, known, wikiPrep.data, wikiPrep.error]);
  useEffect(() => { if (!open || closed) return undefined; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, [open, closed]);
  useEffect(() => { try { sessionStorage.setItem('tick.wl', JSON.stringify({ pick, names })); } catch { /* geen opslag */ } }, [pick, names]);
  if (!open || closed) return null;

  const finish = (to = '') => {
    const nm = Object.fromEntries(games.map((g) => [g, names[g].trim()])), key = nm.rs3 ? acctKey('rs3', nm.rs3) : null;
    update('settings', (s) => ({ ...s, welcomed: true, lang, game, ...(nm.rs3 ? { rs3Name: nm.rs3 } : {}), ...(nm.osrs ? { osrsName: nm.osrs } : {}) }));
    if (key && Object.keys(marks).length) update('quests', (q) => ({ ...(q || {}), [key]: { ...(q?.[key] || {}), ...marks } }));
    if (key && bank) update('wealth', (w) => ({ ...(w || {}), [key]: { ...(w?.[key] || {}), ...bank } }));
    try { sessionStorage.removeItem('tick.wl'); } catch { /* geen opslag */ }
    window.location.hash = to || '#/'; setClosed(true);
  };
  const search = async (e) => {
    e.preventDefault();
    if (!n) return;
    setState({ busy: true });
    try { const d = await playerApi(game, n); setState({ data: d }); setStep(game === 'rs3' ? 'hoi' : 'osrs'); } catch (err) { setState({ error: err }); }
  };
  const begin = () => { setState({ data: fresh(), nieuw: true }); setStep('nieuw'); };
  const keys = plans ? ['quest', 'boss', 'skill'].filter((k) => plans[k] || (k === 'quest' && !known)) : [], cur = plans?.[want];
  const top = Object.entries(lv).sort((a, b) => b[1] - a[1])[0], total = Object.values(lv).reduce((a, b) => a + b, 0), maxed = top && Object.values(lv).every((x) => x >= 99);
  const K = { quest: ['Quests', 'Een verhaal, met XP als beloning', 'Als je zin hebt in een quest'], boss: ['Bosses', 'Vechten voor goede drops', 'Als je wilt vechten'], skill: ['Skills', 'Rustig levelen', 'Als je het rustig wilt'] };
  const choose = (k) => { if (k === 'quest' && !plans.quest) { setStep('quests'); return; } setWant(k); setStep('avond'); };
  const bg = step === 'avond' && cur?.img ? cur.img : wikiFile('rs3', step === 'bank' ? 'Bank chest.png' : 'Lumbridge.png');
  return (
    <div className="wl" data-step={step} role="dialog" aria-modal="true" aria-labelledby="wl-t">
      <img className="wl-bg" key={bg} src={bg} alt="" referrerPolicy="no-referrer" onError={fallImg} />
      <div className="wl-in">
        <div className="wl-bar"><span className="v3-brand"><Rune size={36} />tick.</span><div className="wl-lang" role="group" aria-label="Taal">{[['nl', 'Nederlands'], ['en', 'English']].map(([l, t]) => <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => lang !== l && setLang(l)}>{t}</button>)}</div></div>
        {step === 'naam' ? <div key="naam"><h1 id="wl-t">Hoe heet je in de game?</h1><p>Meer heeft tick. niet nodig. Je hoeft nergens in te loggen.</p>
          <form onSubmit={search}>{games.map((g, i) => <label key={g}>{games.length > 1 && <span>{GAMES[g].label}</span>}<input autoFocus={!i} maxLength={12} autoComplete="off" spellCheck={false} aria-label={`Je naam in ${GAMES[g].label}`} value={names[g]} onChange={(e) => { setNames((x) => ({ ...x, [g]: e.target.value })); setState(null); }} /></label>)}
            <fieldset><legend className="sr-only">Welk RuneScape speel jij?</legend>{PICK.map(([k, l]) => <label key={k}><input type="radio" name="wl-game" checked={pick === k} onChange={() => { setPick(k); setState(null); }} />{l}</label>)}</fieldset>
            <div role="status">{state?.error && <p className="wl-err">{state.error.status === 404 ? `${n} staat niet in de hiscores. Kijk of je naam klopt. Nieuwe accounts staan er pas in als een skill hoog genoeg is.` : 'De hiscores antwoorden nu niet. Probeer het zo nog eens, of ga alvast verder.'}</p>}</div>
            <div className="wl-acts"><button type="submit" className="btn primary" disabled={!n || state?.busy}>{state?.busy ? 'Even zoeken' : 'Zoek mijn account'}</button>
              {game === 'rs3' && <button type="button" className="wl-skip" onClick={begin}>Ik ben net begonnen</button>}<button type="button" className="wl-skip" onClick={() => finish()}>{state?.error ? 'Ga toch verder' : 'Later invullen'}</button></div></form></div>
        : step === 'nieuw' ? <div key="nieuw"><h1 id="wl-t">Welkom in Gielinor</h1><p>{n ? `Misschien staat ${n} nog niet in de hiscores. Dat hoort zo als je net begint. tick. zoekt vanzelf verder terwijl jij speelt.` : 'Je naam kun je later nog invullen. tick. kiest nu dingen die iedereen vanaf level 1 kan doen.'}</p>
          <div className="wl-acts"><button type="button" className="btn primary" onClick={() => setStep('zin')}>Laten we beginnen</button><button type="button" className="wl-skip" onClick={() => { setState(null); setStep('naam'); }}>Terug naar mijn naam</button></div></div>
        : step === 'hoi' ? <div key="hoi" className="wide"><h1 id="wl-t">Hoi {n}</h1><p>{maxed ? `Samen ${nl(total)} levels. Alles op 99, dus nu op naar 120.` : `Samen ${nl(total)} levels. ${top?.[0]} ${top?.[1]} is je hoogste skill.`}</p>
          <ul className="wl-sk">{GAMES.rs3.skills.filter((s) => lv[s]).map((s, i) => <li key={s} style={{ '--i': i }} className={s === top?.[0] && !maxed ? 'best' : ''} title={s}><img src={GAMES.rs3.skillIcon(s)} alt={s} referrerPolicy="no-referrer" onError={hideImg} />{lv[s]}</li>)}</ul>
          {!known && <div className="wl-mis"><p>Je quests kan tick. niet zien. Waarschijnlijk staat je profiel op privé. Je kunt ze zelf afvinken, en de rest werkt gewoon.</p><button type="button" className="btn" onClick={() => setStep('quests')}>Vink je quests af</button></div>}
          <div className="wl-acts"><button type="button" className="btn primary" onClick={() => setStep('zin')}>Verder</button><button type="button" className="wl-skip" onClick={() => { setState(null); setStep('naam'); }}>Dit ben ik niet</button></div></div>
        : step === 'quests' ? <div key="quests" className="wide"><h1 id="wl-t">Welke quests heb je gedaan?</h1><p>Kies een zware quest die je hebt gedaan. Alles wat ervoor kwam, zet tick. mee op gedaan.</p>
          {qs.data && <QuickDone quests={qs.data.quests} questMap={marks} onDone={(l) => setMarks((m) => ({ ...m, ...Object.fromEntries(l.map((x) => [x, 'done'])) }))} />}
          <div className="wl-acts"><button type="button" className="btn primary" onClick={() => setStep('zin')}>Klaar met afvinken</button></div></div>
        : step === 'zin' ? <div key="zin" className="vol"><h1 id="wl-t">Waar heb je zin in?</h1>
          {!keys.length ? <p role="status">{qs.loading || train.loading ? 'Even kijken wat bij je past' : 'De wiki antwoordt nu niet. Op Overview zoekt tick. het straks opnieuw uit.'}</p> : <ul className="wl-kol" style={{ '--n': keys.length }}>{keys.map((k) => <li key={k}><button type="button" onClick={() => choose(k)}><img className="ph" src={plans[k]?.img || '/api/art/rs3-avontuur'} alt="" referrerPolicy="no-referrer" onError={fallImg} />{plans[k]?.fig && <img className="it" src={plans[k].fig} alt="" referrerPolicy="no-referrer" onError={hideImg} />}<div><h2>{K[k][0]}</h2><p>{K[k][1]}</p></div></button></li>)}</ul>}
          <button type="button" className="wl-skip" onClick={() => finish()}>Naar Overview</button></div>
        : step === 'avond' && cur ? <div key={`avond${want}`} className="av">{cur.fig && <img className="wl-fig" src={cur.fig} alt="" referrerPolicy="no-referrer" onError={hideImg} />}
          <p className="wl-when">{cur.when}</p><h1 id="wl-t">{cur.name}</h1><p>{cur.text}</p>
          <div className="wl-acts"><button type="button" className="btn primary" onClick={() => finish(cur.to)}>{cur.b}</button>{n && !bank && <button type="button" className="wl-skip" onClick={() => setStep('bank')}>Tel eerst je bank mee</button>}<button type="button" className="wl-skip" onClick={() => finish()}>Naar Overview</button></div>
          <ul className="wl-dan">{keys.filter((k) => k !== want).map((k) => <li key={k}><button type="button" onClick={() => choose(k)}><img className="ph" src={plans[k]?.img || '/api/art/rs3-avontuur'} alt="" referrerPolicy="no-referrer" onError={fallImg} />{plans[k]?.fig && <img className="it" src={plans[k].fig} alt="" referrerPolicy="no-referrer" onError={hideImg} />}<span>{K[k][2]}</span><b>{plans[k]?.name || 'Vink je quests af'}</b></button></li>)}</ul></div>
        : step === 'bank' ? <div key="bank" className="wide"><h1 id="wl-t">Hoe rijk ben je?</h1><p>Dan weet tick. bij elke berekening ook of je het kunt betalen.</p><Count first book={book.data} toast={toast} save={(f) => setBank(f({ hist: [], holdings: [] }))} close={() => setStep('avond')} />
          <div className="wl-acts"><button type="button" className="wl-skip" onClick={() => setStep('avond')}>Later doen</button></div></div>
        : <div key="osrs"><h1 id="wl-t">Hoi {n}</h1><p>{`Je levels zijn er: combat ${osrsCombat(lv)}${top ? `, met ${top[0]} ${top[1]} als hoogste` : ''}.`}</p>
          <p>{p?.quests ? `Je quests ook: ${nl(Object.values(p.quests).filter((x) => x === 'done').length)} gedaan.` : 'Zet de plugin WikiSync aan in RuneLite, dan komen je quests vanzelf.'}</p>
          <div className="wl-acts"><button type="button" className="btn primary" onClick={() => finish('#/play')}>Wat zal ik doen?</button><button type="button" className="wl-skip" onClick={() => finish()}>Naar Overview</button><button type="button" className="wl-skip" onClick={() => { setState(null); setStep('naam'); }}>Dit ben ik niet</button></div></div>}
      </div>
    </div>
  );
}
