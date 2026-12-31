// Het geheugen van het brein: alles wat tick. van de game weet plus jouw account, in één netwerk. Puur rekenwerk, zonder AI.
import { xpFor, levelFor } from '../xp.js';
import { skillMax, curGame } from '../games.js';
import { questHours } from '../questroute.js';
import { roughHours } from '../brain.js';
import { bossName } from '../bosses.js';
import { bossBoard, nextOf, needsOf } from '../bossboard.js';
import * as Prep from '../bossprep.js';
import { gearState, armourOf } from '../gearstate.js';
import { rankBuys } from '../chain.js';
import { judgeOld } from '../oldprep.js';
import { recipeCost } from '../rs3cost.js';

export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9+]+/g, ' ').trim();
export const plain = (n) => String(n).replace(/ \(miniquest\)$/, '').replace(/^Recipe for Disaster\//, 'Recipe for Disaster: ');
const avg = (x) => (x?.length ? (x[0] + (x[1] ?? x[0])) / 2 : null);

// me.order, me.route en me.next komen van useBrain: dan zegt het gesprek hetzelfde als je Overview, Quest route en Boss ladder
// d: { quests, prep, bosses, gear, recipes, ach, titles, arch, training, dis }, me: { levels, xp, qp, status(naam), goals, owned, cash, list (ladder), methods, gearCfg }
export function buildKnow(d, me, price = () => null) {
  const Q = new Map((d.quests || []).filter((q) => !q.se).map((q) => [q.n, { ...q, xp: q.xp || {}, lv: q.lv || {}, q: q.q || [], qp: q.qp || 0, rqp: q.rqp || 0, h: questHours(q.len) }]));
  const st = { xp: { ...me.xp }, lv: { ...me.levels }, qp: me.qp || 0, done: new Set(), started: new Set() };
  for (const n of Q.keys()) { const s = me.status(n); if (s === 'done') st.done.add(n); else if (s === 'started') st.started.add(n); }
  const met = (r, done = st.done) => !Q.has(r.n) || done.has(r.n) || (r.part && st.started.has(r.n));
  const K = { d, me: { ...me, ...st }, Q, price, met };

  // ---------- hoelang duurt een level: tick.'s eigen trainingsmethodes, en anders een ruwe schatting ----------
  const perLevel = {}, paceOf = (m, l) => { const [a, b = a] = m.xph; return a + (b - a) * Math.min(1, (l - m.from) / Math.max(1, m.to - m.from)); }; // onderaan een methode ga je langzamer dan bovenaan
  const table = (s) => (perLevel[s] ||= (() => {
    const cap = skillMax(curGame(), s), t = [0, 0], ms = (d.training?.skills?.[s]?.methods || []).filter((m) => (m.kind === 'best' || m.kind === 'afk') && m.xph && !(m.req?.quests || []).some((q) => me.status(q) !== 'done'));
    for (let l = 1; l < cap; l++) {
      const m = ms.filter((x) => l >= x.from && l < x.to).sort((a, b) => (b.kind === 'best') - (a.kind === 'best') || avg(b.xph) - avg(a.xph))[0], x = xpFor(l + 1, s) - xpFor(l, s);
      t[l + 1] = t[l] + (m ? x / paceOf(m, l) : roughHours(s, l, l + 1, xpFor(l, s)));
    }
    return t;
  })());
  K.hours = (s, from, to, have) => { const t = table(s), a = Math.max(1, from), b = Math.min(to, t.length - 1); if (b <= a) return 0; const one = xpFor(a + 1, s) - xpFor(a, s), got = have == null || !one ? 0 : Math.max(0, Math.min(1, (have - xpFor(a, s)) / one)); return t[b] - t[a] - (t[a + 1] - t[a]) * got; };
  K.method = (s, l) => { const ms = (d.training?.skills?.[s]?.methods || []).filter((m) => l >= m.from && l < m.to && m.kind !== 'iron'); const free = (m) => !(m.req?.quests || []).some((q) => me.status(q) !== 'done') && !Object.entries(m.req?.skills || {}).some(([x, n]) => (st.lv[x] || 1) < n); return { best: ms.find((m) => m.kind === 'best' && free(m)) || ms.find(free) || null, afk: ms.find((m) => m.kind === 'afk' && free(m)) || null, all: ms.map((m) => ({ ...m, free: free(m) })) }; };

  // ---------- quests ----------
  K.missing = (q) => ({ levels: Object.entries(q.lv).filter(([s, l]) => (K.me.lv[s] || 1) < l), quests: q.q.filter((r) => !met(r, K.me.done)).map((r) => r.n), qp: q.rqp > K.me.qp ? q.rqp : 0 });
  K.can = (q) => { const m = K.missing(q); return !m.levels.length && !m.quests.length && !m.qp; };
  const after = new Map(); for (const q of Q.values()) for (const r of q.q) { if (!after.has(r.n)) after.set(r.n, []); after.get(r.n).push(q.n); }
  K.opens = (n) => { const seen = new Set([n]), todo = [n]; while (todo.length) for (const x of after.get(todo.pop()) || []) if (!K.me.done.has(x) && !seen.has(x)) { seen.add(x); todo.push(x); } seen.delete(n); return [...seen]; };
  K.gain = (n) => { const q = Q.get(n), m = K.me; for (const [s, x] of Object.entries(q.xp)) { m.xp[s] = (m.xp[s] || 0) + x; m.lv[s] = Math.max(m.lv[s] || 1, levelFor(m.xp[s], s, skillMax(curGame(), s))); } m.qp += q.qp; m.done.add(n); };
  K.setLevel = (s, l) => { K.me.lv[s] = Math.max(l, K.me.lv[s] || 1); K.me.xp[s] = Math.max(K.me.xp[s] || 0, xpFor(l, s)); };

  // ---------- gear, per stijl, en bosses: hetzelfde oordeel als de rest van tick. ----------
  const g = d.gear, qd = (q) => me.status(q) === 'done', book = { byName: new Proxy({}, { get: (_, k) => { const p = price(k); return p == null ? undefined : { price: p }; } }) }, cost = (r) => recipeCost(r, book), sg = {}, gs = {};
  const styleGear = (s) => (sg[s] ||= Prep.styleGear(g, s, { levels: me.levels, questDone: qd, price, cost, upkeep: () => null }));
  const judge = (x, prefer = null) => { if (x.b.o) return judgeOld(x, { prep: { bosses: d.prep, reqs: d.reqs }, levels: me.levels, chosen: prefer, owned: me.owned, price, cash: me.cash, iron: !!me.iron }); const p = d.prep?.[x.b.key] || null, o = Prep.styleOptions(x.b, p, me.levels), style = Prep.pickStyle(o, prefer), rec = Prep.recOf(x.b, p), items = g ? styleGear(style) : null, doll = items ? Prep.gearDoll({ items, owned: me.owned, rec, iron: !!me.iron, level: Prep.styleLevel(me.levels, style), style }) : null; return { style, rec, doll, a: Prep.assess({ x, prep: p, levels: me.levels, style, doll: doll || { weaponTier: null, armourTier: null, canWeapon: Prep.styleLevel(me.levels, style), canArmour: me.levels.Defence ?? 1 }, owned: me.owned }) }; };
  const board = bossBoard(me.list || [], judge), next = nextOf(me.list || [], board, (s) => me.xp[s]);
  K.bosses = new Map(Object.entries(board).flatMap(([group, l]) => l.map((y) => { const n = needsOf(y); return [y.x.b.key, { key: y.x.b.key, n: bossName(y.x.b), b: y.x.b, group, a: y.a, style: y.r?.style, doll: y.r?.doll || null, rec: y.r?.rec || {}, prep: d.prep?.[y.x.b.key] || {}, skills: n.skills, quests: [...new Set(n.quests)], gear: n.gear, drops: d.bosses?.[y.x.b.key]?.drops || [], vary: d.bosses?.[y.x.b.key]?.vary || [], unknown: d.bosses?.[y.x.b.key]?.unknown || 0, kills: y.x.kills || 0 }]; })));
  K.next = me.next || next?.x.b.key || null; // zelfde volgende boss als op de rest van tick.
  K.style = ['Necromancy', 'Magic', 'Ranged', 'Melee'].filter((s) => s !== 'Necromancy' || curGame() === 'rs3').map((s) => [s, Prep.styleLevel(me.levels, s)]).sort((a, b) => b[1] - a[1])[0][0];
  K.gear = (style) => (gs[style] ||= g ? gearState({ data: g, book, style: style.toLowerCase(), armour: armourOf(me.gearCfg, style.toLowerCase()), levels: me.levels, questDone: qd, owned: me.owned, wear: me.gearCfg?.wear?.[style.toLowerCase()] || {}, cash: null }) : null);
  K.buys = (style, cash = null) => rankBuys(K.gear(style)?.better || [], style.toLowerCase(), cash);

  // ---------- items: alles wat je kunt kopen, maken, dragen of als drop krijgt ----------
  const I = new Map(), it = (n) => { const k = norm(n); let x = I.get(k); if (!x) I.set(k, x = { n, gear: null, make: [], use: [], drop: [], shop: null, quest: null, dis: null }); return x; };
  for (const x of g?.items || []) it(x.n).gear = x;
  for (const r of d.recipes || []) { it(r.o).make.push(r); for (const [m, q] of r.m || []) { const u = it(m).use; if (u.length < 400) u.push([r, q]); } }
  for (const [n, l] of Object.entries(g?.drops || {})) it(n).drop.push(...l.map((x) => ({ who: x.m, r: x.r })));
  for (const [n, l] of Object.entries(g?.shops || {})) it(n).shop = l;
  for (const [n, l] of Object.entries(g?.quests || {})) it(n).quest = l;
  for (const [k, b] of K.bosses) for (const x of b.drops) { const e = it(x.n); if (!e.drop.some((y) => y.boss === k)) e.drop.push({ who: b.n, boss: k, p: x.p, q: x.q }); }
  for (const [k, b] of K.bosses) if (b.b.o) for (const [n] of b.prep?.log || []) { const e = it(n); if (!e.drop.some((y) => y.boss === k)) e.drop.push({ who: b.n, boss: k, log: true }); } // staat in zijn collection log, de kans is niet bekend
  for (const x of d.dis || []) { const e = it(x.n); e.dis = x; }
  for (const n of d.priced || []) it(n);
  K.items = I;
  K.recipe = (x) => { const l = x.make.map((r) => { const c = r.m.reduce((a, [n, q]) => { const p = price(n); return a == null || p == null ? null : a + p * q; }, 0), p = price(r.o), ok = (r.sk || []).every(([s, n]) => (K.me.lv[s] || 1) >= n); return { r, cost: c == null ? null : c / (r.oq || 1), profit: c == null || p == null ? null : p * 0.98 - c / (r.oq || 1), ok }; }); return l.sort((a, b) => b.ok - a.ok || (b.profit ?? -9e15) - (a.profit ?? -9e15))[0] || null; };
  // Zelfde regel als de Boss ladder: hangt het af van enrage of ontbreken er veel kansen, dan noemt tick. geen gemiddelde
  K.killValue = (b) => (b.b.ev === false || b.unknown > 5 ? 0 : 1) * b.drops.reduce((a, x) => a + (x.p || 0) * (x.q || 1) * (x.n === 'Coins' ? 1 : price(x.n) || 0), 0);

  // ---------- wat vraagt welk level ----------
  K.asks = (s, from, to) => {
    const inn = (l) => l > from && l <= to, seen = new Set();
    const quests = [...Q.values()].filter((q) => !K.me.done.has(q.n) && inn(q.lv[s])), direct = quests.filter((q) => { const m = K.missing(q); return !m.quests.length && !m.qp && m.levels.length === 1; });
    const bosses = [...K.bosses.values()].filter((b) => b.group !== 'done' && b.skills.some((x) => x.skill === s && inn(x.level)));
    const makes = (d.recipes || []).filter((r) => r.sk?.length === 1 && r.sk[0][0] === s && inn(r.sk[0][1]) && !seen.has(r.o) && seen.add(r.o)).map((r) => [r.o, r.sk[0][1]]).sort((a, b) => b[1] - a[1]);
    const wear = (g?.items || []).filter((x) => x.r?.some(([k, l]) => k === s && inn(l)) && x.r.every(([k, l]) => (k === s ? to : K.me.lv[k] || 1) >= l)).map((x) => [x.n, x.t]).sort((a, b) => b[1] - a[1]);
    const ach = (d.ach || []).filter((a) => a.rq?.some(([t, n, l]) => t === 's' && n === s && inn(l)) && a.rq.every(([t, n, l]) => (t === 's' ? (n === s ? to : K.me.lv[n] || 1) >= l : t === 'q' ? me.status(n) === 'done' : t === 'o' ? false : true)));
    return { quests, direct, bosses, makes, wear, ach, n: quests.length + bosses.length + makes.length + wear.length + ach.length };
  };
  return K;
}
