import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../lib/store.jsx';
import { PLACES, pagesOf, placeOf, artUrl, placeColors } from '../../lib/places.js';
import { useFocus } from '../../lib/useFocus.js';
import Topbar from '../Topbar.jsx';
import { Icon } from '../ui.jsx';

export const hideImg = (e) => { e.currentTarget.style.visibility = 'hidden'; };

export default function TopNav({ section }) {
  const { game, update, toast } = useApp();
  const place = placeOf(section);
  const [menu, setMenu] = useState(false);
  const [solid, setSolid] = useState(false);
  useEffect(() => { setMenu(false); }, [section, game]);
  useEffect(() => {
    const f = () => setSolid(window.scrollY > 24);
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  const back = () => { update('settings', (s) => ({ ...s, ui: 'v2' })); toast('Je bent terug in het oude ontwerp. In Instellingen zet je de preview weer aan.', 'info'); };
  const tab = section === 'settings' || section === 'diag' ? null : place.key;
  return (
    <>
      <header className={`v3-nav ${solid ? 'solid' : ''}`}>
        <div className="v3-row">
          <a className="v3-brand" href="#/" aria-label="tick. overzicht">tick.</a>
          <nav className="v3-tabs" aria-label="Hoofdmenu">
            {PLACES.map((p) => <a key={p.key} href={`#/${p.pages[0][0]}`} className={tab === p.key ? 'on' : ''} aria-current={tab === p.key ? 'true' : undefined}>{p.label}</a>)}
            <button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog" aria-expanded={menu}>All pages</button>
          </nav>
          <Topbar />
          <a className={`btn sm icon ${section === 'settings' ? 'primary' : ''}`} href="#/settings" aria-label="Instellingen" title="Instellingen"><Icon name="gear" size={16} /></a>
        </div>
        <div className="v3-row v3-subrow">
          <nav className="v3-sub" aria-label={place.label}>{tab && pagesOf(place, game).map(([k, l]) => <a key={k} href={`#/${k}`} className={(section || '') === k ? 'on' : ''} aria-current={(section || '') === k ? 'page' : undefined}>{l}</a>)}</nav>
          <button type="button" className="v3-back" onClick={back}>Terug naar het oude ontwerp</button>
        </div>
      </header>
      {menu && <AllPages section={section} onClose={() => setMenu(false)} />}
    </>
  );
}

function AllPages({ section, onClose }) {
  const { game, accounts, rsn, switchAccount } = useApp();
  const { place: skillPlace } = useFocus();
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector('button')?.focus();
    const k = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const f = [...ref.current.querySelectorAll('a,button')];
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="v3-all" role="dialog" aria-modal="true" aria-label="Alle pagina's" ref={ref}>
      <div className="v3-allbar">
        <span className="v3-brand">tick.</span>
        <span className="v3-accts">{accounts.length > 1 && accounts.map((a) => { const on = a.name.toLowerCase() === (rsn || '').toLowerCase(); return <button key={a.name} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => { if (!on) switchAccount(game, a.name); onClose(); }}>{a.name}</button>; })}</span>
        <a href="#/settings" onClick={onClose}>Instellingen</a>
        <button type="button" onClick={onClose}>Sluiten</button>
      </div>
      <div className="v3-cols">
        {PLACES.map((p) => { const c = placeColors(game, p.key, skillPlace); return (
          <section key={p.key} style={{ '--pc': c.accent, '--pg': c.ground }}>
            <img src={artUrl(game, p.key, skillPlace)} alt="" onError={hideImg} />
            <div><h2>{p.label}</h2>{pagesOf(p, game).map(([k, l]) => <a key={k} href={`#/${k}`} className={(section || '') === k ? 'on' : ''} onClick={onClose}>{l}</a>)}</div>
          </section>
        ); })}
      </div>
    </div>
  );
}
