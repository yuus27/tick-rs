// RS3 clue-hulp: plak of typ (een deel van) je clue en zie de oplossing en de plek op de kaart.
import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { navigate } from '../lib/router.js';
import { mapHref } from '../lib/map.js';
import { rs3Data } from '../lib/rs3cost.js';
import { searchClues } from '../lib/clues.js';
import { PageHead, SkelRows, ErrorBox, Empty, Icon } from '../components/ui.jsx';

const TYPES = { anagram: 'Anagram', cryptic: 'Cryptic', emote: 'Emote', coordinate: 'Coördinaat', compass: 'Kompas', scan: 'Scan', map: 'Kaart', simple: 'Simpel' };
export default function Clues() {
  const { game, cfg } = useApp();
  const on = game === 'rs3';
  const data = useAsync(() => (on ? rs3Data('clues') : Promise.resolve(null)), [on]);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [diff, setDiff] = useState('');
  const hits = useMemo(() => (data.data ? searchClues(data.data.clues, q, { type, diff }) : []), [data.data, q, type, diff]);
  const diffs = useMemo(() => [...new Set((data.data?.clues || []).map((c) => c.d).filter(Boolean))], [data.data]);

  if (!on) return <div className="page"><PageHead eyebrow={<span>{cfg.label}</span>} title="Clue-hulp" /><Empty icon="info" title="Nu alleen voor RS3">De clue-hulp gebruikt de clue-data van de RS3-wiki. Schakel bovenaan naar RS3.</Empty></div>;

  return (
    <div className="page col" style={{ gap: 18 }}>
      <PageHead eyebrow={<><span>{cfg.label}</span><span className="dim">{data.data ? `${data.data.clues.length} clue-stappen` : 'treasure trails'}</span></>} title="Clue-hulp" sub="Typ of plak (een deel van) je clue, het anagram of de plaatsnaam en zie de oplossing en de plek op de kaart" />
      <section className="card col" style={{ gap: 10 }}>
        <input className="input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder='bv. "AN EARL", "drawers in Draynor" of "Lumbridge Swamp"' aria-label="Clue zoeken" style={{ fontSize: 16 }} />
        <div className="row wrap" style={{ gap: 6 }}>
          <button className={`chip ${!type ? 'on' : ''}`} onClick={() => setType('')}>Alle soorten</button>
          {Object.entries(TYPES).map(([k, v]) => <button key={k} className={`chip ${type === k ? 'on' : ''}`} onClick={() => setType(type === k ? '' : k)}>{v}</button>)}
          <select className="input" value={diff} onChange={(e) => setDiff(e.target.value)} aria-label="Moeilijkheid" style={{ width: 'auto', height: 34 }}>
            <option value="">Elke moeilijkheid</option>
            {diffs.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </section>
      {data.error ? <ErrorBox error={data.error} onRetry={data.reload} /> : !data.data ? <SkelRows n={5} h={60} /> : (
        <section className="col" style={{ gap: 10 }}>
          {q.trim() && !hits.length && <span className="small dim">Niets gevonden. Probeer een kortere zoekterm of een ander woord uit de clue.</span>}
          {hits.map((c, i) => (
            <div key={i} className="card col" style={{ gap: 6, padding: 14 }}>
              <div className="row between wrap" style={{ gap: 8 }}>
                <span className="row" style={{ gap: 6 }}><span className="tag acc">{TYPES[c.ty] || c.ty}</span>{c.d && <span className="tag">{c.d}</span>}</span>
                {c.x != null && <button className="btn sm" onClick={() => navigate(mapHref({ x: c.x, y: c.y, plane: c.p || 0, mapId: c.m ?? -1, zoom: 2, label: c.lt || c.ti || 'Clue' }))}><Icon name="pin" size={13} /> Op de kaart</button>}
              </div>
              <b>{c.c}</b>
              {c.so && <span><span className="dim">Oplossing: </span>{c.so}</span>}
              {c.lo && <span className="small"><span className="dim">Waar: </span>{c.lo}</span>}
              {c.rq && <span className="small"><span className="dim">Nodig: </span>{c.rq}</span>}
              {c.tv && <span className="small"><span className="dim">Reizen: </span>{c.tv}</span>}
            </div>
          ))}
          <span className="small dim">Clue-data van de RuneScape Wiki.</span>
        </section>
      )}
    </div>
  );
}
