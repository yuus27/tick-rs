// "Toon op kaart": zoekt de plek van een wiki-pagina op en opent de wereldkaart daar, met "Hoe kom ik hier?".
import { useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { locatePage, mapHref } from '../lib/map.js';
import { navigate } from '../lib/router.js';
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
      if (p) navigate(mapHref({ ...p, zoom: 2, label: label || p.page }));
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
