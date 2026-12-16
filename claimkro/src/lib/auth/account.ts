/**
 * Who is asking. A signed session names the user; the database names the shop.
 * A route that cannot name both refuses, and no route ever takes a merchant id
 * from the request instead.
 */
import { cookies } from 'next/headers';
import { database } from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/auth/session';

export type Account = { email: string; merchantId: string };

export async function getAccount(): Promise<Account | null> {
  const raw = cookies().get(SESSION_COOKIE)?.value;
  const session = readSession(raw);
  if (!session) return null;

  const db = database();
  if (!db) return null;

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { email: true, merchants: { select: { id: true }, orderBy: { createdAt: 'asc' }, take: 1 } },
  });
  const merchant = user?.merchants[0];
  if (!user || !merchant) return null;
  return { email: user.email, merchantId: merchant.id };
}
