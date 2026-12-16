import { database } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * A temporary probe. It answers only with a header the caller must know, and it
 * returns timings, never data. Remove once the round trip cost is understood.
 */
export async function GET(request: Request) {
  if (request.headers.get('x-ck-probe') !== 'ck-7f3a91') return new Response(null, { status: 404 });
  const db = database();
  if (!db) return Response.json({ error: 'no database' });
  const marks: Record<string, number> = {};
  const t = (name: string, from: number) => { marks[name] = Math.round(performance.now() - from); };
  const start = performance.now();
  t('client', start);
  let from = performance.now();
  await db.$queryRaw`select 1 as one`;
  t('raw1', from);
  from = performance.now();
  await db.$queryRaw`select 1 as one`;
  t('raw2', from);
  from = performance.now();
  await db.user.count();
  t('count', from);
  from = performance.now();
  await db.merchant.findFirst({ select: { id: true } });
  t('merchant', from);
  t('total', start);
  return Response.json({ marks }, { headers: { 'cache-control': 'no-store' } });
}
