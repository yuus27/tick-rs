// Nadenken: speelt duizenden volgordes van quests en training na op jouw account en houdt de snelste.
import { xpFor, levelFor } from '../xp.js';
import { skillMax, curGame } from '../games.js';

export function thinker(K) {
  const { Q, me } = K, ok = (r, done) => K.met(r, done), roughHours = K.hours;
  const closure = (names) => { const out = new Set(), go = (n) => { const q = Q.get(n); if (!q || out.has(n) || me.done.has(n)) return; out.add(n); q.q.forEach((r) => ok(r, me.done) || go(r.n)); }; names.forEach(go); return out; };
  const gain = (st, q) => { for (const [s, x] of Object.entries(q.xp)) { st.xp[s] = (st.xp[s] || 0) + x; st.lv[s] = Math.max(st.lv[s] || 1, levelFor(st.xp[s], s, skillMax(curGame(), s))); } st.qp += q.qp; st.done.add(q.n); };
  const train = (st, s, l, why, steps) => { const h = roughHours(s, st.lv[s] || 1, l, st.xp[s]), from = st.lv[s] || 1, last = steps.findLast((x) => x.t === 'skill' && x.s === s); st.xp[s] = Math.max(st.xp[s] || 0, xpFor(l, s)); st.lv[s] = l; if (last && steps.at(-1) === last) { last.to = l; last.h += h; } else steps.push({ t: 'skill', s, from, to: l, h, why }); return h; };
  // Speelt één volgorde helemaal na: XP van een quest telt mee voor wat erna komt
  function play(goal, need, w, extra) {
    const st = { xp: { ...me.xp }, lv: { ...me.lv }, qp: me.qp, done: new Set(me.done) }, left = new Set(need), steps = []; let hours = 0;
    const wants = () => { const m = {}; for (const [s, l] of Object.entries(goal.levels || {})) if ((st.lv[s] || 1) < l) m[s] = Math.max(m[s] || 0, l); for (const n of left) for (const [s, l] of Object.entries(Q.get(n).lv)) if ((st.lv[s] || 1) < l) m[s] = Math.max(m[s] || 0, l); return m; };
    const doQ = (q, x) => { gain(st, q); hours += q.h; steps.push({ t: 'quest', n: q.n, h: q.h, extra: x }); };
    let ex = extra.slice(), guard = 0;
    for (;;) {
      if (guard++ > 900) return null;
      if (ex.length) { // quests die niet hoeven, maar training schelen
        const m = wants(); let hit = false;
        ex = ex.filter((n) => { const q = Q.get(n); if (hit || left.has(n) || st.done.has(n)) return !st.done.has(n) && !left.has(n); if (!q.q.every((r) => ok(r, st.done)) || q.rqp > st.qp || Object.entries(q.lv).some(([s, l]) => (st.lv[s] || 1) < l)) return true; if (!Object.keys(q.xp).some((s) => m[s])) return true; doQ(q, true); hit = true; return false; });
        if (hit) continue;
      }
      if (!left.size) break;
      let best = null, bv = 1e9;
      for (const n of left) { const q = Q.get(n); if (!q.q.every((r) => ok(r, st.done))) continue; let h = 0; for (const [s, l] of Object.entries(q.lv)) if ((st.lv[s] || 1) < l) h += roughHours(s, st.lv[s] || 1, l, st.xp[s]); const v = h + (w[n] || 0) + (q.rqp > st.qp ? 50 : 0); if (v < bv) { bv = v; best = q; } }
      if (!best) return null;
      for (const [s, l] of Object.entries(best.lv)) if ((st.lv[s] || 1) < l) hours += train(st, s, l, best.n, steps);
      if (best.rqp > st.qp) steps.push({ t: 'qp', to: best.rqp });
      doQ(best); left.delete(best.n);
    }
    for (const [s, l] of Object.entries(goal.levels || {})) if ((st.lv[s] || 1) < l) hours += train(st, s, l, null, steps);
    return { hours, steps };
  }
  // Zoekt: telkens een kleine wijziging op de beste volgorde tot nu toe, en af en toe een heel andere
  function search(goal) {
    const need = closure(goal.quests || []), skills = new Set(Object.keys(goal.levels || {})); need.forEach((n) => Object.keys(Q.get(n).lv).forEach((s) => skills.add(s)));
    const pool = [...Q.values()].filter((q) => !me.done.has(q.n) && !need.has(q.n) && Object.keys(q.xp).some((s) => skills.has(s)) && q.q.every((r) => ok(r, me.done)) && q.h < 4).map((q) => q.n);
    const first = play(goal, need, {}, []), s = { need, first, best: first, tries: 1, cur: first, w: {}, ex: [] };
    const N = [...need], rnd = Math.random;
    s.step = (ms) => { const end = performance.now() + ms; while (performance.now() < end) { const wild = rnd() < 0.08, w = wild ? {} : { ...s.w }, ex = new Set(wild ? pool.filter(() => rnd() < 0.15) : s.ex); for (let i = 0; i < 1 + (rnd() * 3 | 0); i++) { if (pool.length && rnd() < 0.6) { const p = pool[rnd() * pool.length | 0]; ex.has(p) ? ex.delete(p) : ex.add(p); } else if (N.length) w[N[rnd() * N.length | 0]] = rnd() * 6 - 2; } const list = [...ex], r = play(goal, need, w, list); s.tries++; if (!r) continue; s.cur = r; if (!s.best || r.hours < s.best.hours - 1e-6) { s.best = r; s.w = w; s.ex = list.filter((n) => r.steps.some((x) => x.n === n)); } } return s; };
    return s;
  }
  return { closure, search };
}
