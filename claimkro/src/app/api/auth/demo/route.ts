import { database } from '@/lib/db';
import { openDemoShop } from '@/lib/auth/demo';
import { DEMO_COOKIE, SESSION_DAYS, signSession } from '@/lib/auth/session';

/**
 * The door with no email in it.
 *
 * A judge, or a merchant whose sign-in mail went to spam, taps one link and is
 * inside a working shop: the demo shop is built once (or reused), the session is
 * signed, and the browser is sent to the app. The email link still exists and
 * still works; it is just never the only way in.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = url.searchParams.get('next') ?? '/app';
  const safe = next.startsWith('/') && !next.startsWith('//') ? next : '/app';
  const headers = { 'cache-control': 'no-store' };
  const db = database();
  if (!db) return new Response(null, { status: 303, headers: { ...headers, location: '/walkthrough' } });
  try {
    const userId = await openDemoShop(db);
    const token = signSession(userId, Date.now() + SESSION_DAYS * 86_400_000);
    if (!token) return new Response(null, { status: 303, headers: { ...headers, location: '/signin' } });
    const maxAge = SESSION_DAYS * 86_400;
    const cookie = `${DEMO_COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
    return new Response(null, { status: 303, headers: { ...headers, 'set-cookie': cookie, location: safe } });
  } catch (error) {
    console.error('demo door failed', error instanceof Error ? error.name : 'unknown');
    return new Response(null, { status: 303, headers: { ...headers, location: '/walkthrough' } });
  }
}
