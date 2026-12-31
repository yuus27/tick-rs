// RS3 clue-hulp: per soort clue de invoer die past.
// Tekst (anagram, cryptic, emote), coördinaten, kaarten (plaatjes), kompas (triangulatie met lodestones) en scans (afstand van de orb).
import { useBack } from '../lib/scroll.js';
import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import ClueDesk from '../components/v3/ClueDesk.jsx';
import { isV3 } from '../lib/places.js';
import { useAsync } from '../lib/api.js';
import { showMap } from '../lib/minimap.js';
import { teleportsOf } from '../lib/map.js';
import { gameData } from '../lib/rs3cost.js';
import {
  searchClues, parseCoords, coordToTile, fmtCoords, mapImage, compassSpots, rankCompass, decideCompass, nextLodestone, COMPASS_TOL, COMPASS_SETS, dirName,
  scanAreas, filterScan,
} from '../lib/clues.js';
import ClueMap from '../components/ClueMap.jsx';
import { PageHead, SkelRows, ErrorBox, Icon } from '../components/ui.jsx';

const TYPES = { anagram: 'Anagram', cryptic: 'Cryptic', emote: 'Emote', coordinate: 'Coördinaat', compass: 'Kompas', scan: 'Scan', map: 'Map', simple: 'Simpel', cipher: 'Cipher', music: 'Music', hot: 'Hot Cold' };
const TABS = [
  ['coord', 'Coördinaten', 'Graden en minuten'],
  ['map', 'Map', 'Een getekende kaart'],
  ['compass', 'Kompas', 'Elite en master'],
  ['scan', 'Scan', 'Elite en master'],
  ['text', 'Tekst', 'Anagram, cryptic, emote'],
];
const DIFF_ORDER = ['beginner', 'easy', 'medium', 'hard', 'elite', 'master'];
const loadTab = () => { try { return localStorage.getItem('tick.cluetab') || 'coord'; } catch { return 'coord'; } };

// Eén oplossing: waar, wat, eisen, reizen en de knop naar de grote kaart
function ClueCard({ c, extra, best, title }) {
  return (
    <div className="card col" style={{ gap: 6, padding: 14, ...(best ? { borderColor: 'var(--acc)', boxShadow: '0 0 0 1px var(--acc)' } : {}) }}>
      <div className="row between wrap" style={{ gap: 8 }}>
        <span className="row wrap" style={{ gap: 6 }}>
          {best && <span className="tag acc">Hier graven</span>}
          <span className="tag">{TYPES[c.ty] || c.ty}</span>{c.d && <span className="tag">{c.d}</span>}{extra}
        </span>
        {c.x != null && <button className="btn sm" onClick={() => showMap({ x: c.x, y: c.y, plane: c.p || 0, mapId: c.m ?? -1, zoom: 3, label: c.lt || c.ti || 'Clue' })}><Icon name="pin" size={13} /> Op de grote kaart</button>}
      </div>
      <b>{title || c.lo || c.c}</b>
      {c.so && c.so !== c.lo && <span><span className="dim">Oplossing: </span>{c.so}</span>}
      {title && c.lo && c.lo !== title && <span className="small"><span className="dim">Waar: </span>{c.lo}</span>}
      {!title && c.lo && c.c && c.c !== c.lo && <span className="small dim">{c.c}</span>}
      {c.an && <span><span className="dim">Antwoord: </span><b>{c.an}</b></span>}
      {c.fi && <span className="small"><span className="dim">Je moet eerst verslaan: </span>{c.fi}</span>}
      {c.rq && c.rq !== 'None' && <span className="small"><span className="dim">Nodig: </span>{c.rq}</span>}
      {c.tv && <span className="small"><span className="dim">Zo kom je er: </span>{c.tv.replace(/^\*\s*/, '').replace(/\s*\*\s*/g, ' · ')}</span>}
      {c.x != null && <span className="small dim mono">x {c.x}, y {c.y}{c.p ? `, verdieping ${c.p}` : ''}</span>}
    </div>
  );
}

// ---------- coördinaten ----------
function CoordTab({ clues }) {
  const [v, setV] = useState({ ndeg: '', nmin: '', ns: 'N', edeg: '', emin: '', ew: 'E' });
  const [paste, setPaste] = useState('');
  const set = (k, x) => setV((o) => ({ ...o, [k]: x }));
  const onPaste = (t) => {
    setPaste(t);
    const c = parseCoords(t);
    if (c) setV({ ndeg: String(c.ndeg), nmin: String(c.nmin), ns: c.ns, edeg: String(c.edeg), emin: String(c.emin), ew: c.ew });
  };
  const num = (x, max) => (x === '' || !/^\d{1,2}$/.test(x) || +x > max ? null : +x);
  const c = { ndeg: num(v.ndeg, 99), nmin: num(v.nmin, 59), ns: v.ns, edeg: num(v.edeg, 99), emin: num(v.emin, 59), ew: v.ew };
  const ok = [c.ndeg, c.nmin, c.edeg, c.emin].every((x) => x != null);
  const tile = ok ? coordToTile(c) : null;
  const hit = tile ? clues.find((x) => x.ty === 'coordinate' && x.x != null && Math.abs(x.x - tile.x) <= 1 && Math.abs(x.y - tile.y) <= 1) : null;
  const box = (k, ph, max) => <input className="input mono" inputMode="numeric" maxLength={2} value={v[k]} placeholder={ph} onChange={(e) => set(k, e.target.value.replace(/\D/g, '').slice(0, 2))} aria-label={ph} style={{ width: 64, textAlign: 'center', fontSize: 18 }} data-max={max} />;
  const pair = (a, b) => (
    <div className="row" style={{ gap: 4 }}>
      {[a, b].map(([k, label]) => <button key={k} className={`chip ${v[a[2]] === k ? 'on' : ''}`} onClick={() => set(a[2], k)}>{label}</button>)}
    </div>
  );
  return (
    <div className="col" style={{ gap: 14 }}>
      <section className="card col" style={{ gap: 12 }}>
        <span className="small dim">Neem over wat op je scroll staat, of plak de hele tekst. Bijvoorbeeld: <i>05 degrees 37 minutes north, 31 degrees 15 minutes east</i>.</span>
        <input className="input" value={paste} onChange={(e) => onPaste(e.target.value)} placeholder="Plak hier de tekst van je scroll (mag)" aria-label="Tekst van de scroll" />
        <div className="row wrap" style={{ gap: 18, alignItems: 'flex-end' }}>
          <div className="col" style={{ gap: 6 }}>
            <span className="small dim">Eerste regel</span>
            <div className="row" style={{ gap: 6, alignItems: 'center' }}>{box('ndeg', 'graden', 99)}<span className="dim">°</span>{box('nmin', 'min', 59)}<span className="dim">'</span>{pair(['N', 'Noord', 'ns'], ['S', 'Zuid', 'ns'])}</div>
          </div>
          <div className="col" style={{ gap: 6 }}>
            <span className="small dim">Tweede regel</span>
            <div className="row" style={{ gap: 6, alignItems: 'center' }}>{box('edeg', 'graden', 99)}<span className="dim">°</span>{box('emin', 'min', 59)}<span className="dim">'</span>{pair(['E', 'Oost', 'ew'], ['W', 'West', 'ew'])}</div>
          </div>
        </div>
      </section>
      {tile && (
        <>
          {hit ? <ClueCard c={hit} best extra={<span className="tag mono">{fmtCoords(c)}</span>} /> : (
            <div className="card col" style={{ gap: 6, padding: 14 }}>
              <span className="row" style={{ gap: 6 }}><span className="tag acc">Hier graven</span><span className="tag mono">{fmtCoords(c)}</span></span>
              <b>Tegel x {tile.x}, y {tile.y}</b>
              <span className="small dim">Deze coördinaat staat niet in de clue-lijst van de wiki. De plek is uitgerekend met de sextant-formule (die klopt voor alle 71 bekende coördinaat-clues). Kijk goed of je de cijfers juist hebt overgenomen.</span>
              <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => showMap({ x: tile.x, y: tile.y, plane: 0, mapId: 28, zoom: 3, label: fmtCoords(c) })}><Icon name="pin" size={13} /> Op de grote kaart</button>
            </div>
          )}
          <ClueMap points={[{ x: tile.x, y: tile.y, color: '#E9B85A', strong: true, label: hit?.lo || fmtCoords(c) }]} fitKey={`${tile.x},${tile.y}`} focus={{ ...tile, zoom: 2 }} height={320} />
        </>
      )}
    </div>
  );
}

// ---------- kaarten ----------
function MapTab({ clues }) {
  const maps = useMemo(() => clues.filter((c) => c.ty === 'map').sort((a, b) => DIFF_ORDER.indexOf(a.d) - DIFF_ORDER.indexOf(b.d) || a.ti.localeCompare(b.ti)), [clues]);
  const diffs = [...new Set(maps.map((c) => c.d))].sort((a, b) => DIFF_ORDER.indexOf(a) - DIFF_ORDER.indexOf(b));
  const [diff, setDiff] = useBack('Clues.diff', '');
  const [pick, setPick] = useBack('Clues.pick', null);
  const shown = maps.filter((c) => !diff || c.d === diff);
  const sel = pick != null ? maps[pick] : null;
  return (
    <div className="col" style={{ gap: 14 }}>
      <section className="card col" style={{ gap: 10 }}>
        <span className="small dim">Zoek de kaart die op die van jou lijkt en klik erop. Het kruisje is waar je moet graven.</span>
        <div className="row wrap" style={{ gap: 6 }}>
          <button className={`chip ${!diff ? 'on' : ''}`} onClick={() => setDiff('')}>Alle ({maps.length})</button>
          {diffs.map((d) => <button key={d} className={`chip ${diff === d ? 'on' : ''}`} onClick={() => setDiff(d)}>{d} ({maps.filter((c) => c.d === d).length})</button>)}
        </div>
      </section>
      {sel && (
        <div className="row wrap" style={{ gap: 14, alignItems: 'stretch' }}>
          <div className="col" style={{ flex: '1 1 320px', gap: 10 }}>
            <ClueCard c={sel} best title={sel.ti} />
            {mapImage(sel) && <img src={mapImage(sel)} alt={`Kaart: ${sel.ti}`} style={{ width: '100%', maxWidth: 420, borderRadius: 10 }} />}
          </div>
          <div style={{ flex: '1 1 320px' }}><ClueMap points={[{ x: sel.x, y: sel.y, color: '#E9B85A', strong: true, label: sel.ti }]} fitKey={sel.ti} focus={{ x: sel.x, y: sel.y, zoom: 3 }} height={260} /></div>
        </div>
      )}
      <div className="tk-cluemaps">
        {shown.map((c) => {
          const i = maps.indexOf(c);
          return (
            <button key={c.pg || c.ti} className={`tk-cluemap ${pick === i ? 'on' : ''}`} onClick={() => { setPick(i); window.scrollTo({ top: 0, behavior: 'smooth' }); }} title={c.ti}>
              {mapImage(c) ? <img src={mapImage(c)} alt={`Kaart: ${c.ti}`} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null}
              <span><b>{c.ti}</b><span className="dim"> · {c.d}</span></span>
            </button>
          );
        })}
      </div>
      <span className="small dim">Kaartplaatjes en oplossingen van de RuneScape Wiki.</span>
    </div>
  );
}

// ---------- kompas ----------
function Dial({ angle, onChange, size = 168 }) {
  const r = size / 2;
  const setFrom = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (b.left + b.width / 2);
    const dy = e.clientY - (b.top + b.height / 2);
    if (Math.hypot(dx, dy) < 8) return;
    onChange(Math.round(((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360));
  };
  const a = ((angle ?? 0) * Math.PI) / 180;
  const tip = [r + Math.sin(a) * (r - 14), r - Math.cos(a) * (r - 14)];
  const tail = [r - Math.sin(a) * (r - 40), r + Math.cos(a) * (r - 40)];
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ touchAction: 'none', cursor: 'pointer', flex: 'none', outline: 'none', borderRadius: '50%' }} role="slider" aria-label="Richting van de kompaspijl" aria-valuemin={0} aria-valuemax={359} aria-valuenow={angle ?? 0}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setFrom(e); }} onPointerMove={(e) => { if (e.buttons) setFrom(e); }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onChange(((angle ?? 0) + 1) % 360); if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onChange(((angle ?? 0) + 359) % 360); }} tabIndex={0}>
      <circle cx={r} cy={r} r={r - 2} fill="var(--bg2)" stroke="var(--line)" strokeWidth="2" />
      {Array.from({ length: 16 }, (_, i) => { const t = (i * 22.5 * Math.PI) / 180; const l = i % 4 ? 6 : 12; return <line key={i} x1={r + Math.sin(t) * (r - 4)} y1={r - Math.cos(t) * (r - 4)} x2={r + Math.sin(t) * (r - 4 - l)} y2={r - Math.cos(t) * (r - 4 - l)} stroke="var(--mut)" strokeWidth="1.5" />; })}
      {[['N', 0], ['O', 90], ['Z', 180], ['W', 270]].map(([t, d]) => <text key={t} x={r + Math.sin((d * Math.PI) / 180) * (r - 26)} y={r - Math.cos((d * Math.PI) / 180) * (r - 26) + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill={t === 'N' ? 'var(--acc)' : 'var(--tx2)'}>{t}</text>)}
      {angle != null && <>
        <line x1={tail[0]} y1={tail[1]} x2={tip[0]} y2={tip[1]} stroke="var(--acc)" strokeWidth="5" strokeLinecap="round" />
        <circle cx={tip[0]} cy={tip[1]} r="7" fill="var(--acc)" />
      </>}
      <circle cx={r} cy={r} r="5" fill="var(--tx)" />
    </svg>
  );
}

const QUICK = [['N', 0], ['NO', 45], ['O', 90], ['ZO', 135], ['Z', 180], ['ZW', 225], ['W', 270], ['NW', 315]];
function CompassTab({ clues }) {
  const tp = useAsync(() => teleportsOf('rs3'), []);
  const lodes = useMemo(() => (tp.data?.teleports || []).filter((t) => t.kind === 'lodestone' && t.x != null).sort((a, b) => a.name.localeCompare(b.name)), [tp.data]);
  const [set, setSet] = useState('elite');
  const [reads, setReads] = useState([{ from: null, angle: null }]);
  const [active, setActive] = useState(0);
  const spots = useMemo(() => compassSpots(clues, set), [clues, set]);
  const done = reads.filter((r) => r.from && r.angle != null).map((r) => ({ x: r.from.x, y: r.from.y, angle: r.angle }));
  const ranked = useMemo(() => rankCompass(spots, done), [spots, JSON.stringify(done)]); // eslint-disable-line react-hooks/exhaustive-deps
  const tol = COMPASS_TOL;
  const { fits, best } = decideCompass(ranked, done.length, tol);
  const near = !fits.length && done.length >= 2 ? ranked.slice(0, 4) : [];
  const tip = !best && fits.length ? nextLodestone(lodes, fits[0], reads.filter((r) => r.from).map((r) => r.from)) : null;
  const upd = (i, p) => setReads((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const cur = reads[active];
  const reset = () => { setReads([{ from: null, angle: null }]); setActive(0); };

  const colorOf = (s) => (s === best ? '#E9B85A' : fits[0] === s || s.err <= 3 ? '#4ADE9A' : s.err <= tol ? '#7FCBFF' : null);
  const points = useMemo(() => {
    if (!done.length) return spots.map((s) => ({ x: s.x, y: s.y, color: '#9AA3B2', size: 8, label: `${s.ti}: ${s.lo || s.c}` }));
    return ranked.map((s) => ({ x: s.x, y: s.y, color: colorOf(s) || 'rgba(154,163,178,.45)', size: colorOf(s) ? 12 : 7, strong: s === best, label: `${s.ti}: ${s.lo || s.c} (${Math.round(s.err)}° af)` }));
  }, [ranked, spots, best]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="col" style={{ gap: 14 }}>
      <section className="card col" style={{ gap: 10 }}>
        <span className="small dim">Zo werkt het: klik in de game op het kompasje bij je minimap, zodat je camera naar het noorden kijkt. Teleport naar een lodestone, open je compass-clue en zet de pijl hieronder net zo als in de game (N bovenaan). Doe dat daarna bij een tweede lodestone, liefst een eind verderop en dwars op de eerste pijl. Waar de lijnen elkaar kruisen, moet je graven.</span>
        <div className="row wrap" style={{ gap: 6 }}>
          {Object.entries(COMPASS_SETS).map(([k, v]) => <button key={k} className={`chip ${set === k ? 'on' : ''}`} onClick={() => setSet(k)}>{v} ({compassSpots(clues, k).length})</button>)}
        </div>
      </section>

      <div className="row wrap" style={{ gap: 14, alignItems: 'flex-start' }}>
        <section className="card col" style={{ gap: 12, flex: '1 1 300px', maxWidth: 420 }}>
          <div className="row wrap" style={{ gap: 6 }}>
            {reads.map((r, i) => <button key={i} className={`chip ${active === i ? 'on' : ''}`} onClick={() => setActive(i)}>Meting {i + 1}{r.from && r.angle != null ? ' ✓' : ''}</button>)}
            {reads.length < 3 && reads[reads.length - 1].from && reads[reads.length - 1].angle != null && <button className="chip" onClick={() => { setReads((rs) => [...rs, { from: null, angle: null }]); setActive(reads.length); }}>+ Meting</button>}
            {(reads.length > 1 || cur.from) && <button className="chip" onClick={reset}>Opnieuw</button>}
          </div>
          <label className="col" style={{ gap: 4 }}>
            <span className="small dim">1. Waar sta je?</span>
            <select className="input" value={cur.from?.id || ''} onChange={(e) => { const l = lodes.find((x) => x.id === e.target.value); upd(active, { from: l ? { id: l.id, name: l.name, x: l.x, y: l.y } : null }); }}>
              <option value="">{cur.from && !cur.from.id ? `Punt op de kaart (${cur.from.x}, ${cur.from.y})` : 'Kies een lodestone…'}</option>
              {lodes.map((l) => <option key={l.id} value={l.id}>{l.name.replace(/ lodestone$/i, '')}</option>)}
            </select>
            <span className="small dim">Of klik op de kaart waar je staat.</span>
          </label>
          <div className="col" style={{ gap: 6 }}>
            <span className="small dim">2. Welke kant wijst de pijl op? Sleep de naald.</span>
            <div className="row" style={{ gap: 14, alignItems: 'center' }}>
              <Dial angle={cur.angle} onChange={(a) => upd(active, { angle: a })} />
              <div className="col" style={{ gap: 6 }}>
                <b style={{ fontSize: 22 }}>{cur.angle == null ? '–' : `${cur.angle}° ${dirName(cur.angle)}`}</b>
                <div className="row" style={{ gap: 4 }}>
                  <button className="btn sm" disabled={cur.angle == null} onClick={() => upd(active, { angle: (cur.angle + 357) % 360 })}>−3°</button>
                  <button className="btn sm" disabled={cur.angle == null} onClick={() => upd(active, { angle: (cur.angle + 3) % 360 })}>+3°</button>
                </div>
                <div className="row wrap" style={{ gap: 4, maxWidth: 160 }}>
                  {QUICK.map(([t, d]) => <button key={t} className="chip" style={{ padding: '2px 8px' }} onClick={() => upd(active, { angle: d })}>{t}</button>)}
                </div>
              </div>
            </div>
          </div>
          {!done.length ? null : done.length === 1 ? <span className="small">Nog {fits.length} mogelijke plekken op die lijn. Doe een tweede meting vanaf een lodestone die er een eind vandaan ligt.</span>
            : best ? <span className="small"><b style={{ color: 'var(--acc)' }}>Gevonden.</b> Zie de plek hieronder.</span>
              : fits.length ? <span className="small">Nog {fits.length} plekken komen in aanmerking (groen is het waarschijnlijkst). {tip ? <>Meet nog een keer vanaf <b>{tip.name.replace(/ lodestone$/i, '')}</b>: dat ligt er het dichtst bij en maakt het verschil.</> : 'Loop richting de groene plekken, klik op de kaart waar je staat en meet opnieuw.'} Vlak bij de plek wordt de pijl in de game een kruisje.</span>
                : <span className="small">Geen plek past precies bij deze pijlen. Kijk of je de goede lodestone hebt gekozen en of de pijl goed staat (camera op noord). Hieronder staan de plekken die het dichtst in de buurt komen.</span>}
        </section>
        <div style={{ flex: '2 1 380px', minWidth: 300 }}>
          <ClueMap points={points} me={reads.filter((r) => r.from).map((r, i) => ({ x: r.from.x, y: r.from.y, label: `Meting ${i + 1}: ${r.from.name || 'jouw punt'}` }))}
            rays={done.map((r, i) => ({ ...r, spread: tol, color: ['#E9B85A', '#7FCBFF', '#B9A2FF'][i] }))}
            onPick={(x, y) => upd(active, { from: { x, y } })} fitKey={`${set}:${done.length}:${best?.c || ''}`} focus={best ? { x: best.x, y: best.y, zoom: 2 } : null} height={440} />
        </div>
      </div>

      {best && <ClueCard c={best} best extra={<span className="tag">{best.ti}</span>} />}
      {!best && done.length > 0 && fits.length > 0 && (
        <section className="col" style={{ gap: 8 }}>
          <span className="small dim">Plekken die passen, de beste eerst:</span>
          {fits.slice(0, done.length >= 2 ? 6 : 8).map((s, i) => <ClueCard key={i} c={s} extra={<><span className="tag">{s.ti}</span><span className="tag">{Math.round(s.err)}° af</span></>} />)}
        </section>
      )}
      {near.length > 0 && (
        <section className="col" style={{ gap: 8 }}>
          <span className="small dim">Komt het dichtst in de buurt:</span>
          {near.map((s, i) => <ClueCard key={i} c={s} extra={<><span className="tag">{s.ti}</span><span className="tag">{Math.round(s.err)}° af</span></>} />)}
        </section>
      )}
      <span className="small dim">Plekken van de RuneScape Wiki (Treasure Trails/Guide/Compass).</span>
    </div>
  );
}

// ---------- scans ----------
function ScanTab({ clues }) {
  const areas = useMemo(() => scanAreas(clues), [clues]);
  const [area, setArea] = useState('');
  const [reads, setReads] = useState([]);
  const [pos, setPos] = useState(null);
  const [paces, setPaces] = useState('');
  const [range, setRange] = useState('');
  const a = areas.find((x) => x.area === area);
  const left = useMemo(() => (a ? filterScan(a.spots, reads) : []), [a, reads]);
  const add = (r) => { setReads((rs) => [...rs, { ...pos, ...r }]); setPos(null); setPaces(''); };
  const pick = (x, y) => setPos({ x, y });
  const one = left.length === 1 ? left[0] : null;
  const points = (a?.spots || []).map((s) => {
    const inn = left.includes(s);
    return { x: s.x, y: s.y, color: one === s ? '#E9B85A' : inn ? '#4ADE9A' : 'rgba(154,163,178,.4)', size: inn ? 12 : 7, strong: one === s, label: s.lo || s.c };
  });
  return (
    <div className="col" style={{ gap: 14 }}>
      <section className="card col" style={{ gap: 10 }}>
        <span className="small dim">Kies het gebied dat op je scroll staat. Ga erheen en scan: de orb zegt hoeveel paces je van de plek bent. Klik op de kaart waar je stond en vul de afstand in; tick. houdt alleen de plekken over die daarbij passen.</span>
        <select className="input" value={area} onChange={(e) => { setArea(e.target.value); setReads([]); setPos(null); }} aria-label="Gebied van de scan" style={{ fontSize: 15 }}>
          <option value="">Wat staat er op je scroll?</option>
          {areas.map((x) => <option key={x.area} value={x.area}>"{x.wording}" ({x.d}, {x.spots.length} plekken)</option>)}
        </select>
      </section>
      {a && (
        <div className="row wrap" style={{ gap: 14, alignItems: 'flex-start' }}>
          <section className="card col" style={{ gap: 10, flex: '1 1 280px', maxWidth: 400 }}>
            <b>{one ? 'Gevonden' : `${left.length} van ${a.spots.length} plekken over`}</b>
            <span className="small">{pos ? <>Je stond op <span className="mono">({pos.x}, {pos.y})</span>. Wat zei de orb?</> : 'Klik op de kaart waar je stond toen je scande.'}</span>
            {pos && (
              <div className="col" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 6 }}>
                  <input className="input mono" inputMode="numeric" value={paces} onChange={(e) => setPaces(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="paces" style={{ width: 90 }} aria-label="Afstand in paces" />
                  <button className="btn sm acc" disabled={!paces} onClick={() => add({ paces: +paces })}>"The coordinate is {paces || 'N'} paces away"</button>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <input className="input mono" inputMode="numeric" value={range} onChange={(e) => setRange(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="bereik" style={{ width: 90 }} aria-label="Bereik van de orb" />
                  <button className="btn sm" disabled={!range} onClick={() => add({ far: true, range: +range })}>"You are too far away" (bereik {range || 'N'})</button>
                </div>
                <button className="btn sm" onClick={() => add({ here: true })}>"The orb glows very brightly" (je staat erop)</button>
              </div>
            )}
            {reads.length > 0 && (
              <div className="col" style={{ gap: 4 }}>
                {reads.map((r, i) => <span key={i} className="small dim">Meting {i + 1}: ({r.x}, {r.y}) → {r.far ? `te ver (bereik ${r.range})` : r.here ? 'erop' : `${r.paces} paces`}</span>)}
                <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setReads((rs) => rs.slice(0, -1))}>Laatste meting weg</button>
              </div>
            )}
            {reads.length > 0 && !left.length && <span className="small">Geen plek past meer. Haal de laatste meting weg en kijk of je de goede plek op de kaart hebt aangeklikt.</span>}
            <span className="small dim">Met meerkats is het bereik 5 paces groter. Staat er "Try scanning a different level", ga dan een verdieping hoger of lager.</span>
          </section>
          <div style={{ flex: '2 1 380px', minWidth: 300 }}>
            <ClueMap points={points} me={[...reads, ...(pos ? [pos] : [])].map((r, i) => ({ x: r.x, y: r.y, label: i < reads.length ? `Meting ${i + 1}` : 'Hier stond je' }))}
              rings={reads.filter((r) => r.paces).map((r) => ({ x: r.x, y: r.y, r: r.paces }))} onPick={pick} mapId={a.spots[0].m ?? -1} plane={a.spots[0].p || 0}
              fitKey={`${a.area}:${one?.c || ''}`} focus={one ? { x: one.x, y: one.y, zoom: 3 } : null} height={440} />
          </div>
        </div>
      )}
      {one && <ClueCard c={one} best />}
      {a && !one && left.length > 0 && left.length <= 6 && reads.length > 0 && left.map((s, i) => <ClueCard key={i} c={s} />)}
      <span className="small dim">Plekken van de RuneScape Wiki (Treasure Trails/Guide/Scans).</span>
    </div>
  );
}

// ---------- tekst ----------
function TextTab({ clues }) {
  const [q, setQ] = useBack('Clues.q', '');
  const [type, setType] = useBack('Clues.type', '');
  const hits = useMemo(() => searchClues(clues, q, { type }), [clues, q, type]);
  return (
    <div className="col" style={{ gap: 14 }}>
      <section className="card col" style={{ gap: 10 }}>
        <input className="input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder='bv. "AN EARL", "drawers in Draynor" of een emote-tekst' aria-label="Clue zoeken" style={{ fontSize: 16 }} />
        <div className="row wrap" style={{ gap: 6 }}>
          <button className={`chip ${!type ? 'on' : ''}`} onClick={() => setType('')}>Alle soorten</button>
          {['anagram', 'cryptic', 'emote', 'simple'].map((k) => <button key={k} className={`chip ${type === k ? 'on' : ''}`} onClick={() => setType(type === k ? '' : k)}>{TYPES[k]}</button>)}
        </div>
        <span className="small dim">Een anagram vind je ook als je de letters in een andere volgorde typt.</span>
      </section>
      {q.trim() && !hits.length && <span className="small dim">Niets gevonden. Probeer minder woorden of een ander woord uit de clue.</span>}
      {hits.map((c, i) => <ClueCard key={i} c={c} best={hits.length === 1} />)}
    </div>
  );
}

export default function Clues() {
  const { game, cfg, settings } = useApp();
  const old = game === 'osrs', tabs = old ? TABS.filter(([k]) => ['coord', 'map', 'text'].includes(k)) : TABS;
  const data = useAsync(() => gameData('clues', game), [game]);
  const [saved, setTabState] = useState(loadTab), tab = tabs.some(([k]) => k === saved) ? saved : 'coord';
  const setTab = (t) => { setTabState(t); try { localStorage.setItem('tick.cluetab', t); } catch { /* geen opslag */ } };

  const clues = data.data?.clues || [];
  if (isV3(settings)) return data.error ? <div className="page"><ErrorBox error={data.error} onRetry={data.reload} /></div> : !data.data ? <div className="page"><SkelRows n={4} h={90} /></div> : <ClueDesk clues={clues} />;
  return (
    <div className="page col" style={{ gap: 18 }}>
      <PageHead eyebrow={<><span>{cfg.label}</span><span className="dim">{data.data ? `${clues.length} clue-stappen` : 'treasure trails'}</span></>} title="Clue helper" sub="Kies wat voor clue je hebt" />
      <div className="tk-cluetabs" role="tablist">
        {tabs.map(([k, t, s]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`tk-cluetab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>
            <b>{t}</b><span>{s}</span>
          </button>
        ))}
      </div>
      {data.error ? <ErrorBox error={data.error} onRetry={data.reload} /> : !data.data ? <SkelRows n={4} h={60} /> : (
        tab === 'coord' ? <CoordTab clues={clues} /> : tab === 'map' ? <MapTab clues={clues} /> : tab === 'compass' ? <CompassTab clues={clues} /> : tab === 'scan' ? <ScanTab clues={clues} /> : <TextTab clues={clues} />
      )}
    </div>
  );
}
