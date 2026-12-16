import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { savePolicy } from '@/lib/shop/store';

export const dynamic = 'force-dynamic';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The policy the owner already holds. The register needs the sum insured and
 * the term, so both are checked rather than trusted: money is a positive
 * figure, and the term runs forwards.
 */
export async function POST(request: Request) {
  const account = await getAccount();
  if (!account) return Response.json({ error: 'sign in to save your policy' }, { status: 401 });

  const db = database();
  if (!db) return Response.json({ error: 'this deployment runs on a fixture and holds no rows' }, { status: 503 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'send the policy as JSON' }, { status: 400 });
  }

  const insurer = typeof body.insurer === 'string' ? body.insurer.trim() : '';
  const policyNo = typeof body.policyNo === 'string' ? body.policyNo.trim() : '';
  const sumInsured = Number(body.sumInsuredRupees);
  const startsOn = typeof body.startsOn === 'string' ? body.startsOn : '';
  const endsOn = typeof body.endsOn === 'string' ? body.endsOn : '';

  if (!insurer || insurer.length > 80) return Response.json({ error: 'the insurer is on the schedule' }, { status: 400 });
  if (!policyNo || policyNo.length > 60) return Response.json({ error: 'the policy number is on the schedule' }, { status: 400 });
  if (!Number.isFinite(sumInsured) || sumInsured <= 0 || sumInsured > 20_000_000) {
    return Response.json({ error: 'the sum insured is a positive figure in rupees' }, { status: 400 });
  }
  if (!DATE.test(startsOn) || !DATE.test(endsOn)) {
    return Response.json({ error: 'the term needs a start and an end date' }, { status: 400 });
  }
  const start = new Date(`${startsOn}T00:00:00.000Z`);
  const end = new Date(`${endsOn}T00:00:00.000Z`);
  if (!(start.getTime() < end.getTime()) || start.toISOString().slice(0,10) !== startsOn || end.toISOString().slice(0,10) !== endsOn) {
    return Response.json({ error: 'the term has to end after it starts' }, { status: 400 });
  }

  const shop = await db.merchant.findUnique({ where: { id: account.merchantId }, select: { id: true } });
  if (!shop) return Response.json({ error: 'save the shop before the policy' }, { status: 409 });

  const policy = await savePolicy(db, account.merchantId, {
    insurer,
    policyNo,
    sumInsuredPaise: Math.round(sumInsured * 100),
    startsOn: start,
    endsOn: end,
  });

  return Response.json(
    { policyId: policy.id, insurer: policy.insurer, policyNo: policy.policyNo, sumInsuredPaise: policy.sumInsured },
    { headers: { 'cache-control': 'no-store' } },
  );
}
