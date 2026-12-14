// RS3: kosten per XP uit de recepten van de wiki, met GE-prijzen, en de goedkoopste route naar je doel.
import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useAsync } from '../lib/api.js';
import { href } from '../lib/router.js';
import { nl } from '../lib/format.js';
import { usePriceBook } from '../lib/pricebook.js';
import { xpFor, levelFor } from '../lib/xp.js';
import { skillMax } from '../lib/games.js';
import { rs3Data, methodsFor, cheapestPath, usable, SELL_HOURS } from '../lib/rs3cost.js';
import { forgingPlan } from '../lib/rs3smith.js';
import { stepsFromPath } from '../lib/goals.js';
import { AskButton } from './AskClaude.jsx';
import { Icon, Gp, SkelRows, ErrorBox, Toggle, SkillIcon } from './ui.jsx';

// Smithing: forging uit bars volgens de levellingtabellen van de wiki
function Forging({ plan }) {
  return (
    <div className="card col" style={{ background: 'var(--s2)', padding: 14, gap: 10 }}>
      <div className="col" style={{ gap: 2 }}>
        <b>Forging uit bars (levellingtabellen van de wiki)</b>
        <span className="small dim">Per 10 levels het metaal en de upgrade van de wiki. XP per bar = de XP van die levels gedeeld door de bars die de wiki noemt. Bars tegen instant buy; het item tegen de realistische verkoopprijs, of tegen high alch als het te weinig verhandeld wordt (meer dan {SELL_HOURS} uur volume).</span>
      </div>
      {plan.note && <span className="small warn-txt">{plan.note}</span>}
      <div style={{ overflowX: 'auto' }}>
        <table className="dt tk-calc-table">
          <thead><tr><th>Levels</th><th>Maak</th><th className="r">XP/bar</th><th className="r">Bars</th><th className="r">Kosten</th><th className="r">Opbrengst</th><th className="r">Netto</th><th className="r">XP/u (wiki)</th><th className="r">Uren</th></tr></thead>
          <tbody>
            {plan.segments.map((g) => (
              <tr key={g.metal}>
                <td>{g.from}–{g.to}</td>
                <td className="wrap"><a href={href('wiki', g.product || g.bar)} style={{ fontWeight: 600 }}>{g.product || g.metal}</a>{g.items != null && <span className="small dim"> · {nl(g.items)}×</span>}
                  {g.warnings.map((w) => <div key={w} className="small warn-txt">{w}</div>)}</td>
                <td className="r mono">{g.xpPerBar.toLocaleString('nl-NL')}</td>
                <td className="r">{nl(g.bars)} <span className="small dim">{g.bar.replace(/ bar$/, '')}</span></td>
                <td className="r">{g.barCost != null ? <Gp value={Math.round(g.barCost)} size={13} /> : '–'}</td>
                <td className="r">{g.proceeds != null ? <span title={g.valueHow || ''}><Gp value={Math.round(g.proceeds)} size={13} /></span> : <span className="small dim">onbekend</span>}</td>
                <td className={`r ${g.net != null && g.net < 0 ? 'up' : ''}`}>{g.net != null ? <span className="row" style={{ gap: 3, justifyContent: 'flex-end' }}>{g.net < 0 ? '+' : '−'}<Gp value={Math.abs(Math.round(g.net))} size={13} /></span> : '–'}</td>
                <td className="r">{nl(g.xph)}</td>
                <td className="r">{g.hours.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <span className="small dim">Totaal: {nl(plan.bars)} bars, {plan.net == null ? 'kosten of opbrengst nog onbekend (zie hierboven)' : <>{plan.net < 0 ? 'je verdient' : 'kost je'} ongeveer <Gp value={Math.abs(Math.round(plan.net))} size={12} /></>}, zo'n {plan.hours.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} uur. Bron: <a href={href('wiki', 'Pay-to-play Smithing training')}>Pay-to-play Smithing training</a>.</span>
    </div>
  );
}

const perXpTxt = (v) => `${v < 0 ? '+' : v > 0 ? '−' : ''}${Math.abs(v).toLocaleString('nl-NL', { maximumFractionDigits: Math.abs(v) < 10 ? 2 : 1 })} gp/xp`;

export default function XpCost() {
  const { cfg, game, player, update, toast } = useApp();
  const recipes = useAsync(() => rs3Data('recipes'), []);
  const book = usePriceBook('rs3');
  const skillsWith = useMemo(() => {
    const s = new Set();
    for (const r of recipes.data?.recipes || []) for (const [k, , x] of r.sk || []) if (x > 0) s.add(k);
    return cfg.skills.filter((k) => s.has(k));
  }, [recipes.data, cfg.skills]);
  const [skill, setSkill] = useState('Herblore');
  const sk = skillsWith.includes(skill) ? skill : skillsWith[0] || 'Herblore';
  const me = (player.data?.skills || []).find((x) => x.name === sk);
  const cap = skillMax(game, sk);
  const curXp = me?.xp ?? 0;
  const curLvl = me?.level ?? 1;
  const [target, setTarget] = useState('');
  const toLevel = Math.max(curLvl + 1, Math.min(cap, Number(target) || Math.min(cap, 99 > curLvl ? 99 : cap)));
  const [onlyNow, setOnlyNow] = useState(true);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);

  const methods = useMemo(() => (recipes.data && book.data ? methodsFor(recipes.data.recipes, sk, book.data) : null), [recipes.data, book.data, sk]);
  const tooLittle = useMemo(() => { if (!methods) return new Set(); const ok = new Set(usable(methods.filter((m) => m.level <= curLvl))); return new Set(methods.filter((m) => m.level <= curLvl && !ok.has(m))); }, [methods, curLvl]);
  const path = useMemo(() => (methods ? cheapestPath(methods, { fromXp: curXp, fromLevel: Math.max(curLvl, levelFor(curXp, sk, cap)), toLevel, xpFor: (l) => xpFor(l, sk) }) : null), [methods, curXp, curLvl, toLevel, sk, cap]);
  const forging = useMemo(() => (sk === 'Smithing' && recipes.data && book.data ? forgingPlan({ fromXp: curXp, fromLevel: Math.max(curLvl, levelFor(curXp, sk, cap)), toLevel, book: book.data, recipes: recipes.data.recipes, xpFor: (l) => xpFor(l, sk) }) : null), [sk, recipes.data, book.data, curXp, curLvl, toLevel, cap]);
  const list = useMemo(() => {
    if (!methods) return [];
    const ql = q.trim().toLowerCase();
    return methods.filter((m) => (!onlyNow || m.level <= curLvl) && (!ql || m.o.toLowerCase().includes(ql)));
  }, [methods, onlyNow, curLvl, q]);
  const shown = all ? list.slice(0, 200) : list.slice(0, 12);
  const xpNeed = Math.max(0, xpFor(toLevel, sk) - curXp);

  const saveGoal = () => {
    if (!path) return;
    update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'skill', game, skill: sk, level: toLevel, startXp: curXp, createdAt: Date.now(), plan: { gp: Math.round(path.total), steps: path.steps.map((s) => ({ o: s.m.o, from: s.from, to: s.to, actions: s.actions, gp: Math.round(s.gp) })) }, steps: stepsFromPath(sk, path) }]);
    toast(`Doel toegevoegd: ${toLevel} ${sk}, met plan`, 'ok');
  };

  return (
    <section className="card col" style={{ gap: 14, marginBottom: 18 }}>
      <div className="row between wrap" style={{ gap: 10 }}>
        <div className="col" style={{ gap: 2 }}>
          <h2 className="h">Kosten per XP</h2>
          <span className="small muted">Alle recepten van de wiki met live GE-prijzen: wat elke XP je kost (of oplevert), en de goedkoopste route naar je doel.</span>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          <select className="input" value={sk} onChange={(e) => { setSkill(e.target.value); setTarget(''); }} aria-label="Skill" style={{ width: 'auto' }}>
            {skillsWith.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <label className="row" style={{ gap: 6 }}><span className="small dim">naar level</span>
            <input className="input" inputMode="numeric" style={{ width: 74 }} value={target} placeholder={String(toLevel)} onChange={(e) => setTarget(e.target.value.replace(/\D/g, '').slice(0, 3))} aria-label="Doellevel" />
          </label>
        </div>
      </div>
      {recipes.error ? <ErrorBox error={recipes.error} onRetry={recipes.reload} /> : !methods ? <SkelRows n={4} h={44} /> : (
        <>
          <div className="tk-plan card" style={{ background: 'var(--s2)', padding: 14 }}>
            <div className="row between wrap" style={{ gap: 10 }}>
              <span className="row" style={{ gap: 10 }}><SkillIcon skill={sk} size={26} /><span className="col" style={{ gap: 0 }}><b>{curLvl} → {toLevel} {sk}</b><span className="small dim">{nl(xpNeed)} XP nodig</span></span></span>
              <span className="col" style={{ alignItems: 'flex-end', gap: 0 }}>
                <span className="small dim">{path.total <= 0 ? 'Je verdient' : 'Kost je'} ongeveer</span>
                <Gp value={Math.abs(Math.round(path.total))} size={20} />
              </span>
            </div>
            {path.blocked && <span className="small down">Vanaf level {path.blocked} staat er geen methode met GE-grondstoffen in de lijst.</span>}
            {path.excluded > 0 && <span className="small dim">{path.excluded} {path.excluded === 1 ? 'methode doet' : 'methodes doen'} niet mee omdat de GE-prijs van het product onbetrouwbaar is (zie de lijst hieronder).</span>}
            <ol className="tk-steps" style={{ marginTop: 10 }}>
              {path.steps.map((s, i) => (
                <li key={i} className="tk-step">
                  <span className="tk-step-ic" aria-hidden="true"><Icon name="spark" size={13} /></span>
                  <span className="col" style={{ gap: 0, flex: 1, minWidth: 0 }}>
                    <span><b>{s.from}–{s.to}</b> · <a href={href('wiki', s.m.o)}>{s.m.o}</a></span>
                    <span className="small dim">{nl(s.actions)}× · {perXpTxt(s.m.perXp)}{s.m.f ? ` · ${s.m.f}` : ''}</span>
                    {s.m.valueNote && <span className="small warn-txt">Let op: {s.m.valueNote}.</span>}
                  </span>
                  <span className={`small mono row ${s.gp <= 0 ? 'up' : ''}`} style={{ gap: 3 }}>{s.gp <= 0 ? '+' : '−'}<Gp value={Math.abs(Math.round(s.gp))} size={12} /></span>
                </li>
              ))}
            </ol>
            <div className="row" style={{ gap: 8, marginTop: 8 }}>
              <button className="btn sm primary" onClick={saveGoal} disabled={!path.steps.length}><Icon name="target" size={13} /> Als doel opslaan</button>
              <AskButton label="Vraag Claude" title="Vraag Claude: klopt deze route, en is er een betere?" ask={() => ({
                pagina: 'tools', titel: `Kosten per XP: ${sk} ${curLvl}–${toLevel}`,
                vragen: [`Wat is de snelste en de goedkoopste route van ${curLvl} naar ${toLevel} ${sk}?`, `Klopt deze route van tick., en is er een betere?`],
                context: { Skill: sk, 'Huidig level': curLvl, 'Doel-level': toLevel },
                data: [`Route van tick.: ${path.steps.map((st) => `${st.from}-${st.to} ${st.m.o} (${st.actions}x${st.m.valueNote ? ', ' + st.m.valueNote : ''})`).join('; ')}; totaal ${path.total <= 0 ? 'opbrengst' : 'kosten'} ~${Math.round(Math.abs(path.total) / 1000)}K`,
                  ...(forging ? forging.segments.map((g) => `Forging ${g.from}-${g.to}: ${g.bars} ${g.bar}s (${g.xpPerBar} XP per bar), maak ${g.product || '?'}${g.items != null ? ` (${g.items} stuks)` : ''}`) : [])],
                tools: ['rs3_xp_cost', 'get_ge_prices', 'read_wiki_page'],
              })} />
              <span className="small dim">Per level de goedkoopste methode die je op dat level kunt doen.</span>
            </div>
          </div>

          {forging && forging.segments.length > 0 && <Forging plan={forging} />}

          <div className="row between wrap" style={{ gap: 10 }}>
            <input className="input" style={{ maxWidth: 260 }} placeholder="Zoek een methode…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Zoek een methode" />
            <span className="row" style={{ gap: 8 }}><span className="small">Alleen wat ik nu kan</span><Toggle on={onlyNow} onChange={setOnlyNow} label="Alleen wat ik nu kan" /></span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="dt tk-calc-table">
              <thead><tr><th>Methode</th><th className="r">Level</th><th className="r">XP</th><th className="r">Grondstoffen</th><th className="r">Product</th><th className="r">Per XP</th><th className="r">Tot doel</th></tr></thead>
              <tbody>
                {shown.map((m) => (
                  <tr key={m.o + m.level}>
                    <td className="wrap"><a href={href('wiki', m.o)} style={{ fontWeight: 600 }}>{m.o}</a>{tooLittle.has(m) && <span className="tag" style={{ marginLeft: 6 }} title="Zo weinig XP per actie dat de route deze methode overslaat. Vaak een toevallige GE-prijs, geen echte training.">weinig XP</span>}{m.unreliable && <span className="tag no rel-badge" style={{ marginLeft: 6 }} title={`De route slaat deze methode over: ${(m.relWhy || []).join(' · ')}`}>prijs onbetrouwbaar</span>}<div className="small dim">{m.m.map(([n, c]) => `${c > 1 ? c + '× ' : ''}${n}`).join(' · ')}</div></td>
                    <td className={`r ${m.level > curLvl ? 'down' : ''}`}>{m.level}</td>
                    <td className="r">{nl(m.xp)}</td>
                    <td className="r"><Gp value={m.cost} size={13} /></td>
                    <td className="r">{m.sellable ? <Gp value={m.value} size={13} /> : <span className="dim small">niet te koop</span>}</td>
                    <td className={`r mono ${m.perXp < 0 ? 'up' : ''}`}>{perXpTxt(m.perXp)}</td>
                    <td className={`r ${m.net < 0 ? 'up' : ''}`}>{m.level <= toLevel ? <span className="row" style={{ gap: 3, justifyContent: 'flex-end' }}>{m.net < 0 ? '+' : '−'}<Gp value={Math.abs(Math.round(Math.ceil(xpNeed / m.xp) * m.net))} size={13} /></span> : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {list.length > shown.length && <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setAll(true)}>Alle {list.length} methodes</button>}
          {!list.length && <span className="small dim">Geen methodes gevonden.</span>}
          <span className="small dim">Recepten van de RuneScape Wiki, prijzen van de GE. Grondstoffen die je zelf verzamelt tellen tegen GE-prijs. "Per XP" = wat het product opbrengt min de grondstoffen, gedeeld door de XP: groen met + = je verdient eraan, − = het kost je geld. Tijd per uur zit hier niet in: kijk daarvoor bij Skill guides. De route slaat methodes met heel weinig XP per actie over ("weinig XP").</span>
        </>
      )}
    </section>
  );
}
