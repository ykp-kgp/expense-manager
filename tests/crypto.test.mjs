import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { encryptV2 } from './encrypt.mjs';
import { decryptString, DecryptionError, encryptString, generateSalt, hashPin, timingSafeEqual } from '@/lib/crypto';

// Produced by the original implementation. These must keep working forever:
// they stand in for PINs and backups that already exist on users' devices.
const fixture = JSON.parse(readFileSync(new URL('./fixtures/crypto.json', import.meta.url), 'utf8'));
const { salt, pin, plain } = fixture;

test('PIN hash is unchanged', () => {
  assert.equal(hashPin(pin, salt), fixture.pinHash);
});

test('existing v1 and v2 backups still decrypt', () => {
  assert.equal(decryptString(fixture.v1, pin), plain);
  assert.equal(decryptString(fixture.v2, pin), plain);
});

test('new backups keep the v2 payload shape and round-trip', () => {
  const payload = encryptString(plain, pin, salt);
  const parsed = JSON.parse(payload);
  assert.deepEqual(Object.keys(parsed), ['v', 'kdf', 'iter', 'salt', 'iv', 'ct', 'mac']);
  assert.deepEqual([parsed.v, parsed.kdf, parsed.iter, parsed.salt], [2, 'PBKDF2-SHA256', 210_000, salt]);
  assert.match(parsed.iv, /^[0-9a-f]{32}$/);
  assert.match(parsed.mac, /^[0-9a-f]{64}$/);
  assert.equal(decryptString(payload, pin), plain);
});

test('wrong PIN and tampering are rejected', () => {
  const expected = { name: 'DecryptionError', message: 'Could not decrypt: wrong PIN or corrupted data.' };
  const payload = encryptV2(pin, plain);
  assert.equal(decryptString(payload, pin), plain);
  assert.throws(() => decryptString(payload, '0000'), expected);
  for (const field of ['ct', 'iv', 'mac', 'salt']) {
    const obj = JSON.parse(payload);
    obj[field] = (obj[field][0] === '1' ? '2' : '1') + obj[field].slice(1);
    assert.throws(() => decryptString(JSON.stringify(obj), pin), expected, field);
  }
});

test('malformed payloads give specific errors', () => {
  assert.throws(() => decryptString('nope', pin), { message: 'Backup file is not valid.' });
  assert.throws(() => decryptString('null', pin), { message: 'Backup file is missing required fields.' });
  assert.throws(() => decryptString('{"v":2,"salt":"00"}', pin), { message: 'Backup file is missing required fields.' });
  const { mac: _mac, ...noMac } = JSON.parse(fixture.v2);
  assert.throws(() => decryptString(JSON.stringify(noMac), pin), { message: 'Backup is missing its integrity tag.' });
  assert.ok(new DecryptionError() instanceof Error);
});

test('salt and comparison helpers', async () => {
  assert.match(await generateSalt(16), /^[0-9a-f]{32}$/);
  assert.equal(timingSafeEqual('abc', 'abc'), true);
  assert.equal(timingSafeEqual('abc', 'abd'), false);
  assert.equal(timingSafeEqual('abc', 'ab'), false);
});
