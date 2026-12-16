import { DEMO_COOKIE, SESSION_COOKIE } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/**
 * Leave the shop. Both cookies go: the account session and the sample shop's,
 * so signing out on the demo lands back on the landing page instead of dropping
 * the visitor straight back into the sample dashboard.
 */
export async function POST() {
  const response = Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
  for (const name of [SESSION_COOKIE, DEMO_COOKIE]) {
    response.headers.append('set-cookie', `${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  }
  return response;
}
