// RS3 Archaeology: de beste hotspots voor jouw level, wat restaureren kost en hoe ver je met je collecties bent.
import { useBack } from '../lib/scroll.js';
import { useMemo } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { href } from '../lib/router.js';
import { nl } from '../lib/format.js';
import { usePriceBook } from '../lib/pricebook.js';
import { rs3Data, recipeCost } from '../lib/rs3cost.js';
import { restoreMap, bestHotspots, restoreList, collectionsFor } from '../lib/rs3arch.js';
import { PageHead, Gp, SkelRows, ErrorBox, Empty, Bar, Toggle, Icon } from '../components/ui.jsx';
import SkillSpot from '../components/SkillSpot.jsx';
import { isV3 } from '../lib/places.js';
import ArchDesk from '../components/v3/ArchDesk.jsx';
import ShowOnMap from '../components/ShowOnMap.jsx';

export default function Archaeology() {
  const { settings, game } = useApp();
  return isV3(settings) && game === 'rs3' ? <ArchDesk /> : <ArchaeologyOld />;
}
function ArchaeologyOld() {
  const { game, cfg, levels, rsn, rs3log, update, settings } = useApp();
  const on = game === 'rs3';
  const arch = useAsync(() => (on ? rs3Data('arch') : Promise.resolve(null)), [on]);
  const rec = useAsync(() => (on ? rs3Data('recipes') : Promise.resolve(null)), [on]);
  const book = usePriceBook('rs3');
  const lvl = levels?.Archaeology || 1;
  const key = acctKey('rs3', rsn);
  const have = useMemo(() => new Set(rs3log?.[key]?.arch || []), [rs3log, key]);
  const toggleHave = (a) => update('rs3log', (all) => {
    const cur = new Set(all?.[key]?.arch || []);
    if (cur.has(a)) cur.delete(a); else cur.add(a);
    return { ...(all || {}), [key]: { ...((all || {})[key] || {}), arch: [...cur] } };
  });
  const [onlyMine, setOnlyMine] = useBack('Archaeology.onlyMine', true);
  const [openCol, setOpenCol] = useBack('Archaeology.openCol', null);

  const restore = useMemo(() => (rec.data && book.data ? restoreMap(rec.data.recipes, (r) => recipeCost(r, book.data)) : null), [rec.data, book.data]);
  const hotspots = useMemo(() => (arch.data ? bestHotspots(arch.data.hotspots, lvl, onlyMine) : null), [arch.data, lvl, onlyMine]);
  const restoreRows = useMemo(() => (restore ? restoreList(restore, lvl, onlyMine) : null), [restore, lvl, onlyMine]);
  const collections = useMemo(() => (arch.data ? collectionsFor(arch.data.collections, have, restore, lvl) : null), [arch.data, have, restore, lvl]);

  if (!on) return <div className="page"><PageHead eyebrow={<span>{cfg.label}</span>} title="Archaeology" /><Empty icon="info" title="Alleen voor RS3">Archaeology bestaat alleen in RuneScape 3. Schakel bovenaan naar RS3.</Empty></div>;

  return (
    <div className="page col" style={{ gap: 18 }}>
      <PageHead eyebrow={<><span>{cfg.label}</span><span className="dim">level {lvl}</span></>} title="Archaeology" sub="De beste hotspots voor jouw level, wat restaureren kost en welke collecties je bijna compleet hebt"
        right={<span className="row" style={{ gap: 8 }}><span className="small">Alleen binnen mijn level</span><Toggle on={onlyMine} onChange={setOnlyMine} label="Alleen binnen mijn level" /></span>} />
      {arch.error ? <ErrorBox error={arch.error} onRetry={arch.reload} /> : !hotspots ? <SkelRows n={6} h={48} /> : (
        <>
          {isV3(settings) && <SkillSpot skill="Archaeology" page={hotspots[0]?.d} />}
          <div className="grid g2" style={{ alignItems: 'start' }}>
            <section className="card col" style={{ gap: 8 }}>
              <h2 className="h">Best hotspots</h2>
              {hotspots.map((h) => (
                <div key={h.n} className="list-row row between" style={{ gap: 10, padding: '8px 4px' }}>
                  <span className="col" style={{ gap: 1, minWidth: 0 }}>
                    <a href={href('wiki', h.n)} style={{ fontWeight: 600 }}>{h.n}</a>
                    <span className="small dim">{h.d || h.s} · level {h.l} · {h.mat.slice(0, 3).join(', ')}</span>
                  </span>
                  <span className="row" style={{ gap: 8 }}><span className="mono small">{h.x.toLocaleString("nl-NL", { maximumFractionDigits: 1 })} XP</span><ShowOnMap page={h.n} label={h.n} className="btn sm ghost">Map</ShowOnMap></span>
                </div>
              ))}
              {!hotspots.length && <span className="small dim">Geen hotspots gevonden.</span>}
              <span className="small dim">XP per keer graven, van de wiki. Hoger is meestal beter, maar je mattock en outfit tellen ook mee.</span>
            </section>
            <section className="card col" style={{ gap: 8 }}>
              <h2 className="h">Restoring</h2>
              {!restoreRows ? <SkelRows n={4} h={40} /> : restoreRows.map((r) => (
                <div key={r.o} className="list-row row between" style={{ gap: 10, padding: '8px 4px' }}>
                  <span className="col" style={{ gap: 1, minWidth: 0 }}>
                    <a href={href('wiki', r.o)} style={{ fontWeight: 600 }}>{r.o}</a>
                    <span className="small dim">level {r.l} · {r.mats.map(([n, q]) => `${q}× ${n}`).join(' · ')}</span>
                  </span>
                  <span className="col" style={{ alignItems: 'flex-end', gap: 0 }}><span className="mono small">{nl(Math.round(r.x))} XP</span>{r.missing.length ? <span className="small dim">materiaal niet op GE</span> : <Gp value={Math.round(r.cost)} size={12} />}</span>
                </div>
              ))}
              <span className="small dim">Materialen tegen GE-prijs; die je zelf opgraaft kosten je niets. Het beschadigde artefact zelf graaf je op.</span>
            </section>
          </div>

          <section className="card col" style={{ gap: 10 }}>
            <div className="row between wrap"><h2 className="h">Collections</h2><span className="small dim">Vink aan welke artefacten je hebt; tick. laat zien wat je nog mist</span></div>
            {collections.slice(0, 30).map((c) => (
              <div key={c.n} className={`tk-grow ${openCol === c.n ? 'open' : ''}`}>
                <button type="button" className="tk-grow-main" onClick={() => setOpenCol(openCol === c.n ? null : c.n)} aria-expanded={openCol === c.n}>
                  <span className="col" style={{ gap: 3, flex: 1, minWidth: 0 }}>
                    <span className="row" style={{ gap: 8 }}><b className="ellipsis">{c.n}</b>{c.done && <span className="tag ok">compleet</span>}{!c.reach && <span className="tag no">level {c.l}</span>}</span>
                    <span className="small dim">{c.by} · {c.a.length - c.missing.length}/{c.a.length} artefacten{c.ch ? ` · ${nl(c.ch)} chronotes` : ''}{c.rw.length ? ` · ${c.rw.join(', ')}` : ''}</span>
                    <Bar value={(c.a.length - c.missing.length) / c.a.length} />
                  </span>
                  {!c.done && c.cost > 0 && <span className="col" style={{ alignItems: 'flex-end' }}><span className="small dim">nog restaureren</span><Gp value={Math.round(c.cost)} size={13} /></span>}
                  <Icon name="arrow" size={14} className="tk-grow-chev" />
                </button>
                {openCol === c.n && (
                  <div className="tk-gdetail col" style={{ gap: 4 }}>
                    {c.a.map((a) => (
                      <label key={a} className="row between" style={{ gap: 8, cursor: 'pointer' }}>
                        <span className="row" style={{ gap: 8 }}><input type="checkbox" checked={have.has(a)} onChange={() => toggleHave(a)} /><span>{a}</span></span>
                        <span className="small dim">{restore?.[a] ? `level ${restore[a].l}` : ''}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </section>
          <span className="small dim">Hotspots, artefacten, collecties en restauratierecepten van de RuneScape Wiki, prijzen van de GE.</span>
        </>
      )}
    </div>
  );
}
