import { useEffect, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { navigate } from '../lib/router.js';
import { lang } from '../lib/lang.js';
import { CHANGELOG, VERSION, changesSince, cmpVersion } from '../lib/changelog.js';
import { Icon, delay, BrandRune } from './ui.jsx';

// Openen vanaf elke plek in de app: openWhatsNew()
export const openWhatsNew = () => window.dispatchEvent(new Event('tick:whatsnew'));

// Na een update: laat zien wat er sinds je vorige versie bij is gekomen
// De Engelse teksten beginnen bij 0.38.5; oudere versies tonen we dan niet
const MAX = lang === 'en' ? Math.min(4, CHANGELOG.findIndex((c) => c.v === '0.38.5') + 1) : 4;
export default function WhatsNew() {
  const { ready, settings, update, prevVisit, notify } = useApp();
  const [open, setOpen] = useState(null); // null = dicht, anders de lijst met versies

  useEffect(() => {
    if (!ready) return;
    const seen = settings.seenVersion;
    if (seen && cmpVersion(seen, VERSION) >= 0) return;
    // Nieuwe gebruiker: niets te melden, alleen onthouden welke versie je hebt
    if (!seen && !prevVisit) { update('settings', (s) => ({ ...s, seenVersion: VERSION })); return; }
    const list = seen ? changesSince(seen) : CHANGELOG.filter((c) => c.v === VERSION);
    if (list.length) { setOpen(list.slice(0, MAX)); notify({ key: `upd:${VERSION}`, kind: 'update', title: `tick. ${VERSION}: ${list[0].title || 'nieuwe versie'}`, text: 'Bekijk wat er nieuw is', href: '#/settings' }); }
    else update('settings', (s) => ({ ...s, seenVersion: VERSION }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    const show = () => setOpen(CHANGELOG.filter((c) => cmpVersion(c.v, VERSION) <= 0).slice(0, MAX));
    window.addEventListener('tick:whatsnew', show);
    return () => window.removeEventListener('tick:whatsnew', show);
  }, []);

  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  if (!open) return null;
  const close = () => { setOpen(null); update('settings', (s) => ({ ...s, seenVersion: VERSION })); };
  const go = (to) => { close(); navigate(to); };
  const [first, ...rest] = open;

  return (
    <div className="firstrun" role="dialog" aria-modal="true" aria-labelledby="wn-title" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="firstrun-card whatsnew rise">
        <div className="row between" style={{ width: '100%' }}>
          <span className="row" style={{ gap: 12 }}>
            <BrandRune size={40} />
            <span className="col" style={{ gap: 0, textAlign: 'left' }}>
              <span className="eyebrow">Wat is er nieuw</span>
              <span className="mono small dim">tick. {VERSION}</span>
            </span>
          </span>
          <button type="button" className="btn sm icon ghost" onClick={close} aria-label="Sluiten"><Icon name="x" size={16} /></button>
        </div>
        <h1 id="wn-title" className="title" style={{ fontSize: 30, margin: 0, textAlign: 'left', width: '100%' }}>{first.title}</h1>
        <div className="col" style={{ gap: 8, width: '100%' }}>
          {first.items.map((it, i) => <Item key={i} it={it} i={i} go={go} />)}
        </div>
        {rest.length > 0 && (
          <div className="col" style={{ gap: 10, width: '100%', textAlign: 'left' }}>
            <span className="nav-title" style={{ padding: 0 }}>Eerder</span>
            {rest.map((c) => (
              <div key={c.v} className="col" style={{ gap: 6 }}>
                <span className="small"><span className="mono dim">{c.v}</span> · <b>{c.title}</b></span>
                {c.items.map((it, i) => <Item key={i} it={it} i={i} go={go} small />)}
              </div>
            ))}
          </div>
        )}
        <button type="button" className="btn primary" onClick={close} style={{ alignSelf: 'flex-end' }}>Top, verder <Icon name="arrow" size={15} /></button>
      </div>
    </div>
  );
}

function Item({ it, i, go, small }) {
  return (
    <div className={`wn-item rise ${small ? 'sm' : ''}`} style={delay(i, 0.05, 0.05)}>
      <span className="icon-tile" style={small ? { width: 30, height: 30 } : undefined}><Icon name={it.icon || 'spark'} size={small ? 14 : 17} /></span>
      <span className="grow" style={{ textAlign: 'left' }}>{it.text}</span>
      {it.to && <button type="button" className="btn sm ghost" onClick={() => go(it.to)}>Bekijk</button>}
    </div>
  );
}
