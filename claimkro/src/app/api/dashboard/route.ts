import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { loadDashboard } from '@/lib/account/dashboard';
import { readAnySession } from '@/lib/auth/session';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

/** The signed in shop's own rows. Nothing here reads the demo fixture. */
export async function GET() {
  const session = readAnySession(cookies());
  if (!session) return Response.json({ error: 'sign in to see your shop' }, { status: 401 });

  const db = database();
  if (!db) return Response.json({ error: 'this deployment has no database' }, { status: 503 });

  const account = await getAccount();
  if (!account) return Response.json({ error: 'there is no shop on this account yet' }, { status: 404 });

  const dashboard = await loadDashboard(db, session.userId, account.merchantId);
  return Response.json(dashboard, { headers: { 'cache-control': 'no-store' } });
}
