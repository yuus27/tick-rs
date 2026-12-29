// Spiekbriefje boven je game: wanneer druk je wat. Leest je scherm niet mee en draait los van de rest van tick.
import { useEffect } from 'react';
import { useAsync, playerApi, storeGet } from '../../lib/api.js';
import { normalizeLevels, acctKey } from '../../lib/store.jsx';
import { useBar } from '../../lib/barcalc.js';
import { cleanKeys, withPress, withSafe, styleSkill, QUESTS, STYLES } from '../../../../server/shared/actionbars.js';
import { bigWindow, useMiniSize } from '../../lib/questmini.js';
import { Icon } from './BarStage.jsx';
import { NOTE, WHEN, whenShort } from '../../lib/barwords.js';

export default function BarMini({ style: raw }) {
  const style = STYLES.includes(raw) ? raw : 'Necromancy', box = useMiniSize();
  const st = useAsync(() => Promise.all([storeGet('settings'), storeGet('bars'), storeGet('rs3log')]), []), rsn = st.data?.[0]?.rs3Name || '';
  const p = useAsync(() => playerApi('rs3', rsn), [rsn], { enabled: !!rsn });
  useEffect(() => { document.title = `tick. ${style}`; const f = () => st.reload?.(); window.addEventListener('focus', f); return () => window.removeEventListener('focus', f); }, [style]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = st.data?.[1]?.[acctKey('rs3', rsn)] || {}, me = p.data ? normalizeLevels('rs3', p.data) : null, lv = (s) => me?.skills?.find((x) => x.name === s)?.level;
  const log = st.data?.[2]?.[acctKey('rs3', rsn)]?.own || [], own = [...(mine.own || []), ...(log.some((n) => /^soulbound lantern/i.test(n)) && !mine.no?.includes('Soulbound lantern') ? ['Soulbound lantern'] : [])], keys = cleanKeys(mine.keys, mine.wasd !== false);
  const ready = !st.loading && !p.loading && !!me, { bar: raw2 } = useBar(style, { level: lv(styleSkill(style)) || 1, lv: { Constitution: lv('Constitution') || 10, Defence: lv('Defence') || 1 }, own, no: mine.no || [], group: !!mine.group, special: mine.special?.[style] || null, weapon: mine.saw?.weapons?.[style] || null, pin: mine.pin?.[style] || [], shield: !!mine.shield, hands: mine.hands || mine.saw?.hands || '2h', quests: Object.fromEntries(QUESTS.map((q) => [q, mine.saw?.lack?.includes(q) ? false : null])) }, ready);
  const bar = withSafe(withPress(raw2, mine.pin?.[style]?.length ? null : mine.count?.[style] ?? null), mine.safe || []);
  return (
    <div className="qm abm" ref={box}>
      <header><span>{style}{mine.group ? ', AoE' : ''}</span><button type="button" onClick={() => bigWindow('bars', '')}>Groot</button>{window.tick?.questMini && <button type="button" onClick={() => window.tick.questClose()}>Sluit</button>}</header>
      {!ready && !st.loading && !p.loading ? <p className="qh-n">Stel je RSN in, dan ziet tick. je level.</p> : !bar ? <p className="qh-n">Je bar wordt klaargezet.</p> : !bar.keys.length && !bar.safe.length ? <p className="qh-n">Revolution doet alles. Je hoeft niets te drukken.</p> : <ul>{bar.keys.map((k) => <li key={k.role}><Icon n={k.name} own={own} /><kbd>{keys[k.role]}</kbd><span><b>{k.label}</b>{whenShort(k, bar, own.includes('Soulbound lantern') ? 5 : 3)}</span></li>)}{bar.safe.map((k) => <li key={k.role}><Icon n={k.name} /><kbd>{keys[k.role]}</kbd><span><b>{k.name.replace(' (ability)', '')}</b>{WHEN[k.name] || NOTE[k.name]}</span></li>)}</ul>}
    </div>
  );
}
