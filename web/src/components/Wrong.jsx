// "Klopt dit niet?": laat zien wat tick. dacht en waar dat vandaan komt, en maakt er een bericht van dat je kunt doorsturen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { rs3Data } from '../lib/rs3cost.js';
import { questPlanFor, bossPlanFor } from '../lib/rs3plans.js';
import { checkAccount } from '../lib/accountcheck.js';
import { buildReport, issueUrl, pageText } from '../lib/report.js';
import { isV3 } from '../lib/places.js';
import { VERSION } from '../lib/changelog.js';
import { Toggle } from './ui.jsx';

const EVT = 'tick:wrong';
// Eerst de foto en de tekst van de pagina, dan pas het venster eroverheen
export async function openWrong() {
  const text = pageText(document.querySelector('.content .page'));
  let shot = null;
  try { shot = await window.tick?.shot?.(); } catch { /* dan zonder foto */ }
  window.dispatchEvent(new CustomEvent(EVT, { detail: { text, shot, hash: window.location.hash } }));
}
export function WrongButton({ className = '', onDone }) {
  return <button type="button" className={className} onClick={() => { onDone?.(); setTimeout(openWrong, onDone ? 120 : 0); }}>Klopt hier iets niet?</button>;
}

export default function WrongDialog() {
  const [open, setOpen] = useState(null);
  useEffect(() => { const f = (e) => setOpen(e.detail); window.addEventListener(EVT, f); return () => window.removeEventListener(EVT, f); }, []);
  return open ? <Dialog key={open.hash} {...open} onClose={() => setOpen(null)} /> : null;
}

function Dialog({ text, shot, hash, onClose }) {
  const { game, settings, player, levels, questMap, manualQuests, rsn, accounts, advlog, rs3log, toast } = useApp();
  const [note, setNote] = useState('');
  const [withName, setWithName] = useState(false);
  const box = useRef(null), prev = useRef(null);
  const rs3 = game === 'rs3', p = player.data;
  const data = useAsync(async () => { const [q, a] = await Promise.all([rs3Data('quests').catch(() => null), p?.achIds?.length ? rs3Data('ach').catch(() => null) : null]); return { quests: q?.quests || null, ach: a?.achievements || null }; }, [rs3], { enabled: rs3 });
  const found = useMemo(() => {
    if (!rs3 || !p || !data.data) return { findings: [], plan: null, bosses: null };
    const { quests, ach } = data.data, key = acctKey('rs3', rsn);
    const plan = quests && Object.keys(questMap || {}).length ? questPlanFor({ player: p, questMap, quests }) : null;
    const bosses = bossPlanFor({ player: p, levels, questMap, stored: advlog?.[key] || [], manual: rs3log?.[key]?.bosses || [], ach });
    return { plan, bosses, findings: checkAccount({ player: p, levels, questMap: manualQuests ? null : questMap, quests, questPlan: plan, bossPlan: bosses }) };
  }, [rs3, p, data.data, questMap, levels, advlog, rs3log, rsn, manualQuests]);
  const report = useMemo(() => buildReport({
    version: VERSION, hash, game, ui: isV3(settings) ? 'v3' : 'v2', player: p, levels, questMap, iron: !!(settings.acct?.[game]?.iron ?? p?.ironman), manual: manualQuests, plan: found.plan, bosses: found.bosses, findings: found.findings,
    text, note, rsn, names: accounts.map((a) => a.name), withName, device: window.tick?.desktop ? 'desktop-app' : 'browser',
  }), [hash, game, settings, p, levels, questMap, manualQuests, found, text, note, rsn, accounts, withName]);

  useEffect(() => {
    prev.current = document.activeElement; box.current?.querySelector('textarea')?.focus();
    const k = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key !== 'Tab') return;
      const f = [...box.current.querySelectorAll('a[href],button:not([disabled]),textarea,summary,input')];
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    window.addEventListener('keydown', k, true);
    return () => { window.removeEventListener('keydown', k, true); prev.current?.focus?.(); };
  }, [onClose]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(report); toast('Gekopieerd. Plak het in Discord of een bericht', 'ok'); } catch { toast('Kopiëren lukte niet. Open "Dit gaat mee" en kopieer de tekst zelf', 'warn'); }
  };
  const copyShot = async () => { try { if (await window.tick.shotCopy()) toast('Screenshot gekopieerd. Plak hem in hetzelfde bericht', 'ok'); } catch { toast('Screenshot kopiëren lukte niet', 'warn'); } };
  return (
    <div className="firstrun wr" role="dialog" aria-modal="true" aria-labelledby="wr-t" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="firstrun-card ask-card rise" ref={box}>
        <h1 id="wr-t" className="title" style={{ fontSize: 30, margin: 0 }}>Wat klopt er niet?</h1>
        <label className="col" style={{ gap: 6 }}><span>Schrijf kort op wat je ziet en wat het had moeten zijn. Mag ook leeg blijven.</span>
          <textarea className="input ask-q" rows={2} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Bijvoorbeeld: deze quest heb ik allang gedaan" /></label>
        {found.findings.length > 0 && <div className="wr-found"><b>Dit viel tick. zelf op</b><ul>{found.findings.slice(0, 5).map((f) => <li key={f.id + f.text}>{f.text}</li>)}</ul></div>}
        {shot && <img className="wr-shot" src={shot} alt="De pagina zoals je hem net zag" />}
        <div className="row between" style={{ gap: 14 }}><span>Stuur mijn RSN mee, dan is het na te kijken</span><Toggle on={withName} onChange={setWithName} label="RSN meesturen" /></div>
        <details><summary>Dit gaat mee</summary><pre className="ask-prompt input" style={{ overflow: 'auto', maxHeight: 260 }}>{report}</pre></details>
        <div className="row wrap" style={{ gap: 8 }}>
          <button type="button" className="btn primary" onClick={copy}>Kopieer bericht</button>
          {shot && <button type="button" className="btn" onClick={copyShot}>Kopieer screenshot</button>}
          <a className="btn" href={issueUrl(report, note)} target="_blank" rel="noreferrer">Meld op GitHub</a>
          <button type="button" className="btn ghost" onClick={onClose}>Sluiten</button>
        </div>
        <p className="small muted" style={{ margin: 0 }}>tick. verstuurt niets vanzelf. GitHub is openbaar: iedereen kan je melding daar lezen.{shot ? ' Op de screenshot kan je RSN staan.' : ''}</p>
      </div>
    </div>
  );
}
