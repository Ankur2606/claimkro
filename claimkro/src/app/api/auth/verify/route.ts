import { database } from '@/lib/db';
import { SESSION_COOKIE, SESSION_DAYS, hashToken, sessionCookieOptions, signSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/** One use, fifteen minutes, then it is spent. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('t') ?? '';
  const db = database();
  if (!db) return Response.json({ error: 'no database on this deployment' }, { status: 503 });
  if (!token) return Response.json({ error: 'that link has no token' }, { status: 400 });

  const row = await db.loginToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });
  if (!row) return Response.json({ error: 'that link is not one we made' }, { status: 404 });
  if (row.usedAt) return Response.json({ error: 'that link has already been used' }, { status: 410 });
  if (row.expiresAt.getTime() < Date.now()) return Response.json({ error: 'that link has expired' }, { status: 410 });

  await db.loginToken.update({ where: { id: row.id }, data: { usedAt: new Date() } });

  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const session = signSession(row.userId, Date.now() + maxAge * 1000);
  if (!session) return Response.json({ error: 'this deployment has no signing key' }, { status: 503 });

  const o = sessionCookieOptions(maxAge);
  const response = new Response(null, {
    status: 303,
    headers: {
      location: new URL('/start?in=1', url.origin).toString(),
      'set-cookie': `${SESSION_COOKIE}=${session}; Path=${o.path}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${o.secure ? '; Secure' : ''}`,
    },
  });
  return response;
}
