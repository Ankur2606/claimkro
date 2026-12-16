import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { database } from '@/lib/db';
import { verifyPassword } from '@/lib/auth/password';
import { DEMO_COOKIE, SESSION_COOKIE, SESSION_DAYS, signSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/**
 * A merchant signs back in.
 *
 * One message for a wrong address and a wrong password, because telling the two
 * apart tells a stranger which addresses have accounts. There is no lockout and
 * no reset: the scope for the demo is a working sign in, and half a reset flow
 * is worse than none.
 */
export async function POST(request: Request) {
  const db = database();
  if (!db) return NextResponse.json({ error: 'this deployment has no database' }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) return NextResponse.json({ error: 'both fields are needed' }, { status: 400 });

  const user = await db.user.findUnique({ where: { email }, select: { id: true, passwordHash: true } });
  const ok = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !ok) {
    // The demo shop's cookie goes with the sign in, so a merchant session never
  // sits beside a demo session and the demo shop is never writable from here.
  cookies().delete(DEMO_COOKIE);

  return NextResponse.json({ error: 'that email and password do not match an account' }, { status: 401 });
  }

  const token = signSession(user.id, Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  if (!token) return NextResponse.json({ error: 'this deployment has no signing key' }, { status: 503 });
  cookies().delete(DEMO_COOKIE);
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });

  return NextResponse.json({ ok: true, next: '/app' }, { headers: { 'cache-control': 'no-store' } });
}
