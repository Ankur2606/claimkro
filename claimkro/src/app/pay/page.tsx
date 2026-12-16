'use client';

/**
 * The payment sheet, as behaviour.
 *
 * The order of screens is Paytm's: the amount and the merchant first, then the
 * method sheet, then the UPI app choice, then processing, then the receipt with
 * its two identifiers. Nothing here is styled beyond structure, because the
 * design pass owns the look; what this file owns is the states and the words.
 *
 * Every value that would come from the gateway is read from the order response,
 * which reads paytmConfig(). Nothing is typed into this file, so going live is
 * PAYTM_MODE, PAYTM_MID and PAYTM_MERCHANT_KEY on the deployment.
 */
import { useCallback, useState } from 'react';
import Link from 'next/link';

type Order = {
  orderId: string;
  amountPaise: number;
  purpose: string;
  gateway: { mode: string; mid: string; website: string; domain: string; simulated: boolean };
  methods: { id: string; label: string; note: string }[];
  upiApps: { id: string; label: string }[];
};

type Receipt = {
  orderId: string;
  amountPaise: number;
  outcome: 'success' | 'failure' | 'pending';
  paidWith: { method: string; app: string };
  gateway: { mode: string; mid: string; simulated: boolean };
  resultInfo: { resultStatus: string; resultCode: string; resultMsg: string } | null;
  receipt: { txnId: string; bankTxnId: string; paidAt: string; amountPaise: number } | null;
  staged: { kind: string; state: string; reason: string }[];
};

const rupees = (paise: number) => `Rs ${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

export default function PayPage() {
  const [order, setOrder] = useState<Order | null>(null);
  const [stage, setStage] = useState<'start' | 'method' | 'app' | 'processing' | 'done'>('start');
  const [method, setMethod] = useState('upi');
  const [app, setApp] = useState('paytm');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const start = useCallback(async () => {
    setNote(null);
    try {
      const response = await fetch('/api/paytm/order', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ amountPaise: 189900, purpose: 'Stock cover premium' }),
      });
      const body = (await response.json()) as Order & { error?: string };
      if (!response.ok) {
        setNote(body.error ?? 'The order did not open.');
        return;
      }
      setOrder(body);
      setStage('method');
    } catch {
      setNote('The order did not open.');
    }
  }, []);

  const pay = useCallback(
    async (outcome: 'success' | 'failure' | 'pending') => {
      if (!order) return;
      setStage('processing');
      setNote(null);
      try {
        const response = await fetch('/api/paytm/complete', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ orderId: order.orderId, amountPaise: order.amountPaise, outcome, method, upiApp: app }),
        });
        const body = (await response.json()) as Receipt & { error?: string };
        if (!response.ok) {
          setNote(body.error ?? 'The payment did not finish.');
          setStage('done');
          return;
        }
        setReceipt(body);
        setStage('done');
      } catch {
        setNote('The payment did not finish.');
        setStage('done');
      }
    },
    [app, method, order],
  );

  return (
    <main>
      <p>
        <Link href="/app">Back to the account</Link>
      </p>

      {order?.gateway.simulated && (
        <p role="status">
          Simulated Paytm checkout. No money moves. The merchant id is {order.gateway.mid} in {order.gateway.mode} mode,
          and the gateway values on this screen come from the deployment configuration.
        </p>
      )}

      {stage === 'start' && (
        <section>
          <h1>Stock cover premium</h1>
          <p>{rupees(189900)} for the month</p>
          <button type="button" onClick={() => void start()}>
            Pay {rupees(189900)}
          </button>
          {note && <p role="alert">{note}</p>}
        </section>
      )}

      {stage === 'method' && order && (
        <section>
          <h1>{rupees(order.amountPaise)}</h1>
          <p>{order.purpose}</p>
          <p>Order {order.orderId}</p>
          <ul>
            {order.methods.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={method === m.id}
                  onClick={() => {
                    setMethod(m.id);
                    if (m.id === 'upi') setStage('app');
                  }}
                >
                  {m.label}
                </button>
                <span>{m.note}</span>
              </li>
            ))}
          </ul>
          {method !== 'upi' && (
            <button type="button" onClick={() => void pay('success')}>
              Pay {rupees(order.amountPaise)} by {method}
            </button>
          )}
        </section>
      )}

      {stage === 'app' && order && (
        <section>
          <h1>Choose a UPI app</h1>
          <p>You will be sent back to this shop after paying.</p>
          <ul>
            {order.upiApps.map((a) => (
              <li key={a.id}>
                <button type="button" aria-pressed={app === a.id} onClick={() => setApp(a.id)}>
                  {a.label}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => void pay('success')}>
            Pay {rupees(order.amountPaise)}
          </button>
          <button type="button" onClick={() => void pay('failure')}>
            Try a failed payment
          </button>
        </section>
      )}

      {stage === 'processing' && (
        <section>
          <h1>Processing</h1>
          <p>Do not close this screen.</p>
        </section>
      )}

      {stage === 'done' && (
        <section>
          {receipt?.receipt ? (
            <>
              <h1>Payment successful</h1>
              <p>{rupees(receipt.receipt.amountPaise)} paid</p>
              <dl>
                <dt>Paid with</dt>
                <dd>
                  {receipt.paidWith.method}
                  {receipt.paidWith.method === 'upi' ? ` · ${receipt.paidWith.app}` : ''}
                </dd>
                <dt>Paytm transaction id</dt>
                <dd>{receipt.receipt.txnId}</dd>
                <dt>Bank reference</dt>
                <dd>{receipt.receipt.bankTxnId}</dd>
                <dt>Order</dt>
                <dd>{receipt.orderId}</dd>
                <dt>Mode</dt>
                <dd>
                  {receipt.gateway.mode} · merchant {receipt.gateway.mid}
                  {receipt.gateway.simulated ? ' · simulated' : ''}
                </dd>
              </dl>
            </>
          ) : (
            <>
              <h1>Payment did not go through</h1>
              <p>
                {receipt?.resultInfo ? `${receipt.resultInfo.resultMsg} (code ${receipt.resultInfo.resultCode})` : note}
              </p>
              <p>Nothing was taken. You can start again.</p>
            </>
          )}

          {receipt?.staged.map((s) => (
            <p key={s.kind} role="note">
              <strong>{s.kind === 'refund' ? 'Refund' : 'Supplier payout'}: staged.</strong> {s.reason}
            </p>
          ))}

          <button type="button" onClick={() => { setStage('start'); setReceipt(null); setOrder(null); }}>
            Start again
          </button>
        </section>
      )}
    </main>
  );
}
