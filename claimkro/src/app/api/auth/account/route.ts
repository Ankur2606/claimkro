import { database } from '@/lib/db';
import { DEMO_EMAIL } from '@/lib/auth/demo';

export const dynamic = 'force-dynamic';
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const headers = { 'cache-control': 'no-store' };

/**
 * Which question to ask next: the password they have, or a new one.
 *
 * This is the only place that answers whether an address has an account. It is a
 * trade a shop with a demo link makes on purpose: asking a stranger to guess
 * whether they are new is worse than telling them, and there is nothing behind
 * the answer but the shape of the form.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL.test(email) || email === DEMO_EMAIL) {
    return Response.json({ error: 'Enter an email address you can open.' }, { status: 400, headers });
  }
  const db = database();
  if (!db) return Response.json({ error: 'This deployment has no database.' }, { status: 503, headers });
  const user = await db.user.findUnique({ where: { email }, select: { passwordHash: true } });
  return Response.json(
    { exists: Boolean(user), passwordless: Boolean(user && !user.passwordHash) },
    { headers },
  );
}
