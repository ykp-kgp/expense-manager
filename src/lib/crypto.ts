import * as Crypto from 'expo-crypto';
import CryptoJS from 'crypto-js';
import Pbkdf2 from '../../modules/pbkdf2';

/** PIN unlock hash — tuned for mobile (4–6 digit PIN + salt). */
const PIN_HASH_ITERATIONS = 15_000;
/** Backup encryption key — stronger iteration count. */
const BACKUP_KEY_ITERATIONS = 210_000;
/** Iteration count used by v1 backups. */
const LEGACY_KEY_ITERATIONS = 120_000;
/** AES-256 key material. */
const KEY_BYTES = 32;
/** Master material derived for authenticated encryption: 32B enc + 32B MAC. */
const MASTER_BYTES = 64;

export async function generateSalt(byteLength = 16): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(byteLength);
  return bytesToHex(bytes);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Native when built in. The JS version gives the same key but takes up to minutes on a phone. */
async function pbkdf2(
  secret: string,
  salt: string,
  bytes: number,
  iterations: number
): Promise<CryptoJS.lib.WordArray> {
  if (Pbkdf2) return CryptoJS.enc.Hex.parse(await Pbkdf2.derive(secret, salt, iterations, bytes));
  return CryptoJS.PBKDF2(secret, CryptoJS.enc.Hex.parse(salt), {
    keySize: bytes / 4,
    iterations,
    hasher: CryptoJS.algo.SHA256,
  });
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  return (await pbkdf2(pin, salt, KEY_BYTES, PIN_HASH_ITERATIONS)).toString(CryptoJS.enc.Hex);
}

/**
 * Derives 64 bytes of key material and splits it into an independent
 * encryption key and MAC key (encrypt-then-MAC construction).
 */
async function deriveKeys(secret: string, salt: string, iterations: number) {
  const { words } = await pbkdf2(secret, salt, MASTER_BYTES, iterations);
  // 16 words total → first 8 words (32B) = enc key, last 8 words (32B) = MAC key.
  return {
    encKey: CryptoJS.lib.WordArray.create(words.slice(0, 8), KEY_BYTES),
    macKey: CryptoJS.lib.WordArray.create(words.slice(8, 16), KEY_BYTES),
  };
}

/** Legacy single-key derivation, kept only to decrypt v1 backups. */
function deriveKey(pin: string, salt: string): Promise<CryptoJS.lib.WordArray> {
  return pbkdf2(pin, salt, KEY_BYTES, LEGACY_KEY_ITERATIONS);
}

type EncryptedPayloadV2 = {
  v: 2;
  kdf: 'PBKDF2-SHA256';
  iter: number;
  salt: string;
  iv: string;
  ct: string;
  mac: string;
};

/**
 * Encrypts `plain` with a key derived from `secret` (PIN or passphrase).
 * Uses AES-256-CBC and authenticates the ciphertext with HMAC-SHA256
 * (encrypt-then-MAC), so tampering and wrong keys are detected on decrypt.
 */
export async function encryptString(plain: string, secret: string, salt: string): Promise<string> {
  const iter = BACKUP_KEY_ITERATIONS;
  const { encKey, macKey } = await deriveKeys(secret, salt, iter);
  // Not CryptoJS's own random(): it needs a browser or Node crypto, which Hermes lacks.
  const iv = bytesToHex(Crypto.getRandomBytes(16));
  const ct = CryptoJS.AES.encrypt(plain, encKey, { iv: CryptoJS.enc.Hex.parse(iv) }).toString();
  const mac = computeMac(macKey, iter, salt, iv, ct);
  const payload: EncryptedPayloadV2 = { v: 2, kdf: 'PBKDF2-SHA256', iter, salt, iv, ct, mac };
  return JSON.stringify(payload);
}

/** Thrown when the payload cannot be authenticated (wrong secret or tampering). */
export class DecryptionError extends Error {
  constructor(message = 'Could not decrypt: wrong PIN or corrupted data.') {
    super(message);
    this.name = 'DecryptionError';
  }
}

export async function decryptString(payload: string, secret: string): Promise<string> {
  let obj: Partial<EncryptedPayloadV2> & { v?: number };
  try {
    obj = JSON.parse(payload);
  } catch {
    throw new DecryptionError('Backup file is not valid.');
  }
  if (!obj || typeof obj.salt !== 'string' || typeof obj.iv !== 'string' || typeof obj.ct !== 'string') {
    throw new DecryptionError('Backup file is missing required fields.');
  }

  let key: CryptoJS.lib.WordArray;
  if (obj.v === 2) {
    if (typeof obj.mac !== 'string') throw new DecryptionError('Backup is missing its integrity tag.');
    const iter = typeof obj.iter === 'number' ? obj.iter : BACKUP_KEY_ITERATIONS;
    const { encKey, macKey } = await deriveKeys(secret, obj.salt, iter);
    // Verify integrity/authenticity BEFORE attempting to decrypt.
    if (!timingSafeEqual(computeMac(macKey, iter, obj.salt, obj.iv, obj.ct), obj.mac)) {
      throw new DecryptionError();
    }
    key = encKey;
  } else {
    // Legacy v1: unauthenticated AES-CBC. Best-effort decrypt with sanity check.
    key = await deriveKey(secret, obj.salt);
  }
  return toUtf8OrThrow(CryptoJS.AES.decrypt(obj.ct, key, { iv: CryptoJS.enc.Hex.parse(obj.iv) }));
}

/** HMAC over every v2 field that affects decryption. */
function computeMac(
  macKey: CryptoJS.lib.WordArray,
  iter: number,
  salt: string,
  iv: string,
  ct: string
): string {
  return CryptoJS.HmacSHA256(`2|${iter}|${salt}|${iv}|${ct}`, macKey).toString(CryptoJS.enc.Hex);
}

function toUtf8OrThrow(word: CryptoJS.lib.WordArray): string {
  let text: string;
  try {
    text = word.toString(CryptoJS.enc.Utf8);
  } catch {
    throw new DecryptionError();
  }
  // A wrong key on CBC typically yields empty or invalid UTF-8.
  if (!text) throw new DecryptionError();
  return text;
}

/**
 * Constant-time comparison of two strings. Returns false immediately on a
 * length mismatch; otherwise compares every character so the time taken does
 * not reveal how many leading characters matched. Used for hashes/MACs (hex),
 * so per-char comparison is sufficient.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
