import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;
const MAX_MEMORY = 64 * 1024 * 1024;

/**
 * Hash a password with scrypt. The encoded form carries its own parameters so
 * future cost increases can verify old hashes and transparently rehash.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_BYTES).toString('hex');
  const derived = scryptSync(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: MAX_MEMORY,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString('hex')}`;
}

export function isHashedPassword(stored: string): boolean {
  return /^scrypt\$\d+\$\d+\$\d+\$[0-9a-f]{32,}\$[0-9a-f]{64,}$/.test(stored);
}

/**
 * Verify a password against either a current scrypt hash or a legacy plaintext
 * value. Legacy plaintext is accepted only so existing accounts can migrate on
 * their next successful login; all new writes must use hashPassword.
 */
export function verifyPassword(password: string, stored: string): boolean {
  if (!isHashedPassword(stored)) {
    // Constant-time comparison for the legacy plaintext fallback.
    const provided = createHash('sha256').update(password).digest();
    const expected = createHash('sha256').update(stored).digest();
    return timingSafeEqual(provided, expected);
  }

  const parts = stored.split('$');
  if (parts.length !== 6) return false;
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expected = Buffer.from(parts[5], 'hex');
  if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p)) return false;

  try {
    const derived = scryptSync(password, salt, expected.length, {
      N: n,
      r,
      p,
      maxmem: MAX_MEMORY,
    });
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
