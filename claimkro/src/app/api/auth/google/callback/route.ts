import { cookies } from 'next/headers';
import { database } from '@/lib/db';
import { GOOGLE_TOKEN, GOOGLE_USERINFO, OAUTH_COOKIE, callbackUrl, googleConfigured, safeNext } from '@/lib/auth/google';
import { DEMO_COOKIE, SESSION_COOKIE, SESSION_DAYS, signSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

type Profile = { email?: string; email_verified?: boolean; name?: string };

/**
 * The hop back. The code is exchanged on the server, so the client secret never
 * reaches the browser, and the address Google returns is the only thing trusted:
 * an unverified address is refused because anyone can put any address on an
 * account they control.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const fail = (reason: string) =>
    new Response(null, {
      status: 303,
      headers: { location: `/signin?google=${reason}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' },
    });

  if (!googleConfigured()) return fail('off');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) return fail('cancel');

  const raw = cookies().get(OAUTH_COOKIE)?.value ?? '';
  const [savedState, savedNext] = raw.split('|');
  if (!savedState || savedState !== state) return fail('state');
  const next = safeNext(savedNext);

  const tokenResponse = await fetch(GOOGLE_TOKEN, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID as string,
      client_secret: process.env.GOOGLE_CLIENT_SECRET as string,
      redirect_uri: callbackUrl(request),
      grant_type: 'authorization_code',
    }),
  }).catch(() => null);
  const token = (await tokenResponse?.json().catch(() => null)) as { access_token?: string } | null;
  if (!token?.access_token) return fail('token');

  const profileResponse = await fetch(GOOGLE_USERINFO, { headers: { authorization: `Bearer ${token.access_token}` } }).catch(() => null);
  const profile = (await profileResponse?.json().catch(() => null)) as Profile | null;
  const email = typeof profile?.email === 'string' ? profile.email.trim().toLowerCase() : '';
  if (!email || profile?.email_verified !== true) return fail('unverified');

  const db = database();
  if (!db) return fail('nodb');

  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: { email, name: profile?.name?.trim() || email.split('@')[0] },
    select: { id: true, merchants: { select: { id: true }, take: 1 } },
  });
  const session = signSession(user.id, Date.now() + SESSION_DAYS * 86_400_000);
  if (!session) return fail('key');

  // An account with no shop yet belongs on the screen that asks how to start,
  // not on a dashboard that would bounce it there anyway.
  const landing = user.merchants.length ? next : '/start/merchant';
  const response = new Response(null, {
    status: 303,
    headers: { location: landing, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' },
  });
  response.headers.append('set-cookie', `${OAUTH_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  response.headers.append('set-cookie', `${DEMO_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  response.headers.append(
    'set-cookie',
    `${SESSION_COOKIE}=${session}; Path=/; Max-Age=${SESSION_DAYS * 86_400}; HttpOnly; SameSite=Lax${
      process.env.NODE_ENV === 'production' ? '; Secure' : ''
    }`,
  );
  return response;
}
