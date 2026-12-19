import { cookies } from 'next/headers';
import { database } from '@/lib/db';
import { hashPassword, passwordProblem } from '@/lib/auth/password';
import { DEMO_EMAIL } from '@/lib/auth/demo';
import { DEMO_COOKIE, SESSION_COOKIE, SESSION_DAYS, sessionCookieOptions, signSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const headers = { 'cache-control': 'no-store' };

/**
 * A new account, made by the person in front of the form.
 *
 * No shop is created here: the next screen asks how they want to start, which is
 * the only place that knows whether they brought their own stock or want the
 * sample one. The session is set now so that screen is theirs.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (email.length > 254 || !EMAIL.test(email) || email === DEMO_EMAIL) {
    return Response.json({ error: 'Enter an email address you can open.' }, { status: 400, headers });
  }
  const problem = passwordProblem(password);
  if (problem) return Response.json({ error: problem }, { status: 400, headers });

  const db = database();
  if (!db) return Response.json({ error: 'This deployment has no database.' }, { status: 503, headers });

  const taken = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (taken) return Response.json({ error: 'That address already has an account. Sign in instead.' }, { status: 409, headers });

  const passwordHash = await hashPassword(password);
  const user = await db.user.create({
    data: { email, name: email.split('@')[0], passwordHash },
    select: { id: true },
  });
  const token = signSession(user.id, Date.now() + SESSION_DAYS * 86_400_000);
  if (!token) return Response.json({ error: 'This deployment has no signing key.' }, { status: 503, headers });

  const jar = cookies();
  jar.delete(DEMO_COOKIE);
  jar.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_DAYS * 86_400));
  return Response.json({ ok: true, next: '/start/merchant' }, { headers });
}
