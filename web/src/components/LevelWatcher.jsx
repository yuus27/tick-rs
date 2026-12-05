import { useEffect } from 'react';
import { useApp } from '../lib/store.jsx';
import { skillMax } from '../lib/games.js';
import { wikiFile, skillCapeFile } from '../lib/theme.js';
import { playJingle } from './Music.jsx';
import { recordSnapshot } from '../lib/xptrack.js';
import { mergeLog, kindOf, dropItem } from '../lib/advlog.js';
import { goalTargetXp, goalLabel } from '../lib/xptrack.js';
import { questStatus } from '../lib/wiki.js';
import { href } from '../lib/router.js';
import { acctKey } from '../lib/store.jsx';

// Ziet level-ups tussen twee keer ophalen van je stats en viert ze. Een nieuwe max (99/110/120) krijgt de skillcape.
export default function LevelWatcher() {
  const { player, game, rsn, cfg, toast, settings, update, xphist, advlog, notify, goals, questMap } = useApp();
  const p = player.data;

  // RS3: Adventurer's Log-events bewaren (de API geeft er maar 20), zodat je PvM-log langer wordt
  useEffect(() => {
    if (game !== 'rs3' || !rsn || !p?.activities?.length) return;
    const k = acctKey(game, rsn);
    const before = advlog?.[k];
    const merged = mergeLog(before, p.activities);
    if (!merged) return;
    update('advlog', (all) => { const next = mergeLog(all?.[k], p.activities); return next ? { ...(all || {}), [k]: next } : all; });
    // Nieuwe drops en quests als melding (niet bij de allereerste keer, dan zou alles nieuw zijn)
    if (Array.isArray(before) && before.length) {
      const old = new Set(before.map((e) => `${e.date}|${e.text}`));
      merged.filter((e) => !old.has(`${e.date}|${e.text}`)).slice(0, 6).forEach((e) => {
        const kind = kindOf(e);
        if (kind !== 'drop' && kind !== 'quest') return;
        notify({ key: `log:${k}:${e.date}|${e.text}`, kind, game, title: e.text, text: e.details && e.details !== e.text ? e.details : '', href: kind === 'drop' && dropItem(e) ? href('wiki', dropItem(e)) : kind === 'quest' ? href('quests') : href('pvm') });
      });
    }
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
      notify({ key: `lvl:${game}:${rsn.toLowerCase()}:${name}:${lvl}`, kind: 'level', game, title: max ? `${lvl} ${name}: de max!` : `Level ${lvl} ${name}`, text: lvl - prev[name] > 1 ? `+${lvl - prev[name]} levels` : '', href: href('skills', name) });
    });
    playJingle(game, settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, game, rsn]);

  // Doelen die je net hebt gehaald: datum onthouden (voor Progressie) en melden
  useEffect(() => {
    if (!p?.skills?.length || !rsn || !Array.isArray(goals)) return;
    const owner = acctKey(game, rsn);
    const xpOf = Object.fromEntries(p.skills.map((s) => [s.name, s.xp]));
    const hit = goals.filter((g) => g.game === game && (!g.owner || g.owner === owner) && !g.doneAt && (
      (g.type === 'skill' && xpOf[g.skill] != null && xpOf[g.skill] >= goalTargetXp(g)) ||
      (g.type === 'quest' && questStatus(questMap, g.title) === 'done')));
    if (!hit.length) return;
    const now = Date.now();
    const ids = new Set(hit.map((g) => g.id));
    update('goals', (list) => (list || []).map((g) => (ids.has(g.id) && !g.doneAt ? { ...g, doneAt: now } : g)));
    for (const g of hit) notify({ key: `goal:${g.id}`, kind: 'goal', game, title: `Doel gehaald: ${g.type === 'skill' ? goalLabel(g) : g.title}`, href: href('goals') });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, game, rsn, goals?.length, questMap]);

  return null;
}
