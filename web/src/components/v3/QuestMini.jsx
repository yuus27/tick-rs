// Klein venster boven je game: alleen de stap waar je bent. Draait los van de rest van tick. (geen store, geen meldingen),
// en deelt alleen de voortgang van de quest.
import { useEffect, useMemo, useRef, useState } from 'react';
import { storeGet, useAsync } from '../../lib/api.js';
import { loadGuide } from '../../lib/questguide.js';
import { acctOf, useQuestProg } from '../../lib/questprog.js';
import { href } from '../../lib/router.js';
import { Tok, Chat, Notes, size } from './QuestBits.jsx';

const desk = () => window.tick?.questMini;
function big(title) {
  if (desk()) { window.tick.questBig(href('quests', title)); return; }
  const o = window.opener || (window.parent !== window ? window.parent.opener || window.parent : null);
  try { if (o && !o.closed) { o.location.hash = href('quests', title); o.focus(); return; } } catch { /* geen toegang */ }
  window.open(`${window.location.pathname}${href('quests', title)}`, '_blank');
}
export default function QuestMini({ title }) {
  const st = useAsync(() => storeGet('settings'), []);
  return st.loading ? null : <Card title={title} rsn={st.data?.rs3Name || ''} />;
}
function Card({ title, rsn }) {
  const guide = useAsync(() => loadGuide(title), [title]);
  const { v, done, set, ready } = useQuestProg(acctOf(rsn), title);
  const steps = useMemo(() => guide.data?.steps || [], [guide.data]), total = steps.length;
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
  // Het venster groeit en krimpt mee met de stap
  const box = useRef(null);
  useEffect(() => {
    if (!box.current || !desk()) return undefined;
    const o = new ResizeObserver(() => window.tick.questSize?.(Math.ceil(box.current.getBoundingClientRect().height)));
    o.observe(box.current); return () => o.disconnect();
  }, []);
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
      {s && <footer><button type="button" className="btn" onClick={() => go(end ? at : at - 1)} disabled={!at && !end}>Terug</button>{!end && (done.has(s.id) && at + 1 < total ? <button type="button" className="btn primary" onClick={() => go(at + 1)}>Volgende</button> : <button type="button" className="btn primary" onClick={ok}>{at + 1 < total ? 'Klaar' : 'Quest klaar'}</button>)}</footer>}
    </div>
  );
}
