import { randomUUID } from 'node:crypto';
import { database } from '@/lib/db';
import { createWorkspace } from '@/lib/shop/workspace';
import { SESSION_COOKIE, SESSION_DAYS, signSession } from '@/lib/auth/session';

/**
 * The door with no email in it: one tap, and a working shop.
 *
 * A visitor gets a fresh session and a fresh sample workspace built from the
 * reconciled five-bay reference, so two people never share a shop and nobody
 * sees a form. The email link still exists and still works; it is never the only
 * way in, which matters because the sign-in mail lands in spam.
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
    const email = `sample-${randomUUID().replace(/-/g, '').slice(0, 14)}@claimkro.demo`;
    const user = await db.user.create({ data: { email, name: 'Sample shop' }, select: { id: true } });
    await createWorkspace(db, user.id, { mode: 'sample', name: '', city: '' });
    const token = signSession(user.id, Date.now() + SESSION_DAYS * 86_400_000);
    if (!token) return new Response(null, { status: 303, headers: { ...headers, location: '/signin' } });
    const maxAge = SESSION_DAYS * 86_400;
    const cookie = `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
    return new Response(null, { status: 303, headers: { ...headers, 'set-cookie': cookie, location: safe } });
  } catch (error) {
    console.error('demo door failed', error instanceof Error ? error.name : 'unknown');
    return new Response(null, { status: 303, headers: { ...headers, location: '/walkthrough' } });
  }
}
