import { useEffect, useMemo, useState } from 'react';
import { useApp } from './store.jsx';
import { useAsync } from './api.js';
import { playerQuestPoints, parsePage, toDoc, extractQuestDetails, resolveTitle, questStatus, stripTags, optimalRoute, questList } from './wiki.js';
import { useAskClaude } from './askClaude.js';
import { normTitle } from './format.js';
import { questStarts } from './map.js';
import { isV3 } from './places.js';
import { rs3Data } from './rs3cost.js';

// Alles over één quest: eisen, voorwaarden, status, doelen en de vraag aan je AI
export function useQuest(title) {
  const { game, cfg, levels, player, update, goals, toast, pushHistory, questMap, manualQuests, setQuest, settings } = useApp();
  const v3 = isV3(settings);
  const starts = useAsync(() => questStarts(game), [game], { enabled: v3 });
  const pq = questMap;
  const shots = useAsync(() => rs3Data('quests'), [game], { enabled: v3 && game === 'rs3' });
  const row = (shots.data?.quests || []).find((q) => q.n.toLowerCase() === String(title).toLowerCase()) || null;
  const gone = (shots.data?.gone || []).some((n) => n.toLowerCase() === String(title).toLowerCase());

  const page = useAsync(async () => {
    const p = await parsePage(game, title);
    const quick = await resolveTitle(game, [`${p.title}/Quick guide`]).catch(() => null);
    return { p, quick };
  }, [game, title]);

  const [tab, setTab] = useState(null);
  const quickPage = useAsync(() => parsePage(game, page.data.quick.title), [game, page.data?.quick?.title], { enabled: !!page.data?.quick && tab !== 'full' && !(v3 && game === 'rs3') });

  const list = useAsync(() => questList(game), [game]);
  const route = useAsync(() => optimalRoute(game, (list.data || []).map((q) => q.title)), [game, list.data?.length], { enabled: !!list.data?.length });

  const view = useMemo(() => {
    if (!page.data) return null;
    const root = toDoc(game, page.data.p.text);
    const d = extractQuestDetails(root, cfg.skills);
    return { d, html: root.innerHTML, title: page.data.p.title, display: stripTags(page.data.p.displaytitle || page.data.p.title) };
  }, [page.data, game, cfg]);

  const quickHtml = useMemo(() => {
    if (!quickPage.data) return null;
    const root = toDoc(game, quickPage.data.text);
    extractQuestDetails(root, cfg.skills);
    return root.innerHTML;
  }, [quickPage.data, game, cfg]);

  useEffect(() => { setTab(null); }, [title]);
  useEffect(() => { if (view?.title) pushHistory({ title: view.title, game, kind: 'quest' }); /* eslint-disable-next-line */ }, [view?.title, game]);

  const start = v3 && view ? (starts.data?.quests || []).find((q) => normTitle(q.title) === normTitle(view.title)) : null;

  const activeTab = tab || (page.data?.quick ? 'quick' : 'full');
  const hasLevels = Object.keys(levels).length > 0;
  const skills = (view?.d?.skills || []).map((s) => ({ ...s, mine: levels[s.skill], ok: hasLevels ? (levels[s.skill] ?? 1) >= s.level : null }));
  const missing = skills.filter((s) => s.ok === false);
  const questSet = useMemo(() => new Set((list.data || []).map((q) => normTitle(q.title))), [list.data]);
  const isQuest = (t) => questSet.has(normTitle(t)) || questSet.has(normTitle(t.split('/')[0]));
  // Quest-links in de requirements; ook miniquests die WikiSync kent (bv. Alfred Grimhand's Barcrawl)
  const prereqs = [...new Set((view?.d?.questLinks || []).filter((t) => normTitle(t) !== normTitle(view?.title || '') && (isQuest(t) || (!manualQuests && questStatus(pq, t) != null))))];
  const partialSet = new Set((view?.d?.questPartial || []).map(normTitle));
  const knownQuest = (t) => questStatus(pq, t) || (manualQuests ? 'none' : null);
  const prereqMet = (t) => { const s = knownQuest(t); return partialSet.has(normTitle(t)) ? s === 'done' || s === 'started' : s === 'done'; };
  const prereqOpen = prereqs.filter((t) => knownQuest(t) && !prereqMet(t));
  const myStatus = questStatus(pq, view?.title || title);
  // QP-eis meetellen (bv. Dragon Slayer I: 32 QP)
  const needQp = view?.d?.questPoints || 0;
  const myQp = useMemo(() => playerQuestPoints(player, list.data, pq), [player.data, list.data, pq]);
  const qpKnown = needQp > 0 && (list.data?.length > 0) && (hasLevels || !manualQuests || Object.keys(pq).length > 0);
  const qpOk = qpKnown ? myQp >= needQp : null;
  const total = skills.length + prereqs.filter((t) => knownQuest(t)).length + (qpKnown ? 1 : 0);
  const met = skills.filter((s) => s.ok).length + prereqs.filter((t) => prereqMet(t)).length + (qpOk ? 1 : 0);
  const readiness = total ? met / total : hasLevels ? 1 : 0;

  const ridx = (route.data || []).findIndex((t) => normTitle(t) === normTitle(view?.title || title));
  const prev = ridx > 0 ? route.data[ridx - 1] : null;
  const next = ridx >= 0 && ridx < (route.data?.length || 0) - 1 ? route.data[ridx + 1] : null;

  const inGoals = (goals || []).some((g) => g.type === 'quest' && g.game === game && g.title === view?.title);
  const addGoal = () => {
    if (inGoals) return;
    update('goals', (g) => [...(g || []), { id: Date.now().toString(36), type: 'quest', game, title: view.title, skills: (view.d?.skills || []).map((s) => ({ skill: s.skill, level: s.level })), createdAt: Date.now() }]);
    toast(`${view.title} toegevoegd aan je doelen`, 'ok');
  };

  const ask = () => {
    const q = view?.title || title;
    return {
      pagina: 'quests', titel: `Quest ${q}`,
      vragen: [`Wat heb ik nodig voor ${q} en hoe pak ik deze quest aan?`, `Wat mis ik nog voor ${q}, en wat is de snelste manier om dat te halen?`],
      context: { Game: cfg.short, Quest: q, Status: myStatus || 'niet begonnen', 'Mist levels': missing.map((x) => `${x.skill} ${x.level}`), 'Open voorwaarden': prereqOpen },
      data: [
        skills.length ? `Skill-eisen: ${skills.map((x) => `${x.skill} ${x.level} (ik: ${x.mine ?? '?'})`).join(', ')}` : null,
        prereqs.length ? `Quest-voorwaarden: ${prereqs.map((t) => `${t} (${prereqMet(t) ? 'klaar' : knownQuest(t) ? 'nog niet' : 'onbekend'})`).join(', ')}` : null,
        needQp ? `Quest points nodig: ${needQp} (ik: ${myQp ?? '?'})` : null,
      ].filter(Boolean),
      tools: ['read_wiki_page', 'list_quests'],
    };
  };
  useAskClaude(ask);


  return { v3, game, cfg, levels, player, toast, pq, manualQuests, setQuest, row, gone, quests: shots.data?.quests || [], page, tab, setTab, quickPage, quickHtml, view, start, activeTab, hasLevels, skills, missing, isQuest, prereqs, knownQuest, prereqMet, prereqOpen, myStatus, needQp, myQp, qpKnown, qpOk, total, readiness, ridx, prev, next, inGoals, addGoal, ask };
}
