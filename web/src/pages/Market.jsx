import { useBack } from '../lib/scroll.js';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { HOURS, RULES, SEV, loadHistory, detect } from '../lib/radar.js';
import { recentUpdates } from '../lib/wiki.js';
import { Icon, PageHead, SkelRows, Empty, ErrorBox, ItemIcon, Spark, CountUp, delay } from '../components/ui.jsx';
import { ItemDrawer } from './GE.jsx';
import { short, pct, nl } from '../lib/format.js';
import { wikiHref } from '../lib/router.js';

const SEV_NAME = { alle: 'Alle', hoog: 'Hoog', middel: 'Middel', laag: 'Laag' };

function VolBars({ vols }) {
  const mx = Math.max(...vols, 1);
  return (
    <div aria-hidden="true" style={{ display: 'flex', alignItems: 'flex-end', gap: 1.5, height: 26, width: 96 }}>
      {vols.map((v, i) => <span key={i} style={{ flex: 1, height: `${Math.max(4, (v / mx) * 100)}%`, borderRadius: 1.5, background: i === vols.length - 1 ? 'var(--acc)' : '#2A3242', transformOrigin: 'bottom', animation: `grow .6s ${i * 0.015}s both` }} />)}
    </div>
  );
}

export default function Market() {
  const { game, cfg, settings } = useApp();
  const [tick, setTick] = useState(0);
  const hist = useAsync(() => loadHistory(game), [game, tick]);
  const upd = useAsync(() => recentUpdates(game, 3), [game]);
  const [minGp, setMinGp] = useBack('Market.minGp', 5_000_000);
  const [sev, setSev] = useBack('Market.sev', 'alle');
  const [rule, setRule] = useBack('Market.rule', 'alle');
  const [acked, setAcked] = useState({});
  const [sel, setSel] = useBack('Market.sel', null);

  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 5 * 60_000); return () => clearInterval(t); }, []);

  const alerts = useMemo(() => (hist.data ? detect(game, hist.data, minGp, settings) : []), [hist.data, game, minGp, settings]);
  const visible = alerts.filter((a) => !acked[a.key] && (sev === 'alle' || a.sev === sev) && (rule === 'alle' || a.rules.includes(rule)));
  const count = (s) => alerts.filter((a) => a.sev === s && !acked[a.key]).length;
  const updateDay = (upd.data || []).find((u) => Date.now() - new Date(u.date).getTime() < 48 * 3600_000);
  const lastHour = hist.data ? new Date(hist.data.stamps[0] * 1000) : null;
  const natureLow = hist.data?.latest?.[561]?.low;
  const selItem = sel ? alerts.find((a) => a.item.id === sel)?.item : null;

  return (
    <div className="page">
      <PageHead
        eyebrow={<><span className="dot live" /><span>{cfg.label}</span><span className="dim">de laatste {HOURS} uur, elke 5 minuten ververst</span></>}
        title="Market radar"
        sub="Items op de GE waar nu iets opvallends mee gebeurt."
        right={<button className="btn" onClick={() => setTick((x) => x + 1)}><Icon name="refresh" size={15} /> Nu scannen</button>}
      />

      {updateDay && (
        <a href={wikiHref(updateDay.title)} className="card accent rise row wrap between" style={{ color: 'var(--tx)' }}>
          <span className="row" style={{ gap: 12 }}><Icon name="bell" size={18} style={{ color: 'var(--acc)' }} /><span><b>Update-dag:</b> {updateDay.title.replace(/^Update:/, '')}. Prijzen bewegen vandaag meer dan anders.</span></span>
          <Icon name="arrow" size={16} />
        </a>
      )}

      <section className="grid g4">
        {[
          ['Hoog', count('hoog'), SEV.hoog.c, 'grote sprongen en dumps'],
          ['Middel', count('middel'), SEV.middel.c, 'duidelijk anders dan normaal'],
          ['Laag', count('laag'), SEV.laag.c, 'opvallend, soms een flip'],
          ['Bekeken items', hist.data ? Object.keys(hist.data.latest).length : null, 'var(--tx)', lastHour ? `uur van ${lastHour.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}` : '…'],
        ].map(([l, v, c, s], i) => (
          <div key={l} className="card rise stat" style={delay(i, 0.04, 0.05)}>
            <div className="lbl row" style={{ gap: 8 }}>{i < 3 && <span className="dot" style={{ background: c }} />}{l}</div>
            <div className="val num" style={{ color: c }}>{hist.data ? <CountUp value={v} /> : '–'}</div>
            <div className="small dim">{s}</div>
          </div>
        ))}
      </section>

      <section className="card rise" style={{ padding: 0, animationDelay: '.15s' }}>
        <div className="row wrap between" style={{ padding: 16, gap: 12 }}>
          <div className="row wrap" style={{ gap: 6 }}>
            {['alle', 'hoog', 'middel', 'laag'].map((s) => <button key={s} className={`chip ${sev === s ? 'on' : ''}`} onClick={() => setSev(s)} style={{ textTransform: 'capitalize' }}>{SEV_NAME[s]}</button>)}
            <select className="input" style={{ width: 220, height: 34 }} value={rule} onChange={(e) => setRule(e.target.value)} aria-label="Wat er gebeurt">
              <option value="alle">Alles</option>
              {Object.entries(RULES).map(([k, r]) => <option key={k} value={k}>{r.name}</option>)}
            </select>
          </div>
          <label className="row small muted" style={{ gap: 8 }}>Minstens per uur verhandeld
            <select className="input" style={{ width: 120, height: 34 }} value={minGp} onChange={(e) => setMinGp(Number(e.target.value))}>
              {[1e6, 5e6, 25e6, 100e6].map((v) => <option key={v} value={v}>{short(v)} gp</option>)}
            </select>
          </label>
        </div>
        {hist.loading && !hist.data && <div style={{ padding: 16 }}><span className="small muted">24 uur aan marktdata ophalen…</span><SkelRows n={8} h={52} /></div>}
        {hist.error && <ErrorBox error={hist.error} onRetry={hist.reload} />}
        {hist.data && !visible.length && <Empty icon="check" title="Niets opvallends">De markt is rustig. Verlaag het bedrag per uur om ook kleinere items te zien.</Empty>}
        {!!visible.length && (
          <div className="scroll-x" style={{ maxHeight: 760, overflowY: 'auto' }}>
            <table className="dt">
              <thead><tr><th>Hoe groot</th><th style={{ minWidth: 230 }}>Item</th><th>Wat er gebeurt</th><th className="r">Prijs</th><th className="r">Volume</th><th>Prijs in 24 uur</th><th>Volume in 24 uur</th><th /></tr></thead>
              <tbody>
                {visible.slice(0, 150).map((a, i) => (
                  <tr key={a.key} className="rise" style={{ ...delay(Math.min(i, 20), 0, 0.02), cursor: 'pointer' }} onClick={() => setSel(a.item.id)}>
                    <td><span className="tag" style={{ background: SEV[a.sev].bg, color: SEV[a.sev].c }}>{SEV_NAME[a.sev]}</span></td>
                    <td><div className="row" style={{ gap: 12 }}><ItemIcon item={a.item} /><div className="col" style={{ gap: 1, minWidth: 0 }}><span className="trunc" style={{ fontWeight: 600 }}>{a.item.name}</span><span className="small dim mono">{short(a.med)} naar {short(a.cur)}</span></div></div></td>
                    <td><div className="col" style={{ gap: 1 }}><span style={{ fontWeight: 600, whiteSpace: 'normal', maxWidth: 260 }}>{RULES[a.rule].name}{a.rules.length > 1 && <span className="dim"> + {a.rules.slice(1).map((r) => RULES[r].name.toLowerCase()).join(', ')}</span>}</span></div></td>
                    <td className={`r ${a.dP >= 0 ? 'up' : 'down'}`} style={{ fontWeight: 600 }}>{a.dP >= 0 ? '+' : ''}{pct(a.dP * 100, 1)}</td>
                    <td className="r">{a.vR >= 1 ? `${a.vR.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}×` : nl(a.curV)}</td>
                    <td><Spark values={a.series} w={96} h={28} color={a.dP >= 0 ? 'var(--up)' : 'var(--down)'} /></td>
                    <td><VolBars vols={a.vols} /></td>
                    <td><button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); setAcked((x) => ({ ...x, [a.key]: true })); }} title="Niet meer tonen">Verberg</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card rise" style={{ animationDelay: '.2s' }}>
        <h2 className="h" style={{ marginBottom: 10 }}>Waar tick. op let</h2>
        <div className="grid g3">
          {Object.entries(RULES).map(([k, r]) => (
            <div key={k} className="col" style={{ gap: 3, padding: 12, borderRadius: 12, background: 'var(--bg2)', border: '1px solid var(--line)' }}>
              <span style={{ fontWeight: 600 }}>{r.name}</span>
              <span className="small muted">{r.desc}</span>
            </div>
          ))}
        </div>
        <p className="small dim" style={{ margin: '12px 0 0' }}>tick. vergelijkt het laatste volle uur met de 23 uur ervoor. Kijk altijd zelf naar de grafiek voordat je iets koopt.</p>
      </section>

      <ItemDrawer item={selItem} onClose={() => setSel(null)} natureLow={natureLow} />
    </div>
  );
}
