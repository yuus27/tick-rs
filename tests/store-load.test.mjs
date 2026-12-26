import test from 'node:test';
import assert from 'node:assert/strict';
import { storeLoad } from '../web/src/lib/api.js';

test('opstarten: een mislukte leesactie is niet hetzelfde als leeg, zodat je instellingen nooit worden overschreven', async (t) => {
  const orig = globalThis.fetch; t.after(() => { globalThis.fetch = orig; });
  globalThis.fetch = async () => { throw new TypeError('afgebroken'); };
  assert.deepEqual(await storeLoad('settings', { tries: 2, wait: 1 }), { ok: false, value: null });
  let n = 0;
  globalThis.fetch = async () => (++n < 3 ? { ok: false } : { ok: true, json: async () => ({ rs3Name: 'Speler' }) });
  assert.deepEqual(await storeLoad('settings', { tries: 5, wait: 1 }), { ok: true, value: { rs3Name: 'Speler' } });
  globalThis.fetch = async () => ({ ok: true, json: async () => null });
  assert.deepEqual(await storeLoad('settings'), { ok: true, value: null });
});
