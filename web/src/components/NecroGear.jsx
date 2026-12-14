// Necromancy-overzicht (RS3): Kili's uitrusting per lijn en tier. Wat je nu hebt, wat de volgende stap is,
// wat die kost (zelf upgraden of kopen) en wat je er nog voor mist: levels, quests, Kili-taken en "zelf gemaakt".
import { useMemo, useState } from 'react';
import { useApp, acctKey } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { href } from '../lib/router.js';
import { nl } from '../lib/format.js';
import { usePriceBook } from '../lib/pricebook.js';
import { rs3Data, gePrice, recipeCost } from '../lib/rs3cost.js';
import { questStatus } from '../lib/wiki.js';
import { necroOverview, missingText, NECRO_LINE_KEYS } from '../lib/rs3necro.js';
import { Gp, SkelRows, ErrorBox, Icon, SkillIcon } from './ui.jsx';
import { AskButton } from './AskClaude.jsx';

const STATUS = { klaar: ['Klaar', 'ok'], maken: ['Kun je maken', 'acc'], controleren: ['Controleer', ''], 'nog-niet': ['Nog niet', 'no'] };

export default function NecroGear() {
  const { rsn, rs3log, update, levels: lv, questMap, player } = useApp();
  const levels = lv || {};
  const key = acctKey('rs3', rsn);
  const log = rs3log?.[key] || {};
  const data = useAsync(() => rs3Data('gear'), []);
  const ach = useAsync(() => rs3Data('ach'), []);
  const book = usePriceBook('rs3');
  const [open, setOpen] = useState(null);

  const edit = (field, fn) => update('rs3log', (all) => {
    const cur = (all || {})[key] || {};
    return { ...(all || {}), [key]: { ...cur, [field]: fn(cur[field] || []) } };
  });
  const toggle = (field, n) => edit(field, (list) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n]));

  // Kili-taken zijn achievements: afgevinkt op de Achievements-pagina, hier, of via WikiSync
  const done = useMemo(() => {
    const s = new Set(log.achDone || []);
    const ids = new Set(player.data?.achIds || []);
    if (ids.size && ach.data) for (const a of ach.data.achievements) if (a.id != null && ids.has(a.id)) s.add(a.n);
    return s;
  }, [log.achDone, player.data, ach.data]);
  const crafted = useMemo(() => new Set(log.necroCrafted || []), [log.necroCrafted]);

  const lines = useMemo(() => {
    if (!data.data || !book.data) return null;
    return necroOverview(data.data, {
      levels,
      questDone: (q) => { const st = questStatus(questMap, q); return st == null ? null : st === 'done'; },
      taskDone: (t) => (done.has(t) ? true : null),
      crafted,
      price: (n) => gePrice(book.data, n),
      cost: (r) => recipeCost(r, book.data),
    });
  }, [data.data, book.data, levels, questMap, done, crafted]);

  const lineAsk = (L) => ({
    pagina: 'gear', titel: `Necromancy: ${L.label}`,
    vragen: [`Wat is mijn beste volgende stap voor mijn ${L.label}-uitrusting (Necromancy)?`, `Is zelf upgraden of kopen goedkoper voor ${L.label} tier ${L.next?.tier ?? ''}?`],
    context: { Lijn: `${L.label} (${L.sub})`, Nu: L.now ? `tier ${L.now.tier}` : 'nog niets', Volgende: L.next ? `tier ${L.next.tier}` : 'alles gehaald' },
    data: L.next ? [
      `Mist: ${L.next.missing.map(missingText).join('; ') || 'niets'}`,
      L.next.upgradeCost != null ? `Zelf upgraden: ~${nl(Math.round(L.next.upgradeCost))} gp aan grondstoffen` : 'Zelf upgraden: kosten onbekend',
      L.next.buyCost != null ? `Kopen op de GE: ~${nl(Math.round(L.next.buyCost))} gp` : 'Kopen: niet (alles) op de GE',
    ] : [],
    tools: ['rs3_necro_gear', 'get_account', 'get_ge_prices'],
  });

  if (data.error) return <ErrorBox error={data.error} onRetry={data.reload} />;
  if (!lines) return <section className="card col" style={{ gap: 8 }}><span className="small dim">Necromancy-uitrusting en recepten laden van de wiki…</span><SkelRows n={5} h={56} /></section>;

  return (
    <div className="col" style={{ gap: 16 }}>
      <section className="card col" style={{ gap: 6 }}>
        <span className="small">Je Necromancy-level: <b>{levels.Necromancy ?? '–'}</b>. Een Necromancy-wapen of -robe kun je pas dragen als je dat stuk <b>één keer zelf gemaakt</b> hebt; tick. kan dat niet zien, dus vink het hieronder aan. Kili-taken tellen mee als je ze op de <a href={href('diaries')}>Achievements-pagina</a> of hier afvinkt.</span>
      </section>
      {NECRO_LINE_KEYS.map((k) => {
        const L = lines[k];
        if (!L.rows.length) return null;
        return (
          <section key={k} className="card col" style={{ gap: 12 }}>
            <div className="row between wrap" style={{ gap: 8 }}>
              <h2 className="h" style={{ fontSize: 16 }}>{L.label} <span className="small dim">{L.sub}</span></h2>
              <span className="row" style={{ gap: 8 }}>
                <span className="tag">{L.now ? `Nu: tier ${L.now.tier}` : 'Nog niets klaar'}</span>
                <AskButton ask={() => lineAsk(L)} title={`Vraag Claude: volgende stap voor ${L.label}`} />
              </span>
            </div>
            {L.next && (
              <div className="tk-necro-next col" style={{ gap: 6 }}>
                <span className="row wrap" style={{ gap: 8 }}><span className="eyebrow acc">Volgende stap</span><b>Tier {L.next.tier}</b><span className={`tag ${STATUS[L.next.status][1]}`}>{STATUS[L.next.status][0]}</span></span>
                {L.next.missing.length > 0 ? (
                  <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                    {L.next.missing.map((m, i) => <li key={i}>{missingText(m)}</li>)}
                  </ul>
                ) : <span className="small up">Alles gehaald: maak de stukken bij {L.next.pieces[0]?.craft?.facility || 'Kili'} en vink ze af.</span>}
                <span className="row wrap small" style={{ gap: 14 }}>
                  <span>Zelf upgraden: {L.next.upgradeCost != null ? <Gp value={Math.round(L.next.upgradeCost)} size={13} /> : <span className="dim">onbekend</span>}</span>
                  <span>Kopen: {L.next.buyCost != null ? <Gp value={Math.round(L.next.buyCost)} size={13} /> : <span className="dim">niet alles op de GE</span>}</span>
                </span>
              </div>
            )}
            {!L.next && <span className="tag ok" style={{ alignSelf: 'flex-start' }}>Hoogste tier gehaald</span>}
            <div className="tk-necro-tiers">
              {L.rows.map((r) => {
                const id = `${k}:${r.tier}`;
                const st = STATUS[r.status];
                return (
                  <div key={r.tier} className={`tk-grow ${open === id ? 'open' : ''}`}>
                    <button type="button" className="tk-grow-main" onClick={() => setOpen(open === id ? null : id)} aria-expanded={open === id}>
                      <span className="num" style={{ flex: 'none', minWidth: 52 }}>tier {r.tier}</span>
                      <span className="col" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                        <span className="small row wrap" style={{ gap: 8 }}>
                          {r.pieces.map((p) => <span key={p.n} className={p.crafted ? 'up' : 'dim'}>{p.crafted ? '✓ ' : ''}{p.piece}</span>)}
                        </span>
                        {(r.tasks.length > 0 || r.quests.length > 0) && <span className="small dim tk-necro-sub">{[...r.quests.map((q) => `quest ${q.n}`), r.tasks.length ? r.tasks.map((t) => t.n).join(' of ') : null].filter(Boolean).join(' · ')}</span>}
                      </span>
                      <span className="col" style={{ alignItems: 'flex-end', gap: 2 }}>
                        <span className={`tag ${st[1]}`}>{st[0]}</span>
                        {r.upgradeCost != null && <span className="small dim">upgrade <Gp value={Math.round(r.upgradeCost)} size={11} plain /></span>}
                      </span>
                      <Icon name="arrow" size={14} className="tk-grow-chev" />
                    </button>
                    {open === id && (
                      <div className="tk-gdetail col">
                        {r.tasks.length > 0 && (
                          <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                            <span className="small dim">Kili-taak:</span>
                            {r.tasks.map((t) => <button key={t.n} type="button" className={`chip ${t.done ? 'on' : ''}`} aria-pressed={!!t.done} onClick={() => toggle('achDone', t.n)}>{t.done ? '✓ ' : ''}{t.n}</button>)}
                          </div>
                        )}
                        {r.quests.map((q) => <span key={q.n} className="small">Quest <a href={href('quests', q.n)}>{q.n}</a>: {q.done ? <span className="up">gedaan</span> : q.done === false ? <span className="down">nog niet</span> : <span className="dim">onbekend</span>}</span>)}
                        {r.pieces.map((p) => (
                          <div key={p.n} className="col" style={{ gap: 3, paddingTop: 6, borderTop: '1px solid var(--line)' }}>
                            <div className="row between wrap" style={{ gap: 8 }}>
                              <a href={href('wiki', p.n)}><b>{p.n}</b></a>
                              <label className="row small" style={{ gap: 6, cursor: 'pointer' }}><input type="checkbox" checked={p.crafted} onChange={() => toggle('necroCrafted', p.n)} /> zelf gemaakt</label>
                            </div>
                            <span className="small row wrap" style={{ gap: 8 }}>
                              <span className="dim">Dragen:</span>
                              {p.wear.map((w) => <span key={w.skill} className={w.have >= w.level ? 'up' : 'down'}><SkillIcon skill={w.skill} size={12} /> {w.level}</span>)}
                              {p.craft && <><span className="dim">Maken:</span>{p.craft.skills.map((w) => <span key={w.skill} className={w.have >= w.level ? 'up' : 'down'}><SkillIcon skill={w.skill} size={12} /> {w.level}</span>)}{p.craft.facility && <span className="dim">· {p.craft.facility}</span>}</>}
                            </span>
                            {p.craft && <span className="small dim">{p.prev ? `${p.prev} + ` : ''}{p.craft.materials.map(([n, q]) => `${q > 1 ? q + '× ' : ''}${n}`).join(' · ')}{p.craft.cost != null ? <> = <Gp value={Math.round(p.craft.cost)} size={11} plain /></> : ''}{p.craft.missingPrices.length ? ` (geen GE-prijs: ${p.craft.missingPrices.slice(0, 3).join(', ')})` : ''}</span>}
                            <span className="small">{p.tradeable ? (p.price != null ? <>GE: <Gp value={p.price} size={12} /></> : <span className="dim">Geen GE-prijs</span>) : <span className="dim">Niet verhandelbaar</span>}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <span className="small dim">Stukken, draag- en maakeisen en recepten van de RuneScape Wiki; prijzen van de GE. Upgrade-kosten tellen de grondstoffen bovenop het vorige stuk. Welke Kili-taak een tier ontgrendelt staat op de wiki-pagina van Kili: tier 20 met Kili Row, 30–60 met Kili's Knowledge I–IV, 70–90 met V–VII (power voor Deathdealer) en The Spirit of War.</span>
    </div>
  );
}
