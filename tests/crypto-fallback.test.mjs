import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { state } from './stubs/native.mjs';

state.expoGo = true;
const { decryptString, hashPin } = await import('@/lib/crypto');
const fixture = JSON.parse(readFileSync(new URL('./fixtures/crypto.json', import.meta.url), 'utf8'));

test('without the native module, JS derives the same keys', async () => {
  assert.equal(await hashPin(fixture.pin, fixture.salt), fixture.pinHash);
  assert.equal(await decryptString(fixture.v2, fixture.pin), fixture.plain);
});
