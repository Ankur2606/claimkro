import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * The two rows a merchant can correct about their own shop: its name and its
 * city. Nothing else is editable here, and the merchant id comes from the
 * session, never from the request.
 */
export async function POST(request: Request) {
  const account = await getAccount();
  if (!account) return Response.json({ error: 'sign in to change your shop' }, { status: 401 });

  const db = database();
  if (!db) return Response.json({ error: 'this deployment holds no rows to change' }, { status: 503 });

  let body: { name?: unknown; city?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'send a name and a city' }, { status: 400 });
  }

  const clean = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 80) : '');
  const name = clean(body.name);
  const city = clean(body.city);
  if (name.length < 2) return Response.json({ error: 'a shop needs a name of at least two letters' }, { status: 400 });
  if (city.length < 2) return Response.json({ error: 'a shop needs a city of at least two letters' }, { status: 400 });

  await db.merchant.update({ where: { id: account.merchantId }, data: { name, city } });
  return Response.json({ ok: true, name, city }, { headers: { 'cache-control': 'no-store' } });
}
