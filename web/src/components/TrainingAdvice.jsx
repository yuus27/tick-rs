import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { useTraining, advise, activeTemp, recentLog, KIND, EFFORT, fmtXph, fmtHours, reportUrl } from '../lib/training.js';
import { short } from '../lib/format.js';
import { href, wikiHref } from '../lib/router.js';
import { Icon, Skel, Empty, ErrorBox, delay } from './ui.jsx';

const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const date = (d) => { const x = new Date(d); return Number.isNaN(+x) ? d : `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`; };
const GP = { profit: ['Profit', 'ok'], cost: ['Kost GP', 'warn'], none: ['Geen kosten', ''] };

function Missing({ list }) {
  const hard = list.filter((x) => !x.unknown);
  const unknown = list.filter((x) => x.unknown);
  if (!list.length) return null;
  return (
    <div className="col tr-miss" style={{ gap: 4 }}>
      {hard.length > 0 && (
        <span className="small"><Icon name="lock" size={13} style={{ verticalAlign: '-2px' }} /> Je mist nog: {hard.map((x, i) => (
          <span key={i}>{i ? ', ' : ''}{x.type === 'quest'
            ? <a href={href('quests', x.quest)}>{x.quest}{x.partial ? ' (deels)' : ''}</a>
            : <a href={href('skills', x.skill)}>{x.need} {x.skill}</a>}</span>
        ))}</span>
      )}
      {unknown.some((x) => x.type === 'quest') && <span className="small dim">Nodig: {unknown.filter((x) => x.type === 'quest').map((x) => `${x.quest}${x.partial ? ' (deels)' : ''}`).join(', ')}. tick. kent je quest-status hiervoor niet.</span>}
      {unknown.some((x) => x.type === 'skill') && <span className="small dim">Nodig: {unknown.filter((x) => x.type === 'skill').map((x) => `${x.need} ${x.skill}`).join(', ')}. tick. kent je levels hiervoor niet.</span>}
    </div>
  );
}

function Facts({ m }) {
  const gp = GP[m.gp?.type || 'none'];
  return (
    <div className="row wrap" style={{ gap: 6 }}>
      <span className="tag">Level {m.from}–{m.to}</span>
      {m.xph && <span className="tag acc"><Icon name="spark" size={12} /> {fmtXph(m.xph, short)} XP/u</span>}
      <span className="tag"><Icon name={m.effort === 'afk' ? 'clock' : 'bolt'} size={12} /> {EFFORT[m.effort]}</span>
      {m.gp && <span className={`tag ${gp[1]}`} title={m.gp.note || undefined}><Icon name="coins" size={12} /> {gp[0]}{m.gp.note ? ` · ${m.gp.note}` : ''}</span>}
    </div>
  );
}

function Sources({ m }) {
  if (!m.src?.length) return null;
  return (
    <span className="small dim">Bron: {m.src.map((s, i) => <span key={i}>{i ? ', ' : ''}{s.wiki ? <a href={wikiHref(s.wiki)}>{s.wiki}</a> : s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.label || s.url}</a> : s.label}</span>)}</span>
  );
}

function Report({ game, skill, m, level }) {
  const { toast } = useApp();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  if (!open) {
    return <button type="button" className="btn sm ghost" onClick={() => setOpen(true)}><Icon name="flag" size={14} /> Klopt niet meer?</button>;
  }
  const url = reportUrl({ game, skill, m, level, text });
  const copy = () => {
    const t = `${skill} (${game.toUpperCase()}, level ${level}): ${m ? `"${m.title}" ` : ''}klopt niet meer. ${text}`.trim();
    navigator.clipboard?.writeText(t).then(() => toast('Gekopieerd: plak het in Discord', 'ok'), () => toast('Kopiëren lukte niet', 'warn'));
  };
  return (
    <div className="card col tr-report" style={{ gap: 10 }}>
      <span style={{ fontWeight: 600 }}>Wat klopt er niet, of wat doe jij nu?</span>
      <textarea className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Bijvoorbeeld: iedereen doet nu X in Y, dat geeft rond 1M XP per uur" aria-label="Je melding" />
      <div className="row wrap" style={{ gap: 8 }}>
        <a className="btn sm primary" href={url} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => setOpen(false), 300)}><Icon name="arrow" size={14} /> Melden via GitHub</a>
        <button type="button" className="btn sm" onClick={copy}><Icon name="copy" size={14} /> Kopiëren</button>
        <button type="button" className="btn sm ghost" onClick={() => setOpen(false)}>Annuleren</button>
      </div>
      <span className="small dim">De wekelijkse meta-scout leest meldingen mee en stelt een correctie voor.</span>
    </div>
  );
}

export default function TrainingAdvice({ skill, level, xp, onFallback }) {
  const { game, player, questMap, settings } = useApp();
  const t = useTraining(game);
  const levels = useMemo(() => Object.fromEntries((player.data?.skills || []).map((s) => [s.name, s.level])), [player.data]);
  const iron = settings.acct?.[game]?.iron ?? player.data?.ironman ?? false;
  const a = useMemo(() => (t.data ? advise(t.data, { game, skill, level, xp, levels, quests: questMap, iron }) : null), [t.data, game, skill, level, xp, levels, questMap, iron]);

  if (t.loading) return <div className="col" style={{ gap: 12 }}><Skel h={160} /><div className="grid g3"><Skel h={110} /><Skel h={110} /><Skel h={110} /></div></div>;
  if (t.error && !t.data) return <ErrorBox error={t.error} onRetry={t.reload} />;
  if (!a) {
    return (
      <Empty icon="spark" title="Nog geen tick.-advies voor deze skill" action={onFallback && <button className="btn sm" onClick={onFallback}>Bekijk de wiki-route</button>}>
        Voor {skill} staat er nog geen eigen advies klaar. De wiki-route werkt wel.
      </Empty>
    );
  }
  const { main, blocked, picks, next, s } = a;
  const temp = activeTemp(s);
  const log = recentLog(s);

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="row wrap between" style={{ gap: 10 }}>
        <span className="small muted">Voor level {a.level}, op basis van je levels, quests{iron ? ' en ironman-status' : ''}.</span>
        <span className="row" style={{ gap: 8 }}>
          <span className={`tag ${s.status === 'geverifieerd' && !a.stale ? 'ok' : 'warn'}`} title={a.stale ? 'Al langer dan 2 maanden niet nagekeken' : undefined}>
            <Icon name={s.status === 'geverifieerd' && !a.stale ? 'check' : 'info'} size={12} /> {a.stale ? 'Wordt nagekeken' : s.status === 'geverifieerd' ? 'Gecheckt' : 'Te controleren'}
          </span>
          <span className="small dim">{date(s.checked)}</span>
        </span>
      </div>

      {main && (
        <section className="card accent tr-main rise">
          <span className="tr-kind"><Icon name={KIND[main.kind]?.icon || 'star'} size={13} /> {blocked ? 'Beste wat je nu kunt' : 'Best choice for you now'}</span>
          <h2 className="tr-title">{main.title}</h2>
          <span className="row small muted" style={{ gap: 6 }}><Icon name="map" size={14} /> {main.where}</span>
          <p className="tr-why">{main.why}</p>
          <Facts m={main} />
          <Missing list={main.missing} />
          {a.hours != null && a.target && (
            <span className="tr-eta"><Icon name="clock" size={15} /> Met deze methode ben je in ongeveer <b>{fmtHours(a.hours)}</b> level {a.target}.</span>
          )}
          <Sources m={main} />
        </section>
      )}

      {blocked && (
        <section className="card tr-goal rise" style={{ animationDelay: '.05s' }}>
          <span className="tr-kind"><Icon name="target" size={13} /> Speel dit vrij</span>
          <div className="row wrap between" style={{ gap: 10, alignItems: 'baseline' }}>
            <b>{blocked.title}</b>
            {blocked.xph && <span className="tag acc">{fmtXph(blocked.xph, short)} XP/u</span>}
          </div>
          <span className="small muted">Dit is de snelste plek voor jouw level. {blocked.why.split('. ')[0]}.</span>
          <Missing list={blocked.missing} />
        </section>
      )}

      {temp.map((x, i) => (
        <section key={`${x.title}-${i}`} className="card tr-temp rise">
          <span className="tr-kind"><Icon name="clock" size={13} /> Tijdelijk · tot {date(x.until)}</span>
          <b>{x.title}</b>
          <span className="small">{x.note}</span>
          <Sources m={x} />
        </section>
      ))}

      {picks.length > 0 && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))', gap: 12 }}>
          {picks.map((p, i) => (
            <section key={p.kind + p.m.id} className="card col tr-pick rise" style={{ ...delay(i, 0.08, 0.04), gap: 8 }}>
              <span className="tr-kind"><Icon name={KIND[p.kind].icon} size={13} /> {KIND[p.kind].label}</span>
              <b>{p.m.title}</b>
              <span className="small muted">{p.m.where}</span>
              <span className="small tr-clamp">{p.m.why}</span>
              <div className="row wrap" style={{ gap: 6 }}>
                {p.m.xph && <span className="tag acc">{fmtXph(p.m.xph, short)} XP/u</span>}
                <span className="tag">{EFFORT[p.m.effort]}</span>
              </div>
              <Missing list={p.m.missing} />
              {p.others.length > 0 && <span className="small dim">Ook: {p.others.map((o) => o.title).join(', ')}</span>}
            </section>
          ))}
        </div>
      )}

      {next.length > 0 && (
        <section className="col" style={{ gap: 8 }}>
          <span className="nav-title" style={{ padding: 0 }}>Daarna</span>
          <div className="col tr-next">
            {next.map((m) => (
              <div key={m.id} className="row tr-step" style={{ gap: 12 }}>
                <span className="tr-lvl">{m.from}</span>
                <div className="col grow" style={{ gap: 2, minWidth: 0 }}>
                  <span style={{ fontWeight: 600 }}>{m.title}</span>
                  <span className="small muted trunc">{m.where}</span>
                </div>
                {m.xph && <span className="small mono acc" style={{ whiteSpace: 'nowrap' }}>{fmtXph(m.xph, short)}/u</span>}
                {m.missing.some((x) => !x.unknown) && <Icon name="lock" size={14} style={{ color: 'var(--dim)' }} title="Je mist nog iets" />}
              </div>
            ))}
          </div>
        </section>
      )}

      {s.notes && <div className="card tr-note small"><Icon name="info" size={14} style={{ verticalAlign: '-2px' }} /> {s.notes}</div>}

      {log.length > 0 && (
        <div className="col tr-log small" style={{ gap: 4 }}>
          {log.map((l, i) => <span key={i}><b>Aangepast {date(l.date)}:</b> {l.text}</span>)}
        </div>
      )}

      <div className="row wrap between" style={{ gap: 10 }}>
        <span className="small dim">tick.-advies {t.data.source === 'remote' ? `· bijgewerkt via GitHub (${date(t.data.updated)})` : t.data.source === 'cache' ? '· laatst opgehaalde versie' : '· versie van de app'}. XP per uur is zonder boosts.</span>
        <Report game={game} skill={skill} m={main} level={a.level} />
      </div>
    </div>
  );
}
