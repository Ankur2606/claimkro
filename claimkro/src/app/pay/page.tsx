'use client';

/**
 * The payment sheet, as behaviour.
 *
 * The order of screens is Paytm's: the amount and the merchant first, then the
 * method sheet, then the UPI app choice, then processing, then the receipt with
 * its two identifiers. The states, the words and the staged rows are the build
 * agent's, kept exactly; the surface is the app's.
 *
 * Every value that would come from the gateway is read from the order response,
 * which reads paytmConfig(). Nothing is typed into this file, so going live is
 * PAYTM_MODE, PAYTM_MID and PAYTM_MERCHANT_KEY on the deployment.
 */
import { useCallback, useState } from 'react';
import Link from 'next/link';
import { Wordmark } from '@/components/mark';
import { rupees as money } from '@/lib/money';
import s from './pay.module.css';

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

const rupees = (paise: number) => money(paise);

/** A long id reads as one number in groups, so a break falls on a group
 *  boundary or not at all rather than splitting it into two stacked fields. */
const group = (value: string, size = 8) => value.replace(new RegExp(`(.{${size}})`, 'g'), '$1 ').trim();

/** A configuration value that was never set is not a fact about the payment,
 *  so it never reaches the screen. */
const realId = (value: string | undefined | null) =>
  value && !/UNSET|PLACEHOLDER|undefined|null/i.test(value) ? value : null;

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
    <div className={`g ${s.page}`}>
      <header className={s.bar}>
        <Link href="/app" className={s.mark} aria-label="ClaimKro">
          <Wordmark size={24} />
        </Link>
        <Link href="/app" className={s.ghost}>
          Back to the app
        </Link>
      </header>

      <main className={s.shell}>
        {order?.gateway.simulated && (
          <p role="status" className={s.sim}>
            Simulated Paytm checkout. No money moves.{' '}
            {realId(order.gateway.mid)
              ? `The merchant id is ${realId(order.gateway.mid)} in ${order.gateway.mode} mode, and the gateway values on this screen come from the deployment configuration.`
              : 'The gateway values on this screen come from the deployment configuration.'}
          </p>
        )}

        {stage === 'start' && (
          <section className={s.card}>
            <p className={s.label}>Stock cover premium</p>
            <p className={s.figure}>{rupees(189900)}</p>
            <p className={s.state}>For the month.</p>
            <button type="button" className={s.clay} onClick={() => void start()}>
              Pay {rupees(189900)}
            </button>
            {note && (
              <p role="alert" className={s.error}>
                {note}
              </p>
            )}
          </section>
        )}

        {stage === 'method' && order && (
          <section className={s.card}>
            <p className={s.figure}>{rupees(order.amountPaise)}</p>
            <p className={s.state}>{order.purpose}</p>
            <p className={s.tiny}>Order {order.orderId}</p>
            <ul className={s.rows}>
              {order.methods.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    aria-pressed={method === m.id}
                    className={method === m.id ? `${s.row} ${s.rowOn}` : s.row}
                    onClick={() => {
                      setMethod(m.id);
                      if (m.id === 'upi') setStage('app');
                    }}
                  >
                    <span className={s.rowLabel}>{m.label}</span>
                    <span className={s.rowNote}>{m.note}</span>
                    <span className={method === m.id ? s.dotOn : s.dot} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            {method !== 'upi' && (
              <button type="button" className={s.clay} onClick={() => void pay('success')}>
                Pay {rupees(order.amountPaise)} by {method}
              </button>
            )}
          </section>
        )}

        {stage === 'app' && order && (
          <section className={s.card}>
            <p className={s.label}>Choose a UPI app</p>
            <p className={s.state}>You will be sent back to this shop after paying.</p>
            <ul className={s.apps}>
              {order.upiApps.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    aria-pressed={app === a.id}
                    className={app === a.id ? `${s.app} ${s.appOn}` : s.app}
                    onClick={() => setApp(a.id)}
                  >
                    {a.label}
                  </button>
                </li>
              ))}
            </ul>
            <div className={s.actions}>
              <button type="button" className={s.clay} onClick={() => void pay('success')}>
                Pay {rupees(order.amountPaise)}
              </button>
              <button type="button" className={s.quiet} onClick={() => void pay('failure')}>
                Try a failed payment
              </button>
            </div>
          </section>
        )}

        {stage === 'processing' && (
          <section className={s.card}>
            <p className={s.figure}>
              <span className={s.pulse} aria-hidden="true" />
              Processing
            </p>
            <p className={s.state}>Do not close this screen.</p>
          </section>
        )}

        {stage === 'done' && (
          <section className={s.card}>
            {receipt?.receipt ? (
              <>
                <p className={s.label}>Payment successful</p>
                <p className={s.figure}>{rupees(receipt.receipt.amountPaise)} paid</p>
                <dl className={s.sheet}>
                  <div>
                    <dt>Paid with</dt>
                    <dd>
                      {receipt.paidWith.method}
                      {receipt.paidWith.method === 'upi' ? ` · ${receipt.paidWith.app}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>Paytm transaction id</dt>
                    <dd className={s.mono}>{group(receipt.receipt.txnId)}</dd>
                  </div>
                  <div>
                    <dt>Bank reference</dt>
                    <dd className={s.mono}>{group(receipt.receipt.bankTxnId, 4)}</dd>
                  </div>
                  <div>
                    <dt>Order</dt>
                    <dd className={s.mono}>{receipt.orderId}</dd>
                  </div>
                  <div>
                    <dt>Mode</dt>
                    <dd>
                      {receipt.gateway.mode}
                      {realId(receipt.gateway.mid) ? ` · merchant ${realId(receipt.gateway.mid)}` : ''}
                      {receipt.gateway.simulated ? ' · simulated' : ''}
                    </dd>
                  </div>
                </dl>
                <p className={s.simNote}>Simulated checkout. No money moves.</p>
              </>
            ) : (
              <>
                <p className={s.label}>Payment did not go through</p>
                <p className={s.state}>
                  {receipt?.resultInfo ? `${receipt.resultInfo.resultMsg} (code ${receipt.resultInfo.resultCode})` : note}
                </p>
                <p className={s.state}>Nothing was taken. You can start again.</p>
              </>
            )}

            {receipt?.staged.map((st) => (
              <p key={st.kind} role="note" className={s.staged}>
                <strong>{st.kind === 'refund' ? 'Refund' : 'Supplier payout'}: staged.</strong> {st.reason}
              </p>
            ))}

            <button
              type="button"
              className={s.quiet}
              onClick={() => {
                setStage('start');
                setReceipt(null);
                setOrder(null);
              }}
            >
              Start again
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
