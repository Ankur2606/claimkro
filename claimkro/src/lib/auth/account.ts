/**
 * Who is asking. A signed session names the user; the database names the shop.
 * A route that cannot name both refuses, and no route ever takes a merchant id
 * from the request instead.
 */
import { cookies } from 'next/headers';
import { withDatabase } from '@/lib/db';
import { readAnySession } from '@/lib/auth/session';

export type Account = { email: string; merchantId: string };

export async function getAccount(): Promise<Account | null> {
  const session = readAnySession(cookies());
  if (!session) return null;

  // A pool that ran dry is not the merchant's problem: the lookup waits and asks
  // again rather than turning the dashboard into an error page.
  const user = await withDatabase((db) =>
    db.user.findUnique({
      where: { id: session.userId },
      select: { email: true, merchants: { select: { id: true }, orderBy: { createdAt: 'asc' }, take: 1 } },
    }),
  );
  const merchant = user?.merchants[0];
  if (!user || !merchant) return null;
  return { email: user.email, merchantId: merchant.id };
}
