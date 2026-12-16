import { sendSignInLink } from '@/lib/mail/signin';
import { database } from '@/lib/db';
import { newToken } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/**
 * Ask for a sign in link. The token is stored as a hash and expires in fifteen
 * minutes. This build has no mail server, so the link comes back in the
 * response and the screen shows it, with a line saying so.
 */
export async function POST(request: Request) {
  let email = '';
  try {
    const body = (await request.json()) as { email?: unknown };
    email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  } catch {
    return Response.json({ error: 'send an email address' }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return Response.json({ error: 'that does not look like an email address' }, { status: 400 });
  }

  const db = database();
  if (!db) {
    return Response.json(
      { error: 'this deployment runs on the demo fixture, so there is no account to create' },
      { status: 503 },
    );
  }

  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: { email, name: email.split('@')[0] },
    select: { id: true },
  });

  const { token, hash } = newToken();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await db.loginToken.create({ data: { userId: user.id, tokenHash: hash, expiresAt } });

  const origin = new URL(request.url).origin;
  const link = `${origin}/api/auth/verify?t=${token}`;

  // One token, one mail, and the link goes back in the response either way, so
  // a failed send never leaves someone on a screen with no way in.
  const mail = await sendSignInLink(email, link);

  return Response.json(
    {
      ok: true,
      emailed: mail.sent,
      link,
      expiresAt: expiresAt.toISOString(),
      note: mail.sent
        ? 'The link has been mailed, and it is also on this screen in case the mail is slow.'
        : `The mail did not go: ${mail.reason ?? 'unknown reason'}. Use the link on this screen.`,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
