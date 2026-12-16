/**
 * A session is a signed string, not a database row: the user id, an expiry and
 * an HMAC over both. Reading it proves nothing was edited. The signing key is
 * AUTH_SECRET, and when that is missing every route stays closed rather than
 * falling back to a guessable default.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'ck_session';

/**
 * The demo shop's own cookie.
 *
 * Separate from the merchant session on purpose. A judge can tap Try it and
 * then sign up in another tab without the demo shop appearing to vanish, and a
 * merchant session always wins, so nothing a merchant does can write to the
 * demo shop. Only /api/auth/demo sets this cookie.
 */
export const DEMO_COOKIE = 'ck_demo';
export const SESSION_DAYS = 30;

function key(): string | null {
  const value = process.env.AUTH_SECRET;
  return value && value.length >= 32 ? value : null;
}

export function sessionSigningAvailable(): boolean { return key() !== null; }

export function signSession(userId: string, expiresAtMs: number): string | null {
  const secret = key();
  if (!secret) return null;
  const body = `${userId}.${expiresAtMs}`;
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function readSession(raw: string | undefined | null): { userId: string } | null {
  const secret = key();
  if (!secret || !raw) return null;
  const parts = raw.split('.');
  if (parts.length !== 3) return null;
  const [userId, expiry, sig] = parts;
  const body = `${userId}.${expiry}`;
  const expected = createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const at = Number(expiry);
  if (!Number.isFinite(at) || at < Date.now()) return null;
  return { userId };
}

export function newToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

/** The merchant session if there is one, otherwise the demo session. */
export function readAnySession(cookies: { get(name: string): { value: string } | undefined }): { userId: string; demo: boolean } | null {
  const merchant = readSession(cookies.get(SESSION_COOKIE)?.value);
  if (merchant) return { userId: merchant.userId, demo: false };
  const demo = readSession(cookies.get(DEMO_COOKIE)?.value);
  if (demo) return { userId: demo.userId, demo: true };
  return null;
}
