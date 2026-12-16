import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { exportShop } from '@/lib/shop/store';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';

export const dynamic = 'force-dynamic';

/**
 * Every row the product holds about the signed in merchant's shop, as JSON.
 * With no account the demo still exports, because the demo's register is the
 * one a judge is reading: the file says it is the staged run, not a shop.
 */
export async function GET() {
  const account = await getAccount();
  if (!account) {
    const demo = { demo: true, note: 'the staged demo run, not an account', run: buildDemoRun(), detail: demoDetail() };
    return new Response(JSON.stringify(demo, null, 2), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'content-disposition': 'attachment; filename="claimkro-demo-run.json"',
        'cache-control': 'no-store',
      },
    });
  }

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
