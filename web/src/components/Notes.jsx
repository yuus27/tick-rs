// Meldingencentrum: de bel bovenin met alles wat tick. heeft opgemerkt.
import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { navigate } from '../lib/router.js';
import { Icon, Drawer } from './ui.jsx';

const KIND = { level: ['star', 'Level'], goal: ['target', 'Doel'], drop: ['coins', 'Drop'], quest: ['quest', 'Quest'], kill: ['sword', 'Kill'], price: ['bell', 'Prijsalert'], update: ['spark', 'Update'], info: ['info', 'Melding'] };
const when = (t) => {
  const d = Date.now() - t;
  if (d < 60e3) return 'net';
  if (d < 3600e3) return `${Math.round(d / 60e3)} min`;
  if (d < 86400e3) return `${Math.round(d / 3600e3)} uur`;
  return new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
};

export default function Notes() {
  const { notes, update, game } = useApp();
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const list = useMemo(() => (Array.isArray(notes) ? notes : []).filter((n) => all || !n.game || n.game === game), [notes, all, game]);
  const unread = list.filter((n) => !n.read).length;
  const markRead = () => update('notes', (l) => (l || []).map((n) => (n.read ? n : { ...n, read: true })));
  const close = () => { setOpen(false); if (unread) markRead(); };
  return (
    <>
      <button className="btn sm icon tk-bell" onClick={() => setOpen(true)} aria-label={unread ? `Meldingen, ${unread} nieuw` : 'Meldingen'} title="Meldingen">
        <Icon name="bell" size={16} />
        {unread > 0 && <span className="tk-bell-n" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>
      <Drawer open={open} onClose={close}>
        <div className="col" style={{ gap: 12, height: '100%' }}>
          <div className="row between">
            <h2 className="h" style={{ margin: 0 }}>Meldingen</h2>
            <button className="btn sm icon ghost" onClick={close} aria-label="Sluiten"><Icon name="x" size={15} /></button>
          </div>
          <div className="row between wrap" style={{ gap: 8 }}>
            <div className="seg" role="group" aria-label="Welke meldingen">
              <button type="button" className={!all ? 'on' : ''} onClick={() => setAll(false)}>Dit spel</button>
              <button type="button" className={all ? 'on' : ''} onClick={() => setAll(true)}>Alles</button>
            </div>
            <div className="row" style={{ gap: 6 }}>
              {unread > 0 && <button className="btn sm ghost" onClick={markRead}>Alles gelezen</button>}
              {list.length > 0 && <button className="btn sm ghost" onClick={() => update('notes', (l) => (l || []).filter((n) => !list.includes(n)))}>Wissen</button>}
            </div>
          </div>
          <div className="col" style={{ gap: 6, overflow: 'auto', flex: 1 }}>
            {!list.length && <span className="small dim" style={{ padding: 8 }}>Nog geen meldingen. Hier komen nieuwe levels, behaalde doelen, drops uit je Adventurer's Log, prijsalerts en updates van tick.</span>}
            {list.map((n) => {
              const k = KIND[n.kind] || KIND.info;
              return (
                <button key={n.id} type="button" className={`tk-note ${n.read ? '' : 'new'}`} onClick={() => { if (n.href) { close(); navigate(n.href); } }} disabled={!n.href}>
                  <span className="tk-note-ic" aria-hidden="true"><Icon name={k[0]} size={15} /></span>
                  <span className="col" style={{ gap: 1, flex: 1, minWidth: 0 }}>
                    <b>{n.title}</b>
                    {n.text && <span className="small dim">{n.text}</span>}
                  </span>
                  <span className="small dim" style={{ flex: 'none' }}>{when(n.t)}{n.game ? ` · ${n.game.toUpperCase()}` : ''}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Drawer>
    </>
  );
}
