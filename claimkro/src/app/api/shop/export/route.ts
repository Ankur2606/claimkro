import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { exportShop } from '@/lib/shop/store';

export const dynamic = 'force-dynamic';

/** Every row the product holds about the signed in merchant's shop, as JSON. */
export async function GET() {
  const account = await getAccount();
  if (!account) return Response.json({ error: 'sign in to export your data' }, { status: 401 });

  const db = database();
  if (!db) return Response.json({ error: 'this deployment runs on a fixture and holds no rows to export' }, { status: 503 });

  const shop = await exportShop(db, account.merchantId);
  if (!shop) return Response.json({ error: 'no shop for this account' }, { status: 404 });

  return new Response(JSON.stringify(shop, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="claimkro-${shop.id}.json"`,
      'cache-control': 'no-store',
    },
  });
}
