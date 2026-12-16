import { NextResponse } from 'next/server';
import { completePayment, initiateTransaction, orderStatus, paytmConfig, type InitiateBody } from '@/lib/paytm/simulator';

export const dynamic = 'force-dynamic';

/**
 * Finish a simulated payment and hand back what the gateway would say.
 *
 * The simulator keeps its orders in memory, and a serverless deployment does not
 * promise the same instance twice, so the order is re-opened here before it is
 * completed. That is also what makes this honest: nothing is remembered between
 * the two calls, so the receipt is computed from the order the caller names.
 *
 * The refund and the supplier payout are part of the same receipt and both are
 * staged, because that is what the sandbox actually does: refunds need the same
 * test merchant and payouts need a funded disbursal wallet, so neither has run.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    orderId?: string;
    amountPaise?: number;
    outcome?: 'success' | 'failure' | 'pending';
    method?: string;
    upiApp?: string;
  };

  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
  const amountPaise = Number(body.amountPaise);
  if (!orderId) return NextResponse.json({ error: 'an order id is needed to finish a payment' }, { status: 400 });
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    return NextResponse.json({ error: 'the amount is missing' }, { status: 400 });
  }

  const config = paytmConfig();
  const initiate: InitiateBody = {
    requestType: 'Payment',
    mid: config.mid,
    websiteName: config.website,
    orderId,
    callbackUrl: config.callbackUrl,
    txnAmount: { value: (amountPaise / 100).toFixed(2), currency: 'INR' },
    userInfo: { custId: 'demo-shop' },
  };
  initiateTransaction({ orderId, amountPaise, custId: 'demo-shop', body: initiate });

  const outcome = body.outcome === 'failure' || body.outcome === 'pending' ? body.outcome : 'success';
  const txn = completePayment(orderId, outcome);
  const status = orderStatus(orderId);

  return NextResponse.json(
    {
      orderId,
      amountPaise,
      outcome,
      paidWith: {
        method: typeof body.method === 'string' ? body.method : 'upi',
        app: typeof body.upiApp === 'string' ? body.upiApp : 'paytm',
      },
      gateway: {
        mode: config.mode,
        mid: config.mid,
        simulated: config.mode === 'simulator',
      },
      resultInfo: status?.body.resultInfo ?? null,
      receipt:
        txn && txn.status === 'TXN_SUCCESS'
          ? {
              txnId: txn.txnId,
              bankTxnId: txn.bankTxnId,
              paidAt: txn.paidAt ?? txn.createdAt,
              amountPaise: txn.amountPaise,
            }
          : null,
      staged: [
        {
          kind: 'refund',
          state: 'staged',
          reason:
            'A refund needs a captured payment on the same test merchant. The sandbox runs payments, so the refund is written here and not sent.',
        },
        {
          kind: 'payout',
          state: 'staged',
          reason:
            'A supplier payout needs a funded disbursal wallet, which this test merchant does not have. The row is staged and labelled.',
        },
      ],
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
