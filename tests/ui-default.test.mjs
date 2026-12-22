import test from 'node:test';
import assert from 'node:assert/strict';
import { isV3 } from '../web/src/lib/places.js';
test('het nieuwe ontwerp is standaard, legacy alleen als je het aanzet', () => {
  assert.equal(isV3(undefined), true); assert.equal(isV3({}), true); assert.equal(isV3({ ui: 'v3' }), true); assert.equal(isV3({ ui: 'v2' }), false);
});
