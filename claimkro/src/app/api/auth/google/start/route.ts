import { randomBytes } from 'node:crypto';
import { GOOGLE_AUTH, OAUTH_COOKIE, callbackUrl, cookieHeader, googleConfigured, safeNext } from '@/lib/auth/google';

export const dynamic = 'force-dynamic';

/**
 * The hop out to Google. State is kept in an httpOnly cookie so the callback can
 * prove the answer belongs to the request this browser started.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get('next'));
  if (!googleConfigured()) {
    return new Response(null, { status: 303, headers: { location: `/signin?google=off&next=${encodeURIComponent(next)}`, 'cache-control': 'no-store' } });
  }
  const state = randomBytes(16).toString('base64url');
  const auth = new URL(GOOGLE_AUTH);
  auth.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID as string);
  auth.searchParams.set('redirect_uri', callbackUrl(request));
  auth.searchParams.set('response_type', 'code');
  auth.searchParams.set('scope', 'openid email profile');
  auth.searchParams.set('state', state);
  auth.searchParams.set('prompt', 'select_account');
  auth.searchParams.set('access_type', 'online');
  return new Response(null, {
    status: 303,
    headers: {
      location: auth.toString(),
      'set-cookie': cookieHeader(OAUTH_COOKIE, `${state}|${next}`, 600),
      'cache-control': 'no-store',
    },
  });
}
