import { useEffect } from 'react';
import { useApp } from '../lib/store.jsx';
import { skillMax } from '../lib/games.js';
import { wikiFile, skillCapeFile } from '../lib/theme.js';
import { playJingle } from './Music.jsx';
import { recordSnapshot } from '../lib/xptrack.js';
import { mergeLog } from '../lib/advlog.js';
import { acctKey } from '../lib/store.jsx';

// Ziet level-ups tussen twee keer ophalen van je stats en viert ze. Een nieuwe max (99/110/120) krijgt de skillcape.
export default function LevelWatcher() {
  const { player, game, rsn, cfg, toast, settings, update, xphist, advlog } = useApp();
  const p = player.data;

  // RS3: Adventurer's Log-events bewaren (de API geeft er maar 20), zodat je PvM-log langer wordt
  useEffect(() => {
    if (game !== 'rs3' || !rsn || !p?.activities?.length) return;
    const k = acctKey(game, rsn);
    if (!mergeLog(advlog?.[k], p.activities)) return;
    update('advlog', (all) => { const next = mergeLog(all?.[k], p.activities); return next ? { ...(all || {}), [k]: next } : all; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, game, rsn]);

  useEffect(() => {
    if (!p?.skills?.length || !rsn) return;
    // Na het wisselen van spel staan heel even nog de stats van het andere spel klaar: die niet vergelijken
    if (!p.skills.every((s) => s.name === 'Overall' || cfg.skills.includes(s.name))) return;
    // XP-geschiedenis voor de XP-tracker bijwerken (alleen als er iets veranderd is)
    if (recordSnapshot(xphist, game, rsn, p.skills, game === 'osrs' ? p.activities : null)) update('xphist', (h) => recordSnapshot(h, game, rsn, p.skills, game === 'osrs' ? p.activities : null) || h);
    const key = `tick.levels.${game}.${rsn.toLowerCase()}`;
    const now = Object.fromEntries(p.skills.filter((s) => s.level != null).map((s) => [s.name, s.level]));
    let prev = null;
    try { prev = JSON.parse(localStorage.getItem(key) || 'null'); } catch { /* geen opslag */ }
    try { localStorage.setItem(key, JSON.stringify(now)); } catch { /* geen opslag */ }
    if (!prev) return;
    const ups = Object.entries(now).filter(([n, l]) => n !== 'Overall' && prev[n] != null && l > prev[n]);
    if (!ups.length) return;
    ups.sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([name, lvl], i) => {
      const max = lvl >= skillMax(game, name);
      setTimeout(() => toast(max ? `${lvl} ${name}!` : `Level ${lvl} ${name}`, {
        kind: 'milestone',
        eyebrow: max ? 'Mijlpaal · skillcape' : 'Level-up',
        sub: max ? 'Je hebt de max gehaald. Gefeliciteerd!' : `${lvl - prev[name] > 1 ? `+${lvl - prev[name]} levels sinds de vorige keer` : 'Mooi gedaan.'}`,
        img: max ? wikiFile(game, skillCapeFile(game, name)) : cfg.skillIcon(name),
      }), i * 900);
    });
    playJingle(game, settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, game, rsn]);

  return null;
}
