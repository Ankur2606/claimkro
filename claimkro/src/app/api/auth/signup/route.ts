import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { database } from '@/lib/db';
import { hashPassword, passwordProblem } from '@/lib/auth/password';
import { DEMO_COOKIE, SESSION_COOKIE, SESSION_DAYS, signSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/**
 * A merchant makes their own account.
 *
 * The account is the user; the shop comes next, in onboarding, so a half filled
 * sign up never leaves a shop with no name behind it. The session is the same
 * signed one the demo uses, so every screen downstream behaves identically.
 */
export async function POST(request: Request) {
  const db = database();
  if (!db) return NextResponse.json({ error: 'this deployment has no database' }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string; name?: string };
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 80) : 'Shop owner';

  if (!EMAIL.test(email)) return NextResponse.json({ error: 'that does not look like an email address' }, { status: 400 });
  const problem = passwordProblem(password);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    // The demo shop's cookie goes with the sign in, so a merchant session never
  // sits beside a demo session and the demo shop is never writable from here.
  cookies().delete(DEMO_COOKIE);

  return NextResponse.json({ error: 'there is already an account on that address. Sign in instead.' }, { status: 409 });
  }

  const user = await db.user.create({
    data: { email, name, passwordHash: await hashPassword(password) },
    select: { id: true, email: true },
  });

  const token = signSession(user.id, Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  if (!token) return NextResponse.json({ error: 'this deployment has no signing key' }, { status: 503 });
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });

  return NextResponse.json(
    { ok: true, email: user.email, next: '/start/merchant' },
    { headers: { 'cache-control': 'no-store' } },
  );
}
