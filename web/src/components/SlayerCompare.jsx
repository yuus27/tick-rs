// Slayer-taken vergelijken (RS3, PvM-pagina): de takenlijst van je Slayer master met de kans op elke taak,
// gemiddelde Slayer-XP per taak, wat je (nog) niet kunt krijgen, en welke taken je het best blokkeert of overslaat.
import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { getJSON, useAsync } from '../lib/api.js';
import { href } from '../lib/router.js';
import { nl } from '../lib/format.js';
import { questStatus } from '../lib/wiki.js';
import { rs3Combat } from '../lib/xp.js';
import { slayerCompare, missingLabel, SLAYER_MASTERS, DEFAULT_MASTER, DEFAULT_SKIP_COST } from '../lib/rs3slayer.js';
import { SkelRows, ErrorBox } from './ui.jsx';
import { AskButton } from './AskClaude.jsx';

const pct = (x) => `${(x * 100).toLocaleString('nl-NL', { maximumFractionDigits: x < 0.1 ? 1 : 0 })}%`;
const n0 = (x) => nl(Math.round(x));

export default function SlayerCompare() {
  const { rsn, rs3log, update, levels: lv, questMap, player } = useApp();
  const levels = lv || {};
  const key = acctKey('rs3', rsn);
  const cfg = rs3log?.[key]?.slayer || {};
  const master = SLAYER_MASTERS.includes(cfg.master) ? cfg.master : DEFAULT_MASTER;
  const blocks = cfg.blocks || [];
  const skips = cfg.skips || [];
  const xpKill = cfg.xp || {};
  const skipCost = cfg.skipCost ?? DEFAULT_SKIP_COST;
  const set = (patch) => update('rs3log', (all) => {
    const cur = (all || {})[key] || {};
    const s = cur.slayer || {};
    return { ...(all || {}), [key]: { ...cur, slayer: { ...s, ...(typeof patch === 'function' ? patch(s) : patch) } } };
  });
  const flip = (field, n) => set((s) => { const l = s[field] || []; return { [field]: l.includes(n) ? l.filter((x) => x !== n) : [...l, n] }; });
  const [showAll, setShowAll] = useState(false);

  const data = useAsync(() => getJSON(`/api/rs3/slayer/${encodeURIComponent(master)}`, 6 * 3600e3), [master]);
  const combat = player.data?.combat ?? (Object.keys(levels).length ? rs3Combat(levels) : null);
  const res = useMemo(() => (data.data?.tasks ? slayerCompare(data.data.tasks, {
    levels, combat, questStatus: (t) => questStatus(questMap, t), blocks, skips, xpKill, skipCost,
  }) : null), [data.data, levels, combat, questMap, JSON.stringify(blocks), JSON.stringify(skips), JSON.stringify(xpKill), skipCost]); // eslint-disable-line react-hooks/exhaustive-deps

  const ask = () => ({
    pagina: 'pvm', titel: `Slayer-taken bij ${master}`,
    vragen: [`Welke taken van ${master} moet ik blokkeren of overslaan?`, `Is ${master} de beste Slayer master voor mij nu?`],
    context: { Master: master, Slayer: levels.Slayer ?? '?', Combat: combat ?? '?', Geblokkeerd: blocks.join(', ') || 'niets', Overslaan: skips.join(', ') || 'niets' },
    data: res ? [
      `Gemiddeld ${n0(res.avgXpPerTask)} Slayer-XP per taak; ${res.skipsPerTask != null ? `${res.skipsPerTask.toFixed(2)} keer overslaan per taak` : ''}`,
      ...res.rows.filter((r) => r.p > 0).slice(0, 20).map((r) => `${r.n}: ${pct(r.p)} kans, ~${n0(r.amount)} kills, ~${n0(r.xpTask)} XP${r.skip ? ' (overslaan)' : ''}`),
      res.locked ? `${res.locked} taken nog niet beschikbaar` : '',
    ].filter(Boolean) : [],
    tools: ['rs3_slayer_tasks', 'get_account'],
  });

  return (
    <section className="card col" style={{ gap: 12 }}>
      <div className="row between wrap" style={{ gap: 8 }}>
        <div className="col" style={{ gap: 2 }}>
          <span className="eyebrow acc">Slayer</span>
          <h2 className="h" style={{ fontSize: 17 }}>Taken vergelijken</h2>
        </div>
        <span className="row wrap" style={{ gap: 8 }}>
          <label className="row small" style={{ gap: 6 }}>Master
            <select className="input sm" value={master} onChange={(e) => set({ master: e.target.value })} aria-label="Slayer master">
              {SLAYER_MASTERS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
          <label className="row small" style={{ gap: 6 }} title="Wat overslaan je kost in Slayer-punten">Punten per overslaan <input className="input" type="number" min="0" max="500" value={skipCost} onChange={(e) => set({ skipCost: Math.max(0, Math.min(500, Number(e.target.value) || 0)) })} style={{ width: 70, height: 32 }} aria-label="Punten per overslaan" /></label>
          <AskButton ask={ask} title={`Vraag Claude over taken van ${master}`} />
        </span>
      </div>

      {data.error ? <ErrorBox error={data.error} onRetry={data.reload} /> : !res ? <SkelRows n={6} h={34} /> : (
        <>
          {data.data.stale && <span className="small dim">De wiki was niet bereikbaar: dit is de {data.data.from === 'meegeleverd' ? 'lijst die met tick. meekwam' : 'laatst bewaarde lijst'}.</span>}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
            <div className="card stat col"><span className="lbl">XP per taak</span><span className="val num">{n0(res.avgXpPerTask)}</span><span className="small dim">gemiddeld, Slayer-XP</span></div>
            <div className="card stat col"><span className="lbl">Mogelijke taken</span><span className="val num">{res.poolSize}</span><span className="small dim">{res.locked ? `${res.locked} nog niet` : 'alles open'}{res.unknown ? ` · ${res.unknown} onzeker` : ''}{blocks.length ? ` · ${blocks.length} geblokkeerd` : ''}</span></div>
            <div className="card stat col"><span className="lbl">Overslaan per taak</span><span className="val num">{res.skipsPerTask != null ? res.skipsPerTask.toLocaleString('nl-NL', { maximumFractionDigits: 2 }) : '–'}</span><span className="small dim">{res.pointsPerTask != null ? `≈ ${n0(res.pointsPerTask)} punten per taak` : 'alles staat op overslaan'}</span></div>
          </div>

          {(res.blockAdvice.length > 0 || res.skipAdvice.length > 0) && (
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
              {res.blockAdvice.length > 0 && (
                <div className="col" style={{ gap: 4 }}>
                  <b className="small">Het meest waard om te blokkeren</b>
                  {res.blockAdvice.slice(0, 4).map((b) => <span key={b.n} className="small row between"><span>{b.n} <span className="dim">({pct(b.p)})</span></span><span className="up">{b.gain > 0 ? `+${n0(b.gain)} XP/taak` : `${b.skipsSaved.toFixed(2)} minder overslaan`}</span></span>)}
                </div>
              )}
              {res.skipAdvice.length > 0 && (
                <div className="col" style={{ gap: 4 }}>
                  <b className="small">Levert minder dan de helft van gemiddeld op</b>
                  {res.skipAdvice.slice(0, 4).map((b) => <span key={b.n} className="small row between"><span>{b.n} <span className="dim">({pct(b.p)})</span></span><span className="dim">{n0(b.xpTask)} XP</span></span>)}
                </div>
              )}
            </div>
          )}

          <div style={{ overflowX: 'auto' }}>
            <table className="dt tk-slayer">
              <thead><tr><th>Taak</th><th>Kans</th><th>Aantal</th><th title="Slayer-XP per kill; de wiki geeft de laagste en hoogste variant">XP/kill</th><th>XP/taak</th><th>Eisen</th><th /></tr></thead>
              <tbody>
                {res.rows.filter((r) => showAll || r.eligible !== false).map((r) => (
                  <tr key={r.n} className={r.blocked ? 'off' : r.eligible === false ? 'locked' : ''}>
                    <td><a href={href('wiki', r.n)}>{r.n}</a>{r.skip && <span className="tag acc" style={{ marginLeft: 6 }}>overslaan</span>}{r.blocked && <span className="tag" style={{ marginLeft: 6 }}>geblokkeerd</span>}</td>
                    <td className="num">{r.p ? pct(r.p) : '–'}</td>
                    <td className="num small">{r.amountRange?.[0] === r.amountRange?.[1] ? r.amountRange?.[0] : `${r.amountRange?.[0]}–${r.amountRange?.[1]}`}</td>
                    <td>
                      <input className="input num" type="number" min="0" step="0.1" value={xpKill[r.n] ?? ''} placeholder={String(r.xpKill)} title={`Wiki: ${r.xpRange?.[0]}–${r.xpRange?.[1]} per kill. Vul in wat jouw variant geeft.`}
                        onChange={(e) => set((s) => { const x = { ...(s.xp || {}) }; const v = Number(e.target.value); if (v > 0) x[r.n] = v; else delete x[r.n]; return { xp: x }; })}
                        style={{ width: 80, height: 28 }} aria-label={`XP per kill voor ${r.n}`} />
                      {r.xpGuess && <span className="small dim" title="De XP verschilt sterk per variant: vul je eigen waarde in"> ?</span>}
                    </td>
                    <td className="num">{n0(r.xpTask)}</td>
                    <td className="small">{r.eligible === false ? <span className="down">{r.missing.map(missingLabel).join(', ')}</span> : r.eligible == null ? <span className="dim" title="tick. weet het niet zeker">? {r.unknown.map(missingLabel).join(', ')}</span> : <span className="up">✓</span>}</td>
                    <td className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                      <button type="button" className={`chip ${r.skip ? 'on' : ''}`} aria-pressed={r.skip} onClick={() => flip('skips', r.n)} title="Overslaan als je hem krijgt">Overslaan</button>
                      <button type="button" className={`chip ${r.blocked ? 'on' : ''}`} aria-pressed={r.blocked} onClick={() => flip('blocks', r.n)} title="Blokkeren (komt niet meer)">Blok</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {res.locked > 0 && <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setShowAll((v) => !v)}>{showAll ? 'Verberg taken die je nog niet kunt krijgen' : `Toon ook de ${res.locked} taken die je nog niet kunt krijgen`}</button>}
          <span className="small dim">Takenlijst, aantallen, XP en gewichten van <a href={data.data.source} target="_blank" rel="noreferrer">Slayer assignment/{master}</a> op de RuneScape Wiki. De kans is het gewicht gedeeld door het totaal van de taken die je kunt krijgen. XP per kill is standaard de laagste variant (is die 0, de hoogste); loopt dat ver uiteen, dan staat er een "?" en vul je beter je eigen waarde in. Dit rekent met Slayer-XP per taak, niet per uur, en houdt geen rekening met taakreeksen of herhalingen.</span>
        </>
      )}
    </section>
  );
}
