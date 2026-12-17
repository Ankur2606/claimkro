import { database } from '@/lib/db';
import { loadShopPage } from '@/lib/account/dashboard';
import { readAnySession } from '@/lib/auth/session';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

/** The signed in shop's own rows. Nothing here reads the demo fixture. */
export async function GET() {
  const session = readAnySession(cookies());
  if (!session) return Response.json({ error: 'sign in to see your shop' }, { status: 401 });

  const db = database();
  if (!db) return Response.json({ error: 'this deployment has no database' }, { status: 503 });

  // The same one statement the dashboard page reads, so the screen and this
  // route cannot disagree about a figure and neither pays for ten round trips.
  const page = await loadShopPage(db, session.userId);
  if (!page.account || !page.dashboard) {
    return Response.json({ error: 'there is no shop on this account yet' }, { status: 404 });
  }

  return Response.json(page.dashboard, { headers: { 'cache-control': 'no-store' } });
}
