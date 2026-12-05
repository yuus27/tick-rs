// Draait de routeplanner in een eigen thread, zodat een zoektocht van een paar seconden de server niet ophoudt.
import { parentPort, workerData } from 'node:worker_threads';
import { createPathfinder } from './pathfinder.js';

const pf = createPathfinder(workerData.dir);
parentPort.on('message', ({ id, op, args }) => {
  try {
    if (op === 'stats') { pf.load(); parentPort.postMessage({ id, ok: true, result: pf.stats() }); return; }
    if (op === 'nearest') { parentPort.postMessage({ id, ok: true, result: pf.nearest(args.kind) }); return; }
    const ctx = { ...args.ctx, quests: args.ctx.quests ? new Set(args.ctx.quests.map((q) => q.toLowerCase())) : null };
    parentPort.postMessage({ id, ok: true, result: pf.search({ ...args, ctx }) });
  } catch (e) {
    parentPort.postMessage({ id, ok: false, error: String(e?.message || e) });
  }
});
