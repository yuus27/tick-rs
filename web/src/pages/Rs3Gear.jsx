// Gear-advisor voor RS3: per slot het beste wat je nu kunt dragen en de volgende stappen,
// met waar je het vandaan haalt (GE, zelf maken, drop, winkel, quest), wat het kost en wat het per uur kost.
import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { href } from '../lib/router.js';
import { nl } from '../lib/format.js';
import { wikiFile } from '../lib/theme.js';
import { usePriceBook } from '../lib/pricebook.js';
import { rs3Data, gePrice, recipeCost, usagePerHour } from '../lib/rs3cost.js';
import { Icon, Gp, SkelRows, ErrorBox, Toggle } from '../components/ui.jsx';
import ShowOnMap from '../components/ShowOnMap.jsx';
import { BONUS_IDX, reqOf, fits, scoreOf } from '../lib/rs3gear.js';
import { questStatus } from '../lib/wiki.js';

export const RS3_STYLES = { melee: 'Melee', ranged: 'Ranged', magic: 'Magic', necromancy: 'Necromancy' };
const ARMOUR = { power: 'Power', tank: 'Tank', hybrid: 'Hybrid' };
export const SOURCES = {
  ge: { label: 'GE', icon: 'coins', color: '#E9B85A' },
  make: { label: 'Zelf maken', icon: 'spark', color: '#5FD3A4' },
  drop: { label: 'Drop', icon: 'sword', color: '#F07A68' },
  shop: { label: 'Winkel', icon: 'bank', color: '#7FCBFF' },
  quest: { label: 'Quest', icon: 'quest', color: '#B9A2FF' },
};
const SLOTS = [
  ['2h', 'Tweehandig'], ['mh', 'Main-hand'], ['ohw', 'Off-hand wapen'], ['oh', 'Schild / defender'],
  ['head', 'Hoofd'], ['torso', 'Body'], ['legs', 'Legs'], ['hands', 'Handen'], ['feet', 'Voeten'], ['back', 'Cape'], ['ring', 'Ring'], ['ammo', 'Munitie'],
];

function Thumb({ name, size = 28 }) {
  const [ok, setOk] = useState(true);
  return (
    <span className="icon-tile" style={{ width: size + 8, height: size + 8 }}>
      {ok ? <img src={wikiFile('rs3', `${name}.png`)} alt="" referrerPolicy="no-referrer" onError={() => setOk(false)} style={{ maxWidth: size, maxHeight: size }} /> : <Icon name="shield" size={14} />}
    </span>
  );
}

function SourceBadges({ src }) {
  return (
    <span className="row wrap" style={{ gap: 4 }}>
      {Object.keys(SOURCES).filter((k) => src[k]).map((k) => <span key={k} className="tk-src" style={{ '--c': SOURCES[k].color }}>{SOURCES[k].label}</span>)}
    </span>
  );
}

// Alle details van één item: waar het vandaan komt en wat het kost
function ItemDetail({ x, levels }) {
  return (
    <div className="tk-gdetail col">
      {x.src.ge && <div className="row between"><span><b>Grand Exchange</b></span><Gp value={x.price} size={14} /></div>}
      {x.make.map((r, i) => {
        const missing = r.sk.filter(([s, l]) => (levels[s] || 1) < l);
        return (
          <div key={i} className="col" style={{ gap: 3 }}>
            <div className="row between wrap" style={{ gap: 6 }}>
              <span><b>Zelf maken</b> · {r.sk.map(([s, l]) => <span key={s} className={(levels[s] || 1) < l ? 'down' : 'up'}>{l} {s} </span>)}{r.f ? <span className="dim">· {r.f}</span> : null}</span>
              {r.cost != null && <span className="row" style={{ gap: 6 }}><span className="small dim">grondstoffen</span><Gp value={r.cost} size={14} /></span>}
            </div>
            <span className="small dim">{r.m.map(([n, q]) => `${q > 1 ? q + '× ' : ''}${n}`).join(' · ')}{r.missing?.length ? ` (niet op de GE: ${r.missing.slice(0, 3).join(', ')})` : ''}</span>
            {missing.length > 0 && <span className="small down">Je mist nog: {missing.map(([s, l]) => `${l} ${s}`).join(', ')}</span>}
          </div>
        );
      })}
      {x.drops.length > 0 && (
        <div className="col" style={{ gap: 3 }}>
          <b>Drop van</b>
          {x.drops.map((d) => (
            <div key={d.m} className="row between" style={{ gap: 8 }}>
              <a href={href('wiki', d.m)}>{d.m}</a>
              <span className="row" style={{ gap: 8 }}>{d.r && <span className="small mono dim">{d.r}</span>}<ShowOnMap page={d.m} label={d.m} className="btn sm ghost">Kaart</ShowOnMap></span>
            </div>
          ))}
        </div>
      )}
      {x.shops.length > 0 && (
        <div className="col" style={{ gap: 3 }}>
          <b>Te koop bij</b>
          {x.shops.map((s) => (
            <div key={s.w} className="row between" style={{ gap: 8 }}>
              <a href={href('wiki', s.w)}>{s.w}</a>
              <span className="small">{/coin/i.test(s.c) ? <Gp value={s.p} size={13} /> : `${nl(s.p)} ${s.c}`}</span>
            </div>
          ))}
        </div>
      )}
      {x.quests.length > 0 && <div><b>Quest-beloning</b> · {x.quests.map((q, i) => <span key={q}>{i ? ', ' : ''}<a href={href('quests', q)}>{q}</a></span>)}</div>}
      {x.upkeep && <div className="row between"><span><b>Gebruikskosten</b> <span className="small dim">({x.upkeep.how}, gemiddeld gevecht)</span></span><span className="row" style={{ gap: 4 }}><Gp value={Math.round(x.upkeep.gp)} size={14} /><span className="small dim">/uur</span></span></div>}
      {x.dg && !x.upkeep && <span className="small dim">Degradeert: {x.dg}</span>}
      <div className="row" style={{ gap: 8 }}><a className="btn sm ghost" href={href('wiki', x.n)}>Op de wiki</a></div>
    </div>
  );
}

function ItemRow({ x, levels, label, open, onToggle }) {
  const ok = x.missing.length === 0;
  return (
    <div className={`tk-grow ${open ? 'open' : ''}`}>
      <button type="button" className="tk-grow-main" onClick={onToggle} aria-expanded={open}>
        <Thumb name={x.n} />
        <span className="col" style={{ gap: 2, flex: 1, minWidth: 0 }}>
          <span className="row" style={{ gap: 8, minWidth: 0 }}>{label && <span className="tag acc">{label}</span>}<b className="ellipsis">{x.n}</b></span>
          <span className="small dim row wrap" style={{ gap: 8 }}>
            <span>tier {x.t}</span>
            {x.d > 0 && <span>{nl(Math.round(x.d))} schade</span>}
            {x.bonus > 0 && <span>+{x.bonus} bonus</span>}
            {x.req.map((r) => <span key={r.skill} className={(levels[r.skill] || 1) < r.level ? 'down' : 'up'}>{r.level} {r.skill}</span>)}
            {x.questsNeeded.map((r) => <span key={r.q} className={r.done ? 'up' : 'down'}>quest: {r.q}</span>)}
          </span>
          <SourceBadges src={x.src} />
        </span>
        <span className="col" style={{ alignItems: 'flex-end', gap: 2 }}>
          {x.cost != null ? <Gp value={x.cost} size={14} /> : <span className="small dim">{x.src.drop ? 'drop' : x.src.quest ? 'quest' : '–'}</span>}
          {x.costHow && <span className="small dim">{x.costHow}</span>}
          {x.upkeep && <span className="small dim">+<Gp value={Math.round(x.upkeep.gp)} size={11} plain />/u</span>}
          {!ok && <span className="small down">nog niet</span>}
        </span>
        <Icon name="arrow" size={14} className="tk-grow-chev" />
      </button>
      {open && <ItemDetail x={x} levels={levels} />}
    </div>
  );
}

export default function Rs3Gear() {
  const { gear, update, levels: lv, questMap } = useApp();
  const levels = lv || {};
  const cfg = gear?.rs3 || {};
  const style = RS3_STYLES[cfg.style] ? cfg.style : 'melee';
  const armour = ARMOUR[cfg.armour] ? cfg.armour : 'power';
  const srcOn = { ge: true, make: true, drop: true, shop: true, quest: true, ...(cfg.src || {}) };
  const canOnly = cfg.canOnly ?? false;
  const set = (patch) => update('gear', (g) => ({ ...(g || {}), rs3: { ...((g || {}).rs3 || {}), ...patch } }));
  const data = useAsync(() => rs3Data('gear'), []);
  const book = usePriceBook('rs3');
  const [open, setOpen] = useState(null);

  // Alle items verrijken met herkomst, kosten en eisen
  const enriched = useMemo(() => {
    if (!data.data || !book.data) return null;
    const d = data.data;
    const inv = levels.Invention || 1;
    return d.items.filter((it) => fits(it, style, armour)).map((it) => {
      const price = it.tr ? gePrice(book.data, it.n) : null;
      const make = (d.make[it.n] || []).map((r) => ({ ...r, ...recipeCost(r, book.data) })).map((r) => ({ ...r, cost: r.missing.length === r.m.length ? null : r.cost / (r.oq || 1) }));
      const drops = d.drops[it.n] || [];
      const shops = d.shops[it.n] || [];
      const quests = d.quests[it.n] || [];
      const src = { ge: price != null, make: make.length > 0, drop: drops.length > 0, shop: shops.length > 0, quest: quests.length > 0 };
      const req = reqOf(it, style);
      const missing = req.filter((r) => (levels[r.skill] || 1) < r.level);
      const questsNeeded = (it.q || []).map((q) => ({ q, done: questStatus(questMap, q) === 'done' }));
      // Goedkoopste manier die je hebt aangezet: GE, munten-winkel of grondstoffen
      const opts = [];
      if (srcOn.ge && price != null) opts.push([price, 'GE']);
      if (srcOn.shop) for (const s of shops) if (/coin/i.test(s.c)) opts.push([s.p, 'winkel']);
      if (srcOn.make) for (const r of make) if (r.cost != null && (!canOnly || r.sk.every(([s, l]) => (levels[s] || 1) >= l))) opts.push([r.cost, 'zelf maken']);
      opts.sort((a, b) => a[0] - b[0]);
      return {
        ...it, price, make, drops, shops, quests, src, req, missing: [...missing, ...questsNeeded.filter((x) => !x.done).map((x) => ({ quest: x.q }))], questsNeeded,
        cost: opts[0]?.[0] ?? null, costHow: opts.length > 1 || (opts[0] && opts[0][1] !== 'GE') ? opts[0]?.[1] : null,
        bonus: it.b?.[BONUS_IDX[style]] || 0,
        upkeep: usagePerHour(d.usage[it.n], book.data, { inv }),
        score: scoreOf(it, style),
      };
    }).filter((x) => Object.keys(SOURCES).some((k) => srcOn[k] && x.src[k]))
      .filter((x) => !canOnly || !x.src.make || x.src.ge || x.src.drop || x.src.shop || x.src.quest || x.make.some((r) => r.sk.every(([s, l]) => (levels[s] || 1) >= l)));
  }, [data.data, book.data, style, armour, JSON.stringify(srcOn), canOnly, levels, questMap]); // eslint-disable-line react-hooks/exhaustive-deps

  // Per slot: het beste dat je nu kunt dragen, en tot drie stappen daarboven
  const plan = useMemo(() => {
    if (!enriched) return null;
    const out = {};
    for (const [slot] of SLOTS) {
      const list = enriched.filter((x) => x.s === slot).sort((a, b) => b.score - a.score);
      if (!list.length) continue;
      const now = list.find((x) => !x.missing.length) || null;
      const ups = [];
      for (const x of [...list].reverse()) {
        if (now && x.score <= now.score) continue;
        if (ups.some((u) => u.t === x.t)) continue; // per tier één stap: de goedkoopste of beste
        const sameTier = list.filter((y) => y.t === x.t && (!now || y.score > now.score));
        const pick = [...sameTier].sort((a, b) => (a.cost ?? 9e15) - (b.cost ?? 9e15) || b.score - a.score)[0];
        ups.push(pick);
        if (ups.length >= 3) break;
      }
      out[slot] = { now, ups, total: list.length };
    }
    return out;
  }, [enriched]);

  const dual = plan?.mh?.now && plan?.ohw?.now ? plan.mh.now.d + plan.ohw.now.d : null;
  const two = plan?.['2h']?.now?.d ?? null;
  const toggleSrc = (k) => set({ src: { ...srcOn, [k]: !srcOn[k] } });
  // Onderhoud van je huidige set per uur (wapen: tweehandig of dual-wield, wat meer schade doet)
  const upkeep = useMemo(() => {
    if (!plan) return null;
    const useTwo = two != null && (dual == null || two >= dual);
    const slots = ['head', 'torso', 'legs', 'hands', 'feet', 'back', 'ring', 'oh', ...(useTwo ? ['2h'] : ['mh', 'ohw'])];
    let gp = 0;
    const parts = [];
    for (const k of slots) { const u = plan[k]?.now?.upkeep; if (u?.gp) { gp += u.gp; parts.push(plan[k].now.n); } }
    return gp > 0 ? { gp, parts } : null;
  }, [plan, dual, two]);

  return (
    <div className="col" style={{ gap: 16 }}>
      <section className="card col" style={{ gap: 12 }}>
        <div className="row between wrap" style={{ gap: 12 }}>
          <div className="seg" role="group" aria-label="Stijl">
            {Object.entries(RS3_STYLES).map(([k, v]) => <button key={k} type="button" className={style === k ? 'on' : ''} onClick={() => set({ style: k })}>{v}</button>)}
          </div>
          <div className="seg" role="group" aria-label="Soort armour">
            {Object.entries(ARMOUR).map(([k, v]) => <button key={k} type="button" className={armour === k ? 'on' : ''} onClick={() => set({ armour: k })}>{v}</button>)}
          </div>
        </div>
        <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
          <span className="small dim" style={{ marginRight: 4 }}>Herkomst:</span>
          {Object.entries(SOURCES).map(([k, s]) => (
            <button key={k} type="button" className={`chip ${srcOn[k] ? 'on' : ''}`} onClick={() => toggleSrc(k)} aria-pressed={srcOn[k]}>{s.label}</button>
          ))}
          <span className="row" style={{ gap: 8, marginLeft: 'auto' }}><span className="small">Zelf maken alleen als ik de levels heb</span><Toggle on={canOnly} onChange={(v) => set({ canOnly: v })} label="Zelf maken alleen als ik de levels heb" /></span>
        </div>
      </section>

      {data.error ? <ErrorBox error={data.error} onRetry={data.reload} /> : !plan ? (
        <section className="card col" style={{ gap: 8 }}><span className="small dim">Uitrusting, drops, recepten en winkels laden van de wiki… (de eerste keer duurt dit even)</span><SkelRows n={6} h={64} /></section>
      ) : (
        <>
          {upkeep && <span className="small">Je huidige set kost ongeveer <Gp value={Math.round(upkeep.gp)} size={13} /> per uur aan onderhoud ({upkeep.parts.join(', ')}).</span>}
          {dual != null && two != null && <span className="small">Dual-wield ({nl(Math.round(dual))} schade) {dual > two ? 'doet meer' : 'doet minder'} dan je beste tweehandige wapen ({nl(Math.round(two))}).</span>}
          <div className="tk-gslots">
            {SLOTS.filter(([k]) => plan[k]).map(([k, label]) => {
              const p = plan[k];
              return (
                <section key={k} className="card col tk-gslot" style={{ gap: 8 }}>
                  <div className="row between"><h2 className="h" style={{ fontSize: 15 }}>{label}</h2><span className="small dim">{p.total} opties</span></div>
                  {p.now ? <ItemRow x={p.now} levels={levels} label="Nu" open={open === k + p.now.n} onToggle={() => setOpen(open === k + p.now.n ? null : k + p.now.n)} /> : <span className="small dim">Nog niets binnen je levels met deze herkomst.</span>}
                  {p.ups.map((x, i) => <ItemRow key={x.n} x={x} levels={levels} label={i === 0 ? 'Volgende' : null} open={open === k + x.n} onToggle={() => setOpen(open === k + x.n ? null : k + x.n)} />)}
                  {!p.ups.length && p.now && <span className="tag ok" style={{ alignSelf: 'flex-start' }}>Beste die er is</span>}
                </section>
              );
            })}
          </div>
          <span className="small dim">Stats, recepten, drops, winkels, quest-beloningen en gebruikskosten van de RuneScape Wiki, prijzen van de GE. "Zelf maken" telt de grondstoffen tegen GE-prijs. Gebruikskosten per uur gaan uit van een gemiddeld gevecht, zoals de wiki rekent. Draag-eisen komen uit de infobox van de wiki (ook als het meer dan één skill is); quest-eisen staan er alleen als de wiki ze vermeldt, en dat doet hij bij RS3-uitrusting zelden.</span>
        </>
      )}
    </div>
  );
}
