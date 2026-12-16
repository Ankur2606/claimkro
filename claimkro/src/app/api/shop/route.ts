import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { deleteShop } from '@/lib/shop/store';

export const dynamic = 'force-dynamic';

/** Delete the signed in merchant's shop and everything hanging off it. */
export async function DELETE() {
  const account = await getAccount();
  if (!account) return Response.json({ error: 'sign in to delete your shop' }, { status: 401 });

  const db = database();
  if (!db) return Response.json({ error: 'this deployment runs on a fixture and holds no rows to delete' }, { status: 503 });

  const result = await deleteShop(db, account.merchantId);
  return Response.json(result, { headers: { 'cache-control': 'no-store' } });
}
