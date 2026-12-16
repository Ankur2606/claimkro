import { NextResponse } from 'next/server';
import { initiateTransaction, paytmConfig, type InitiateBody } from '@/lib/paytm/simulator';

export const dynamic = 'force-dynamic';

/**
 * Open a payment order.
 *
 * Every gateway value the screen will print comes from here, and everything
 * here comes from paytmConfig(): the mode, the merchant id, the website name,
 * the domain. Going live is PAYTM_MODE, PAYTM_MID and PAYTM_MERCHANT_KEY on the
 * deployment, not a change to any screen.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { amountPaise?: number; purpose?: string };
  const amountPaise = Number(body.amountPaise);
  if (!Number.isFinite(amountPaise) || amountPaise < 100 || amountPaise > 100_000_000) {
    return NextResponse.json({ error: 'the amount is between one rupee and ten lakh' }, { status: 400 });
  }

  const config = paytmConfig();
  const orderId = `CK${Date.now().toString(36).toUpperCase()}`;
  const initiate: InitiateBody = {
    requestType: 'Payment',
    mid: config.mid,
    websiteName: config.website,
    orderId,
    callbackUrl: config.callbackUrl,
    txnAmount: { value: (amountPaise / 100).toFixed(2), currency: 'INR' },
    userInfo: { custId: 'demo-shop' },
  };

  const response = initiateTransaction({ orderId, amountPaise, custId: 'demo-shop', body: initiate });
  if (response.body.resultInfo.resultStatus !== 'S') {
    return NextResponse.json(
      { error: 'the gateway refused the order', resultInfo: response.body.resultInfo },
      { status: 502 },
    );
  }

  return NextResponse.json(
    {
      orderId,
      txnToken: response.body.txnToken,
      amountPaise,
      purpose: typeof body.purpose === 'string' && body.purpose.trim() ? body.purpose.trim() : 'Stock cover premium',
      gateway: {
        mode: config.mode,
        mid: config.mid,
        website: config.website,
        domain: config.domain,
        simulated: config.mode === 'simulator',
      },
      methods: [
        { id: 'upi', label: 'UPI', note: 'Pay by any UPI app' },
        { id: 'card', label: 'Card', note: 'Credit or debit' },
        { id: 'netbanking', label: 'Net banking', note: 'All major banks' },
      ],
      upiApps: [
        { id: 'paytm', label: 'Paytm' },
        { id: 'gpay', label: 'Google Pay' },
        { id: 'phonepe', label: 'PhonePe' },
        { id: 'bhim', label: 'BHIM' },
      ],
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
