// Vooruitkijken: wat valt er op aan jouw account zonder dat je het vraagt? Elk punt is uitgerekend en heeft een vraag die erop doorgaat.
import { skillMax, curGame } from '../games.js';
import { plain } from './know.js';

const hrs = (h) => (h < 0.75 ? `${Math.max(5, Math.round(h * 12) * 5)} minuten` : Math.round(h * 2) === 2 ? '1 uur' : h < 10 ? `${(Math.round(h * 2) / 2).toLocaleString('nl-NL')} uur` : `${Math.round(h)} uur`), gp = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('nl-NL', { maximumFractionDigits: 1 })}M` : `${Math.round(n / 1e3)}K`);
const some = (l, n = 2) => (l.length > n + 1 ? `${l.slice(0, n).join(', ')} en nog ${l.length - n}` : l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l.at(-1)}` : l[0]);

export function spot(K, me, { skills = false } = {}) {
  // Zijn je quests niet te zien (privéprofiel), dan zeg ik dat eerst, en zeg ik niets over quests die je misschien al hebt gedaan
  const blind = me.questsKnown === false, P = K.me, lv = (s) => P.lv[s] || 1, out = [], add = (v, x) => { if (!blind || !/^(quest|gift|neck|lvl)/.test(x.id)) out.push({ v, ...x }); };
  if (blind) out.push({ v: 99, id: 'blind', key: '', t: 'Je quests kan ik niet zien', s: 'Zet je RuneMetrics-profiel op openbaar, dan kloppen mijn antwoorden pas echt', ask: 'Hoe zet ik mijn profiel op openbaar?' });
  // Welke skill houdt het meeste tegen, gerekend naar hoelang hij duurt
  const open = [...K.Q.values()].filter((q) => !P.done.has(q.n)), neck = [];
  for (const s of Object.keys(P.lv)) {
    const c = lv(s), l = [...new Set(open.filter((q) => q.lv[s] > c).map((q) => q.lv[s]))].sort((a, b) => a - b), n = open.filter((q) => q.lv[s] > c).length; if (n) neck.push([n, s]);
    for (const to of [...new Set([...l, ...[...K.bosses.values()].flatMap((b) => (b.group === 'done' ? [] : b.skills.filter((x) => x.skill === s && x.level > c).map((x) => x.level)))])].sort((a, b) => a - b).slice(0, 4)) {
      const h = K.hours(s, c, to, P.xp[s]), a = open.filter((q) => { const m = K.missing(q); return m.levels.length === 1 && m.levels[0][0] === s && m.levels[0][1] <= to && !m.quests.length && !m.qp; }), b = [...K.bosses.values()].filter((x) => x.group !== 'done' && !x.b.team && x.skills.length === 1 && x.skills[0].skill === s && x.skills[0].level <= to && !x.quests.some((q) => !P.done.has(q)) && !x.gear.weapon && !x.gear.armour), n2 = a.length + b.length * 1.6; if (!n2 || h > 12) continue;
      const names = [...b.map((x) => x.n), ...a.map((q) => plain(q.n))]; add(n2 * 9 / Math.max(.4, h) ** .7 + 4, { id: `lvl:${s}`, key: `s:${s}`, t: `${s} ${to} opent ${some(names)}`, s: `Dat is maar ${hrs(h)} trainen vanaf ${c}`, ask: `Wat heb ik aan ${to} ${s}?` });
    }
  }
  neck.sort((a, b) => b[0] - a[0]); if (neck[0]?.[0] > 5) add(14, { id: 'neck', key: `s:${neck[0][1]}`, t: `${neck[0][1]} houdt je het meeste tegen`, s: `${neck[0][0]} quests vragen een hoger level dan jouw ${lv(neck[0][1])}`, ask: `Welke quests geven ${neck[0][1]} XP?` });
  // Eén quest die opvallend veel opent en meteen kan
  const q = open.filter((x) => K.can(x)).map((x) => ({ x, n: K.opens(x.n).length })).sort((a, b) => b.n / (b.x.h + .3) - a.n / (a.x.h + .3))[0]; if (q?.n > 3) add(17, { id: 'quest', key: `q:${q.x.n}`, t: `${plain(q.x.n)} houdt ${q.n} andere quests tegen`, s: `Hij duurt maar ${hrs(q.x.h)} en je kunt meteen beginnen`, ask: `Hoe kom ik bij ${plain(q.x.n)}?` });
  // Quest-XP die je laat liggen in een lage skill
  const gift = open.filter((x) => K.can(x)).flatMap((x) => Object.entries(x.xp).map(([s, v]) => ({ x, s, v, h: K.hours(s, lv(s), Math.min(skillMax(curGame(), s), lv(s) + 1), P.xp[s]) * 0 + v }))).filter((x) => lv(x.s) < 30 && x.v > 800).sort((a, b) => b.v / (P.xp[b.s] + 500) - a.v / (P.xp[a.s] + 500))[0]; if (gift) add(11, { id: 'gift', key: `q:${gift.x.n}`, t: `${plain(gift.x.n)} geeft je gratis ${gift.s} levels`, s: `${gift.v.toLocaleString('nl-NL')} XP, en je staat pas op ${lv(gift.s)}`, ask: `Wat krijg ik voor ${plain(gift.x.n)}?` });
  // Geld dat niets doet terwijl er een upgrade is
  const b = me.cash ? K.buys(K.style, me.cash)[0] : null; if (b?.cost && b.cost <= me.cash / 2) add(15, { id: 'buy', key: `i:${b.it.n}`, t: `Je kunt ${b.it.n} makkelijk betalen`, s: `${b.gain.text} voor ${gp(b.cost)}, en je hebt ${gp(me.cash)}`, ask: `Vertel over ${b.it.n}` });
  const nx = K.bosses.get(K.next); if (nx && nx.group === 'now') add(13, { id: 'boss', key: `b:${nx.key}`, t: `${nx.n} is klaar voor je eerste kill`, s: `Je levels en gear zijn genoeg, met ${nx.style || K.style}`, ask: `Hoe versla ik ${nx.n}?` });
  // Bijna een level, bijna een goal
  const near = Object.keys(P.lv).filter((s) => lv(s) < skillMax(curGame(), s)).map((s) => [s, K.hours(s, lv(s), lv(s) + 1, P.xp[s])]).sort((a, c) => a[1] - c[1]).filter((x) => x[1] < .12 && lv(x[0]) > 9)[0]; if (near) add(7, { id: 'near', key: `s:${near[0]}`, t: `${near[0]} is bijna ${lv(near[0]) + 1}`, s: `Nog ${hrs(near[1])}`, ask: `Hoe train ik ${near[0]}?` });
  for (const g of me.goals || []) if (!g.doneAt && g.type === 'skill' && lv(g.skill) < g.level) { const h = K.hours(g.skill, lv(g.skill), g.level, P.xp[g.skill]); if (h < 3) add(12 - h, { id: `goal:${g.skill}`, key: `s:${g.skill}`, t: `Je goal ${g.skill} ${g.level} is dichtbij`, s: `Nog ongeveer ${hrs(h)}`, ask: `Hoe train ik ${g.skill}?` }); }
  const seen = new Set(); let lvls = 0; return out.sort((a, c) => c.v - a.v).filter((x) => !seen.has(x.id) && !seen.has(x.key) && seen.add(x.id) && seen.add(x.key)).filter((x) => !x.id.startsWith('lvl:') || skills || lvls++ < 2).filter((x) => !skills || x.id.startsWith('lvl:'));
}
