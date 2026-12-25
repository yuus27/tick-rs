// "Toon op kaart": zoekt de plek van een wiki-pagina op en opent een kleine kaart op de pagina waar je bent.
import { useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { locatePage } from '../lib/map.js';
import { showMap } from '../lib/minimap.js';
import { Icon } from './ui.jsx';

export default function ShowOnMap({ page, label, className = 'btn sm', children, title = 'Toon op kaart' }) {
  const { game, toast } = useApp();
  const [busy, setBusy] = useState(false);
  if (!page) return null;
  const go = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    try {
      const p = await locatePage(game, page);
      if (p) showMap({ ...p, zoom: 2, label: label || p.page });
      else toast(`De wiki heeft geen plek op de kaart voor “${label || page}”.`, 'warn');
    } catch {
      toast('De wiki is even niet bereikbaar.', 'warn');
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" className={className} onClick={go} disabled={busy} title={title} aria-label={children ? undefined : `${title}: ${label || page}`}>
      <Icon name="pin" size={13} /> {children ?? 'Toon op kaart'}
    </button>
  );
}
