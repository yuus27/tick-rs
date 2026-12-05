// /api/osrs/route: echte routes over de OSRS-kaart (zie pathfinder.js). Rekent in een aparte thread.
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { SPELLBOOKS } from './pathfinder.js';

export function setupRoute({ app, wrap, UpstreamError, ROOT, log = () => {} }) {
  const dir = path.join(ROOT, 'data', 'pathfinding');
  let worker = null, seq = 0;
  const pending = new Map();
  const call = (op, args = {}) => {
    if (!worker) {
      worker = new Worker(new URL('./pathworker.js', import.meta.url), { workerData: { dir } });
      worker.on('message', ({ id, ok, result, error }) => { const p = pending.get(id); if (!p) return; pending.delete(id); ok ? p.res(result) : p.rej(new Error(error)); });
      worker.on('error', (e) => { log('routeplanner', e.message); for (const p of pending.values()) p.rej(e); pending.clear(); worker = null; });
      worker.on('exit', () => { worker = null; });
    }
    return new Promise((res, rej) => {
      const id = ++seq;
      pending.set(id, { res, rej });
      worker.postMessage({ id, op, args });
      setTimeout(() => { if (pending.delete(id)) rej(new Error('De routeplanner deed er te lang over')); }, 20000);
    });
  };

  const pt = (p) => (Array.isArray(p) && p.length >= 2 && p.slice(0, 3).every((v, i) => i === 2 ? v == null || Number.isInteger(+v) : Number.isInteger(+v)) ? [+p[0], +p[1], +(p[2] || 0)] : null);

  app.post('/api/osrs/route', wrap(async (req, res) => {
    const b = req.body || {};
    const to = pt(b.to);
    const from = pt(b.from);
    if (!to && !b.nearest) throw new UpstreamError(400, 'Geen bestemming');
    const levels = Object.fromEntries(Object.entries(b.levels || {}).filter(([k, v]) => typeof k === 'string' && Number.isFinite(+v)).map(([k, v]) => [k, +v]));
    const ctx = {
      levels,
      quests: Array.isArray(b.quests) ? b.quests.filter((q) => typeof q === 'string').slice(0, 1000) : null,
      spellbook: SPELLBOOKS[b.spellbook] ?? 0,
      items: b.items === true,
    };
    const t0 = Date.now();
    const options = [];
    const usedTeleport = (r) => r?.steps?.[0]?.teleport;
    if (b.nearest === 'bank' || b.nearest === 'altar') {
      const start = from || to;
      const goals = (await call('nearest', { kind: b.nearest })).map((d) => d.p);
      const r = await call('search', { from: start, goals, ctx, teleports: false });
      if (r) options.push({ label: 'Lopend', ...r });
    } else {
      const best = await call('search', { from, goals: [to], ctx });
      if (best) options.push({ label: 'Snelste route', ...best });
      if (best?.steps?.[0]?.kind === 'item' && ctx.items) {
        const noItems = await call('search', { from, goals: [to], ctx: { ...ctx, items: false } });
        if (noItems) options.push({ label: 'Zonder teleport-voorwerpen', ...noItems });
      } else if (!ctx.items) {
        // Zou een voorwerp (sieraad, tablet) flink schelen? Dan als extra optie, met de naam erbij.
        const withItems = await call('search', { from, goals: [to], ctx: { ...ctx, items: true } });
        if (withItems && (!best || withItems.secs < best.secs - 8)) options.push({ label: `Met ${String(withItems.steps[0]?.name || 'voorwerp').split(':')[0]}`, ...withItems });
      }
      if (from && usedTeleport(best)) {
        const walk = await call('search', { from, goals: [to], ctx, teleports: false, maxNodes: 1_500_000 });
        if (walk) options.push({ label: 'Vanaf je plek, zonder teleport', ...walk });
      }
    }
    res.json({ options, ms: Date.now() - t0, questsKnown: !!ctx.quests, source: 'Botsingskaart en verbindingen: RuneLite-plugin Shortest Path (BSD 2-Clause)' });
  }));

  app.get('/api/osrs/route/stats', wrap(async (req, res) => res.json(await call('stats'))));
}
