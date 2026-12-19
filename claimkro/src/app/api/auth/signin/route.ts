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
 * apart tells a stranger which addresses have accounts. The form already asked
 * that question and got its answer, so nothing here repeats it.
 *
 * There is no lockout and no reset: the scope for the demo is a working sign in,
 * and half a reset flow is worse than none.
 */
export async function POST(request: Request) {
  const db = database();
  if (!db) return NextResponse.json({ error: 'this deployment has no database' }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string; next?: string };
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const asked = typeof body.next === 'string' ? body.next : '';
  const next = asked.startsWith('/') && !asked.startsWith('//') ? asked : '/app';
  if (!email || !password) return NextResponse.json({ error: 'both fields are needed' }, { status: 400 });

  const user = await db.user.findUnique({ where: { email }, select: { id: true, passwordHash: true } });

  // An account made by an emailed link has no password to compare. Say so
  // instead of calling the password wrong, so the screen can offer the link.
  if (user && !user.passwordHash) {
    return NextResponse.json(
      { error: 'This account signs in with an emailed link.', code: 'use_link' },
      { status: 409 },
    );
  }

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

  return NextResponse.json({ ok: true, next }, { headers: { 'cache-control': 'no-store' } });
}
