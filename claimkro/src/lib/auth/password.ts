/**
 * Passwords, hashed with scrypt and compared in constant time.
 *
 * A password rather than an email link because the demo cannot depend on a mail
 * client that is not configured. There is no reset and no lockout: nobody
 * resets a password on stage, and half a reset flow is worse than none. The
 * link flow stays in the repo, unused.
 */
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;

const KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, KEYLEN);
  return `scrypt$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const [scheme, saltB64, hashB64] = stored.split('$');
  if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false;
  try {
    const salt = Buffer.from(saltB64, 'base64url');
    const expected = Buffer.from(hashB64, 'base64url');
    const derived = await scrypt(password, salt, expected.length);
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/** Long enough to matter, short enough to type on a phone at a demo. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'a password is at least eight characters';
  if (password.length > 200) return 'that password is too long';
  return null;
}
