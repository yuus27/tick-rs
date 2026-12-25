// Titles (RS3): je naam met de titles die je al hebt, en welke quest de volgende oplevert.
import { useBack } from '../lib/scroll.js';
import { useMemo } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { rs3Data } from '../lib/rs3cost.js';
import { questStatus } from '../lib/wiki.js';
import { titleFacts } from '../lib/bossproof.js';
import { useQuestPlan } from '../lib/useQuestPlan.js';
import { sortTitles, titleParts, missText } from '../lib/titles.js';
import { wikiFile } from '../lib/theme.js';
import { href } from '../lib/router.js';
import Wardrobe from '../components/v3/Wardrobe.jsx';
import { isV3 } from '../lib/places.js';
import { nl } from '../lib/format.js';
import { PageHead, Empty, ErrorBox, Skel } from '../components/ui.jsx';

// De echte titelkleur, iets lichter zodat hij op een donkere achtergrond leesbaar blijft
export function Titled({ t, name }) {
  const p = titleParts(t);
  const s = (x) => <span className="ti-c" style={{ '--tc': t.c || 'var(--acc)' }}>{x}</span>;
  return <>{p.before && <>{s(p.before)}{p.gap}</>}{name}{p.after && <>{p.gap}{s(p.after)}</>}</>;
}

export default function Titles() {
  const { game, settings } = useApp();
  return game === 'rs3' && isV3(settings) ? <Wardrobe /> : <Classic />;
}

function Classic() {
  const { game, rsn, questMap, rs3log, update, player } = useApp();
  const on = game === 'rs3';
  const key = acctKey('rs3', rsn);
  const data = useAsync(() => rs3Data('titles'), [on], { enabled: on });
  const { plan, data: quests } = useQuestPlan('zwak', on && !!rsn);
  const synced = !!player.data?.achIds?.length;
  const ach = useAsync(() => rs3Data('ach'), [synced], { enabled: synced });
  const manual = rs3log?.[key]?.titles;
  const [q, setQ] = useBack('Titles.q', '');
  const [src, setSrc] = useBack('Titles.src', 'Quest');
  const s = useMemo(() => (data.data ? sortTitles(data.data.titles, { questStatus: (n) => questStatus(questMap, n), manual: manual || [], proven: titleFacts(data.data.titles, ach.data?.achievements, player.data?.achIds), missing: plan?.missing }) : null), [ach.data, player.data, data.data, questMap, manual, plan]);
  const toggle = (k) => update('rs3log', (all) => { const cur = new Set(all?.[key]?.titles || []); if (cur.has(k)) cur.delete(k); else cur.add(k); return { ...(all || {}), [key]: { ...((all || {})[key] || {}), titles: [...cur] } }; });
  const name = rsn || 'Speler';
  if (!on) return <div className="page"><PageHead title="Titles" /><Empty icon="star" title="Alleen voor RS3">OSRS kent geen titles voor je naam.</Empty></div>;
  if (!s) return <div className="page"><PageHead title="Titles" sub="Welke titles heb je, en welke kun je zo halen?" />{data.error ? <ErrorBox error={data.error} onRetry={data.reload} /> : <Skel h={420} />}</div>;
  const next = s.quests[0];
  const im = next && quests.data?.quests?.find((x) => x.n === next.q)?.im;
  const srcs = ['Alles', ...[...s.list.reduce((m, t) => m.set(t.src, (m.get(t.src) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).filter(([, n]) => n > 4).map(([n]) => n)];
  const find = q.trim().toLowerCase();
  const rows = s.list.filter((t) => (src === 'Alles' || t.src === src) && (!find || `${t.n} ${t.how}`.toLowerCase().includes(find)));
  return (
    <div className="page ti">
      <section className="ti-wall">
        <p>{s.count ? `Je hebt ${s.count} ${s.count === 1 ? 'title' : 'titles'} die tick. kent` : 'tick. kent nog geen titles van jou'}</p>
        {s.own.length > 0 ? <ul>{s.wall.slice(0, 14).map((t) => <li key={t.key}><Titled t={t} name={name} /></li>)}</ul> : <h1><Titled t={next?.ts[0] || { n: 'the Red', c: '#F50202' }} name={name} /></h1>}
        {s.wall.length > 14 && <p>en {s.wall.length - 14} meer</p>}
      </section>

      {next && (
        <section className="ti-next">
          {im && <img src={wikiFile('rs3', im)} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
          <div><p className="muted" style={{ margin: 0 }}>{missText(next)}</p>
            <h2>{next.q}</h2>
            <p style={{ margin: 0 }}>{next.ts.length === 1 ? 'Levert deze title op:' : `Levert ${next.ts.length} titles op:`}</p>
            <ul>{next.ts.map((t) => <li key={t.key}><Titled t={t} name={name} /></li>)}</ul>
            <div className="row"><a className="btn primary" href={href('quests', next.q)}>Bekijk de quest</a></div></div>
        </section>
      )}
      {s.quests.length > 1 && <section className="col" style={{ gap: 10 }}><h2 className="h">Daarna</h2>
        <div className="ti-after">{s.quests.slice(1, 9).map((r) => <a key={r.q} href={href('quests', r.q)}><b>{r.q}</b>{r.ts.slice(0, 4).map((t) => <span key={t.key}><Titled t={t} name={name} /></span>)}<small className="muted">{missText(r)}</small></a>)}</div></section>}

      <section className="col" style={{ gap: 12 }}>
        <h2 className="h">Alle {nl(s.list.length)} titles</h2>
        <div className="row wrap" style={{ gap: 10 }}>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek een title" aria-label="Zoek een title" style={{ width: 230 }} />
          <select className="input" value={src} onChange={(e) => setSrc(e.target.value)} aria-label="Waar komt hij vandaan" style={{ width: 'auto' }}>{srcs.map((x) => <option key={x}>{x}</option>)}</select>
        </div>
        <div className="ti-list">{rows.slice(0, 80).map((t) => (
          <label key={t.key}><input type="checkbox" checked={t.own} disabled={!!t.q && questStatus(questMap, t.q) === 'done'} onChange={() => toggle(t.key)} /><span><b><Titled t={t} name={name} /></b><small className="muted">{t.how || t.src}</small></span></label>
        ))}</div>
        {!rows.length && <p className="muted">Geen title gevonden.</p>}
        <p className="small dim" style={{ margin: 0 }}>{rows.length > 80 ? `Je ziet de eerste 80 van ${nl(rows.length)}; zoek om er meer te vinden. ` : ''}Titles van quests vinkt tick. zelf af. Jagex geeft je andere titles niet door, dus die vink je zelf aan. Bron: RuneScape Wiki.</p>
      </section>
    </div>
  );
}
