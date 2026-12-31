// "Zet als goal" voor een boss: een plan met de levels, quests en gear die je nog mist
import { curGame } from './games.js';
import { useApp } from './store.jsx';
import { bossName } from './bosses.js';

export function useBossGoal() {
  const { update, toast, goals } = useApp();
  return (x, a = null) => {
    const title = `Versla ${bossName(x.b)}`;
    if ((goals || []).some((g) => g.game === curGame() && g.type === 'plan' && g.title === title)) { toast('Dit goal staat al bij je Goals', 'info'); return; }
    const id = Date.now().toString(36);
    const steps = [...x.skills.map((r) => ({ skill: r.s, level: r.l, text: `${r.s} ${r.l}` })), ...x.quests.map((q) => ({ text: `Quest: ${q.q}`, done: q.ok === true })), ...(x.b.need ? [{ text: x.b.need }] : []), ...(a ? [...a.no, ...a.soft] : []).filter((c) => !c.hard && c.id !== 'combat').map((c) => (c.skill && !x.skills.some((k) => k.s === c.skill && k.l >= c.need) ? { skill: c.skill, level: c.need, text: `${c.skill} ${c.need}` } : c.gear ? { text: `${c.id === 'weapon' ? 'Weapon' : 'Armour'} van tier ${c.need}` } : null)).filter(Boolean), { text: `${title}, één keer` }].map((s, i) => ({ id: `${id}${i}`, ...s }));
    update('goals', (g) => [...(g || []), { id, type: 'plan', game: curGame(), title, steps, createdAt: Date.now()}]);
    toast(`${title} staat bij je Goals`, 'ok');
  };
}
