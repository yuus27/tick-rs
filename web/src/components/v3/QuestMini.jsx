// Klein venster boven je game: alleen de stap waar je bent. Draait los van de rest van tick. (geen store, geen meldingen),
// en deelt alleen de voortgang van de quest.
import { curGame, setCurGame } from '../../lib/games.js';
import { useEffect, useMemo, useState } from 'react';
import { storeGet, useAsync } from '../../lib/api.js';
import { loadGuide, loadInfo, pagesOf, enrich } from '../../lib/questguide.js';
import { acctOf, useQuestProg } from '../../lib/questprog.js';
import { useMiniAch } from '../../lib/miniach.js';
import { nearbyAch, openedBy, cleanText } from '../../lib/cape.js';
import { townAt } from '../../lib/areas.js';
import { bigWindow, useMiniSize } from '../../lib/questmini.js';
import { Tok, Chat, Notes, size } from './QuestBits.jsx';

const desk = () => window.tick?.questMini;
const big = (title) => bigWindow('quests', title);
export default function QuestMini({ title }) {
  const st = useAsync(() => storeGet('settings'), []);
  if (st.loading) return null;
  setCurGame(st.data?.game); // dit venster draait los van de rest
  return <Card title={title} rsn={st.data?.[`${curGame()}Name`] || ''} />;
}
function Card({ title, rsn }) {
  const guide = useAsync(() => loadGuide(title), [title]);
  const { v, done, set, ready } = useQuestProg(acctOf(rsn), title);
  // Met de plekken erbij weet tick. bij welke stad je staat
  const info = useAsync(() => loadInfo(pagesOf(guide.data)), [guide.data], { enabled: !!guide.data?.steps?.length });
  const steps = useMemo(() => (guide.data ? (info.data ? enrich(guide.data.steps, info.data, guide.data.g) : guide.data.steps) : []), [guide.data, info.data]), total = steps.length;
  const [end, setEnd] = useState(false);
  const at = useMemo(() => { const i = steps.findIndex((s) => s.id === v?.c); if (i >= 0) return i; const o = steps.findIndex((s) => !done.has(s.id)); return o < 0 ? Math.max(0, total - 1) : o; }, [steps, v?.c, done, total]);
  const s = steps[at], sec = s && guide.data.g.sections[s.sec];
  const go = (i) => { setEnd(false); if (steps[i]) set({ c: steps[i].id, n: total }); };
  const ok = () => { set((o) => ({ d: [...new Set([...(o.d || []), s.id])], n: total, c: steps[at + 1]?.id || s.id, view: 'stap' })); if (at + 1 >= total) setEnd(true); };
  useEffect(() => {
    document.title = `tick. ${title}`;
    const f = (e) => { if (e.target.closest?.('button') && e.key === 'Enter') return; if (e.key === 'ArrowLeft') go(at - 1); else if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'Enter' && s && !end) ok(); };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  });
  const box = useMiniSize();
  return (
    <div className="qm" ref={box}>
      <header><span>{total ? `Stap ${at + 1} van ${total}` : title}</span><button type="button" onClick={() => big(title)}>Groot</button>{desk() && <button type="button" onClick={() => window.tick.questClose()}>Sluit</button>}</header>
      {guide.error ? <div className="qh-warn">De stappen konden niet laden. <button type="button" onClick={guide.reload}>Probeer opnieuw</button></div>
        : guide.loading || !ready ? <p className="qh-n">De stappen worden opgehaald.</p>
          : !s ? <p className="qh-n">Voor deze quest heeft de wiki geen losse stappen.</p>
            : end ? <><h1 className="l">Quest complete!</h1><p className="qh-n">{title} zit erop. tick. ziet binnen een paar minuten vanzelf dat hij klaar is.</p></>
              : <main key={s.id}><h1 className={size(s.t)}><Tok t={s.t} plain /></h1>
                {sec.steps[0].i === s.i && sec.need.filter((n) => !n.rec).map((n, i) => <p key={i} className="qh-need"><b>Nodig</b> <Tok t={n.tok} plain /></p>)}
                <Notes list={s.notes} plain /><Chat list={s.chat} /></main>}
      {s && !guide.loading && <Slip key={end ? 'einde' : townAt(s.p) || 'geen'} town={end ? null : townAt(s.p)} quest={end ? title : null} rsn={rsn} />}
      {s && <footer><button type="button" className="btn" onClick={() => go(end ? at : at - 1)} disabled={!at && !end}>Terug</button>{!end && (done.has(s.id) && at + 1 < total ? <button type="button" className="btn primary" onClick={() => go(at + 1)}>Volgende</button> : <button type="button" className="btn primary" onClick={ok}>{at + 1 < total ? 'Klaar' : 'Quest klaar'}</button>)}</footer>}
    </div>
  );
}

// Onderaan: achievements die op je route liggen, of die je quest net heeft vrijgespeeld. Niets te halen? Dan staat hier niets.
function Slip({ town, quest, rsn }) {
  const { judged, toggle } = useMiniAch(curGame() === 'rs3' ? rsn : '', quest), [open, setOpen] = useState(true), [won, setWon] = useState({});
  const list = useMemo(() => (quest ? openedBy(judged, quest, 3) : nearbyAch(judged, town)), [judged, town, quest]);
  const keep = useMemo(() => new Map(), []);
  for (const a of list) keep.set(a.n, a);
  const all = [...keep.values()].filter((a) => won[a.n] || list.some((x) => x.n === a.n)).slice(0, 3), left = all.filter((a) => !won[a.n]).length;
  if (!all.length) return null;
  return (
    <aside className="qm-slip"><button type="button" aria-expanded={open} onClick={(e) => { if (e.detail) e.currentTarget.blur(); setOpen(!open); }}><b>{!left ? 'Allemaal gedaan' : quest ? 'Hierdoor vrijgekomen' : `Nu vlak bij ${town}`}</b><span aria-hidden="true">{open ? '−' : `${left} +`}</span></button>
      {open && <ul>{all.map((a) => <li key={a.n} className={won[a.n] ? 'ok' : ''}><button type="button" aria-pressed={!!won[a.n]} aria-label={`${a.n} gedaan`} onClick={(e) => { if (e.detail) e.currentTarget.blur(); toggle(a.n); setWon((w) => ({ ...w, [a.n]: !w[a.n] })); }}>✓</button><div><b>{a.n.replace(/&#39;/g, "'")}</b><span>{cleanText(a.d)}</span></div></li>)}</ul>}</aside>
  );
}
