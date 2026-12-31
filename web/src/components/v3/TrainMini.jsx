// Klein venster tijdens het trainen: waar je bent, hoelang nog, en een seintje als er iets beters is. Draait los van de rest van tick.
import { setCurGame } from '../../lib/games.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { storeGet, useAsync, playerApi, forgetCache } from '../../lib/api.js';
import { normalizeLevels, acctKey } from '../../lib/store.jsx';
import { useTraining, fmtHours } from '../../lib/training.js';
import { trainNow, useChoice, setChoice, artOf } from '../../lib/trainnow.js';
import { wikiFile } from '../../lib/theme.js';
import { nl, short } from '../../lib/format.js';
import { bigWindow, useMiniSize } from '../../lib/questmini.js';

export default function TrainMini({ skill }) {
  const st = useAsync(() => storeGet('settings'), []);
  const game = st.data?.game === 'osrs' ? 'osrs' : 'rs3', rsn = st.data?.[`${game}Name`] || '', acct = acctKey(game, rsn), t = useTraining(st.data ? game : null), chosen = useChoice(acct, skill);
  setCurGame(game); // dit venster draait los van de rest
  const [tick, setTick] = useState(0);
  const p = useAsync(() => { forgetCache(`/api/${game}/player/`); return playerApi(game, rsn); }, [game, rsn, tick], { enabled: !!rsn });
  const last = useRef(null);
  if (p.data) last.current = p.data;
  const me = useMemo(() => (last.current ? normalizeLevels(game, last.current) : null), [p.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = me?.skills?.find((x) => x.name === skill), box = useMiniSize();
  useEffect(() => { document.title = `tick. ${skill}`; const i = setInterval(() => setTick((n) => n + 1), 2 * 60e3); return () => clearInterval(i); }, [skill]);
  const now = useMemo(() => (t.data && s ? trainNow(t.data.skills?.[skill]?.methods, { skill, level: s.level, xp: s.xp, levels: Object.fromEntries(me.skills.map((x) => [x.name, x.level])), quests: me.quests || null, iron: st.data?.acct?.[game]?.iron ?? me.ironman ?? false, chosen }) : null), [t.data, s, me, skill, chosen, st.data]);
  const m = now?.better || now?.m, art = artOf(skill, m);
  return (
    <div className="qm tm" ref={box}>
      <header><span>{skill}{s ? ` ${s.level}` : ''}</span><button type="button" onClick={() => bigWindow('skills', skill)}>Groot</button>{window.tick?.questMini && <button type="button" onClick={() => window.tick.questClose()}>Sluit</button>}</header>
      {!now ? <p className="qh-n">{!st.loading && !rsn ? 'Stel eerst je RSN in.' : p.error && !me ? 'Je stats zijn even niet bereikbaar. tick. probeert het zo opnieuw.' : 'Je stats worden opgehaald.'}</p> : now.top ? <main><h1>Je bent er al</h1><p className="qh-n">{skill} {s.level} is het hoogste level.</p></main> : <main>
        <div className="tm-top">{art.fig && <img src={wikiFile(game, art.fig)} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}<div><h1 className="m">{now.better ? `Tijd voor ${m.title}` : m.title}</h1>{m.where && m.where !== 'n.v.t.' && <p>{m.where.charAt(0).toUpperCase() + m.where.slice(1)}</p>}</div></div>
        <p className="qh-n">{now.better ? m.how || '' : m.tip || m.how || ''}</p>
        <i className="tm-bar"><i style={{ width: `${Math.max(1, now.prog * 100)}%` }} /></i>
        <p className="qh-n">{now.better ? `Level ${s.level} gehaald` : `Nog ${now.hours != null ? fmtHours(now.hours) : `${nl(now.left)} XP`} tot ${now.to}`}{!now.better && now.rate ? `, ${short(now.rate)} XP per uur` : ''}</p>
      </main>}
      {now?.better && <footer><button type="button" className="btn primary" onClick={() => setChoice(acct, skill, m.id)}>Ik ga erheen</button></footer>}
    </div>
  );
}
