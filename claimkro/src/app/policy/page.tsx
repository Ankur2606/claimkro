import '@/app/cine.css';
import Link from 'next/link';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { IRDAI_CIRCULAR, TIMELINES } from '@/lib/domain/timelines';
import { rupees } from '@/lib/money';
import { DISCLAIMER } from '@/lib/copy';
import { getAccount } from '@/lib/auth/account';
import { RUN_TRUSTWORTHY } from '@/lib/demo/trust';
import { withDatabase } from '@/lib/db';
import { Seg } from '@/components/k/ui';

export const dynamic = 'force-dynamic';

/** The policy the demo shop holds, and the clocks that apply to a claim on it. */
export default async function PolicyPage({
  searchParams,
}: {
  searchParams: { view?: string };
}) {
  const view = ['schedule', 'clocks', 'clause'].includes(searchParams.view ?? '')
    ? (searchParams.view as string)
    : 'schedule';
  const account = await getAccount();
  const own = account
    ? await withDatabase((db) =>
        db.policy.findFirst({
          where: { merchantId: account.merchantId },
          orderBy: { createdAt: 'desc' },
          select: { insurer: true, policyNo: true, product: true, sumInsured: true, forgiveness: true, startsOn: true, endsOn: true },
        }),
      )
    : null;
  const run = buildDemoRun();
  const d = demoDetail();
  const policy = d.policy as {
    insurer: string; policy_no: string; sum_insured_rupees: number;
    basis: string; forgiveness_pct: number; cover: string;
  };
  const [from, to] = policy.cover.split(' to ');

  return (
    <div className="cine policy k-legal">
      <header className="shell nav">
        <Link href="/" className="wordmark">ClaimKro</Link>
        <nav className="links" aria-label="Sections">
          <Link href="/app">The number</Link>
          <Link href="/demo/clause">The clause</Link>
          <Link href="/claims">The demo shop</Link>
        </nav>
        <div className="right">
          <Link className="nav-link" href="/app">Back to the product</Link>
        </div>
      </header>

      <section className="shell demo-head">
        <p className="eyebrow">{own ? 'The policy · your shop' : 'The policy · demo shop'}</p>
        <h1>The cover on this shop, and the clocks on a claim</h1>
        <p className="demo-lede">
          The policy is the insurer&apos;s. ClaimKro reads it, prices the gap against the register
          and builds the evidence pack. It does not price, underwrite or issue cover.
        </p>
      </section>

      <section className="shell">
        <Seg
          label="Parts of the policy"
          items={[
            { label: 'The schedule', href: '/policy', active: view === 'schedule' },
            { label: 'The clocks', href: '/policy?view=clocks', active: view === 'clocks' },
            { label: 'The clause', href: '/policy?view=clause', active: view === 'clause' },
          ]}
        />
      </section>

      <section className="shell demo-block" hidden={view !== 'schedule'}>
        <h2>{own ? 'Your policy' : 'The schedule'}</h2>
        {own ? (
          <dl className="demo-figures">
            <div><dt>Insurer</dt><dd>{own.insurer}</dd></div>
            <div><dt>Policy number</dt><dd>{own.policyNo}</dd></div>
            <div><dt>Sum insured</dt><dd>{rupees(own.sumInsured)}</dd></div>
            <div><dt>Cover</dt><dd>{own.startsOn.toISOString().slice(0, 10)} to {own.endsOn.toISOString().slice(0, 10)}</dd></div>
            <div><dt>Basis</dt><dd>{own.product}</dd></div>
            <div><dt>Band</dt><dd>{Math.round(own.forgiveness * 100)} percent</dd></div>
          </dl>
        ) : (
        <dl className="demo-figures">
          <div><dt>Insurer</dt><dd>{policy.insurer}</dd></div>
          <div><dt>Policy number</dt><dd>{policy.policy_no}</dd></div>
          <div><dt>Sum insured</dt><dd>{RUN_TRUSTWORTHY ? rupees(Math.round(policy.sum_insured_rupees * 100)) : 'Being rebuilt'}</dd></div>
          <div><dt>Cover</dt><dd>{from} to {to}</dd></div>
          <div><dt>Basis</dt><dd>{policy.basis}</dd></div>
          <div><dt>Band</dt><dd>{policy.forgiveness_pct} percent</dd></div>
          <div><dt>Register value at the last sweep</dt><dd>{RUN_TRUSTWORTHY ? rupees(run.register.value_paise) : 'Being rebuilt'}</dd></div>
          <div><dt>Carried on a total loss</dt><dd className="deficit">{RUN_TRUSTWORTHY ? rupees(run.cover.carried_paise) : 'Being rebuilt'}</dd></div>
        </dl>
        )}
        {own ? null : (
          <p className="demo-note">
            This is the example shop. Sign in as a merchant to see your own policy and your own register.
          </p>
        )}
        <p className="demo-note" style={{ marginBottom: 12 }}>
          <Link href="/pay" className="pay-link">What cover costs</Link>
        </p>
      </section>

      <section className="shell demo-block" hidden={view !== 'clocks'}>
        <h2>The regulator&apos;s clocks</h2>
        <p className="demo-note">
          {IRDAI_CIRCULAR.name}, {IRDAI_CIRCULAR.reference}, dated {IRDAI_CIRCULAR.dated}.
        </p>
        <ul className="demo-checks">
          {TIMELINES.map((t) => (
            <li key={t.key}>
              <span className="demo-check-name">{t.label}</span>
              <span className="demo-check-reason">{t.detail}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="shell demo-block" hidden={view !== 'clause'}>
        <h2>What ClaimKro is not</h2>
        <p className="demo-note">{DISCLAIMER}</p>
        <p className="demo-note">
          The demo merchant and its ninety days of payments are synthetic. Three of the ten checks
          have no third party source and say SAMPLE. The sweep in this demo is a real harness run read
          by the model, and the accuracy figures come from the thirty committed cases scored by the
          same reader.
        </p>
      </section>

      <footer className="foot">
        <div className="shell">
          <div className="cols">
            <div>
              <Link href="/app">The product</Link>
              <Link href="/claims">The demo shop</Link>
            </div>
            <div>Nothing here is submitted to Paytm.</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
