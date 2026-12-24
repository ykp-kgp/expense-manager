import { createCipheriv, createHmac, pbkdf2Sync } from 'node:crypto';

/** Independent implementation of the v2 backup format, at a low iteration count for speed. */
export function encryptV2(pin, data) {
  const [salt, iv, iter] = ['00112233445566778899aabbccddeeff', '0f0e0d0c0b0a09080706050403020100', 1000];
  const master = pbkdf2Sync(pin, Buffer.from(salt, 'hex'), iter, 64, 'sha256');
  const cipher = createCipheriv('aes-256-cbc', master.subarray(0, 32), Buffer.from(iv, 'hex'));
  const text = typeof data === 'string' ? data : JSON.stringify(data);
  const ct = cipher.update(text, 'utf8', 'base64') + cipher.final('base64');
  const mac = createHmac('sha256', master.subarray(32)).update(`2|${iter}|${salt}|${iv}|${ct}`).digest('hex');
  return JSON.stringify({ v: 2, kdf: 'PBKDF2-SHA256', iter, salt, iv, ct, mac });
}
