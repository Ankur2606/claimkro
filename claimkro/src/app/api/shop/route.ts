import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { deleteShop, saveShop } from '@/lib/shop/store';
import { readSession, SESSION_COOKIE } from '@/lib/auth/session';
import { cookies } from 'next/headers';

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

/**
 * The shop the owner describes in the first run. The account has to exist
 * first, and the merchant id stays on the server: the request never names a
 * merchant, only the fields.
 */
export async function POST(request: Request) {
  const session = readSession(cookies().get(SESSION_COOKIE)?.value);
  if (!session) return Response.json({ error: 'sign in to save your shop' }, { status: 401 });

  const db = database();
  if (!db) return Response.json({ error: 'this deployment runs on a fixture and holds no rows' }, { status: 503 });

  let body: { name?: unknown; city?: unknown; paytmMid?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: 'send the shop as JSON' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  const paytmMid = typeof body.paytmMid === 'string' ? body.paytmMid.trim() : '';
  if (!name) return Response.json({ error: 'the shop needs a name' }, { status: 400 });
  if (!city) return Response.json({ error: 'the shop needs a city' }, { status: 400 });
  if (!/^[A-Za-z0-9]{6,20}$/.test(paytmMid)) {
    return Response.json({ error: 'a merchant id is letters and digits, six to twenty of them' }, { status: 400 });
  }

  const shop = await saveShop(db, session.userId, { name, city, paytmMid });
  return Response.json({ merchantId: shop.id, name: shop.name, city: shop.city }, { headers: { 'cache-control': 'no-store' } });
}
