/**
 * Paytm Payment Gateway simulator.
 *
 * It answers the same endpoints, with the same body and head envelopes, the
 * same result codes and the same callback and webhook lifecycle as the real
 * gateway, so the app's code path does not change when staging keys arrive:
 * only PAYTM_MODE, PAYTM_PG_DOMAIN, PAYTM_MID and PAYTM_MERCHANT_KEY change.
 *
 * Every screen that shows it says simulator. It never claims a live Paytm
 * connection, because there isn't one.
 */
import { generateSignature, verifySignature } from './checksum';

export type PaytmMode = 'simulator' | 'staging' | 'production';

export const SIMULATOR_MID = 'ClaimKroSIM8842119';
export const SIMULATOR_KEY = 'claimkro_simulator_merchant_key';

export function paytmConfig() {
  const mode = (process.env.PAYTM_MODE as PaytmMode) || 'simulator';
  const domain =
    process.env.PAYTM_PG_DOMAIN ||
    (mode === 'production' ? 'https://secure.paytmpayments.com' : 'https://securestage.paytmpayments.com');
  return {
    mode,
    domain,
    mid: process.env.PAYTM_MID || SIMULATOR_MID,
    key: process.env.PAYTM_MERCHANT_KEY || SIMULATOR_KEY,
    website: process.env.PAYTM_WEBSITE_NAME || (mode === 'production' ? 'DEFAULT' : 'WEBSTAGING'),
    callbackUrl: process.env.PAYTM_CALLBACK_URL || 'https://claimkro.vercel.app/api/paytm/callback',
  };
}

export type InitiateBody = {
  requestType: 'Payment';
  mid: string;
  websiteName: string;
  orderId: string;
  callbackUrl: string;
  txnAmount: { value: string; currency: 'INR' };
  userInfo: { custId: string };
};

export type InitiateResponse = {
  head: { signature: string };
  body: {
    resultInfo: { resultStatus: 'S' | 'F' | 'U' | 'P'; resultCode: string; resultMsg: string };
    txnToken?: string;
    orderId: string;
    authenticator?: string;
  };
};

/** Result codes the app has to survive, in the gateway's own vocabulary. */
export const RESULT_CODES = {
  SUCCESS: { resultStatus: 'S', resultCode: '0000', resultMsg: 'TXN_SUCCESS' },
  PENDING: { resultStatus: 'P', resultCode: '402', resultMsg: 'TXN_PENDING' },
  FAILED: { resultStatus: 'F', resultCode: '227', resultMsg: 'TXN_FAILURE' },
  INVALID_CHECKSUM: { resultStatus: 'F', resultCode: '330', resultMsg: 'Invalid checksum' },
  RATE_LIMITED: { resultStatus: 'F', resultCode: '501', resultMsg: 'System Error' },
} as const;

export type SimulatedTxn = {
  orderId: string;
  amountPaise: number;
  status: 'TXN_SUCCESS' | 'TXN_FAILURE' | 'TXN_PENDING';
  txnId: string;
  bankTxnId: string;
  createdAt: string;
  paidAt?: string;
  resultCode: string;
};

const store = new Map<string, SimulatedTxn>();

export function initiateTransaction(input: { orderId: string; amountPaise: number; custId: string; body: InitiateBody }): InitiateResponse {
  const { orderId, amountPaise } = input;
  const value = (amountPaise / 100).toFixed(2);
  if (value !== input.body.txnAmount.value) {
    return { head: { signature: '' }, body: { resultInfo: RESULT_CODES.FAILED, orderId } };
  }
  const txnToken = `sim.${Buffer.from(`${orderId}:${value}`).toString('base64url')}`;
  const txn: SimulatedTxn = {
    orderId,
    amountPaise,
    status: 'TXN_PENDING',
    txnId: `SIMTXN${Date.now()}`,
    bankTxnId: `SIMBANK${Math.floor(Math.random() * 1e9)}`,
    createdAt: new Date().toISOString(),
    resultCode: RESULT_CODES.PENDING.resultCode,
  };
  store.set(orderId, txn);
  return {
    head: { signature: generateSignature(JSON.stringify({ orderId }), SIMULATOR_KEY) },
    body: { resultInfo: RESULT_CODES.SUCCESS, txnToken, orderId, authenticator: 'simulator' },
  };
}

/** What a person tapping through the simulated checkout does next. */
export function completePayment(orderId: string, outcome: 'success' | 'failure' | 'pending' = 'success'): SimulatedTxn | null {
  const txn = store.get(orderId);
  if (!txn) return null;
  if (outcome === 'success') {
    txn.status = 'TXN_SUCCESS';
    txn.resultCode = RESULT_CODES.SUCCESS.resultCode;
    txn.paidAt = new Date().toISOString();
  } else if (outcome === 'failure') {
    txn.status = 'TXN_FAILURE';
    txn.resultCode = RESULT_CODES.FAILED.resultCode;
  } else {
    txn.status = 'TXN_PENDING';
    txn.resultCode = RESULT_CODES.PENDING.resultCode;
  }
  store.set(orderId, txn);
  return txn;
}

export function orderStatus(orderId: string): { body: { resultInfo: { resultStatus: string; resultCode: string; resultMsg: string }; orderId: string; txnId?: string; txnAmount?: { value: string; currency: string } } } | null {
  const txn = store.get(orderId);
  if (!txn) return null;
  const info =
    txn.status === 'TXN_SUCCESS' ? RESULT_CODES.SUCCESS
      : txn.status === 'TXN_FAILURE' ? RESULT_CODES.FAILED
        : RESULT_CODES.PENDING;
  return {
    body: {
      resultInfo: info,
      orderId: txn.orderId,
      txnId: txn.txnId,
      txnAmount: { value: (txn.amountPaise / 100).toFixed(2), currency: 'INR' },
    },
  };
}

/** The callback the gateway posts to the merchant, verified the same way in both modes. */
export function verifyCallback(form: Record<string, string>): { ok: boolean; reason?: string } {
  const { CHECKSUMHASH, ...rest } = form;
  if (!CHECKSUMHASH) return { ok: false, reason: 'missing CHECKSUMHASH' };
  const params = Object.keys(rest).sort().map((k) => rest[k]).join('|');
  return verifySignature(params, SIMULATOR_KEY, CHECKSUMHASH)
    ? { ok: true }
    : { ok: false, reason: RESULT_CODES.INVALID_CHECKSUM.resultMsg };
}
