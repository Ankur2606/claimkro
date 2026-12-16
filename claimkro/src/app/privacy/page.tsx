import '@/app/cine.css';
import Link from 'next/link';
import { DISCLAIMER } from '@/lib/copy';

export const dynamic = 'force-dynamic';

const HELD: { what: string; detail: string }[] = [
  { what: 'Sign in', detail: 'A phone number, and a one time code sent to it. No password.' },
  { what: 'Your shops', detail: 'Name, city, and the Paytm merchant id of each shop you register.' },
  {
    what: 'The policy',
    detail: 'Insurer, policy number, sum insured, the dates, and the sum insured you sign if you raise it.',
  },
  {
    what: 'Payments',
    detail: 'Supplier, amount, date and the bank reference for each payment inside the ninety day window.',
  },
  {
    what: 'Sweeps',
    detail: 'The shelf captures, the lines priced from them, and the register value and band that come out.',
  },
  {
    what: 'Claims',
    detail: 'The loss date and type, the evidence files with their hashes, and the result of each check.',
  },
  {
    what: 'The assistant trail',
    detail: 'Each step it took, the tool it called, and how long that took, so a claim can be read back.',
  },
];

export default function PrivacyPage() {
  return (
    <div className="cine legal">
      <header className="shell nav">
        <Link href="/" className="wordmark">ClaimKro</Link>
        <nav className="links" aria-label="Sections">
          <Link href="/#number">The number</Link>
          <Link href="/#clause">The clause</Link>
          <Link href="/demo">The demo shop</Link>
        </nav>
        <div className="right">
          <Link className="nav-link" href="/">Back to the page</Link>
        </div>
      </header>

      <section className="shell demo-head">
        <p className="eyebrow">Privacy</p>
        <h1>What this build holds, where it sits, and how long it stays</h1>
        <p className="demo-lede">
          Written to be true of the code in the repository rather than of the product it is becoming.
          Where the two differ, this page says which one it is describing.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>Today, in this build</h2>
        <p className="demo-note">
          There is no account, no upload and no database. The demo shop runs on a fixture committed to
          the repository, and every figure is recomputed from it on the server each time the page
          loads. Nothing you type is stored, because nothing you can type is sent anywhere.
        </p>
        <p className="demo-note">
          The host keeps ordinary request logs for the paths that were requested, and that is all this
          build keeps about a visitor. The detector runs on the same server as the page and spends no
          tokens, so no photograph leaves the deployment.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>What the data model holds, when accounts open</h2>
        <p className="demo-note">
          This section describes the tables in the repository. No account exists yet, so nothing in
          this list is held today.
        </p>
        <dl className="demo-figures legal-two">
          {HELD.map((h) => (
            <div key={h.what}>
              <dt>{h.what}</dt>
              <dd>{h.detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="shell demo-block">
        <h2>Where it sits</h2>
        <p className="demo-note">
          One Postgres database and one object store, both on Supabase. The rows go to the database,
          the captures go to the object store, and the two are joined by the sweep id. There is no
          other copy and no analytics tool sitting beside it.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>How long it stays</h2>
        <p className="demo-note">
          A sweep and the register it produces are kept for the policy term plus three years, because
          a claim on that policy can still be argued in that window. A sealed pack is kept the same
          way, since the pack is the evidence the claim rests on. A payment line is kept while the
          shop is registered.
        </p>
        <p className="demo-note">
          Deleting a shop deletes its sweeps, its registers and its packs. What remains is the payment
          reference the bank already holds, which this product never owned.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>Who sees it</h2>
        <p className="demo-note">
          You do. On a claim, the pack goes to the surveyor you send it to, and the insurer sees it
          through that surveyor. Nobody else reads it. It is not sold, it is not used to build an
          advertising profile, and no capture from this product is used to train a model.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>What it never holds</h2>
        <p className="demo-note">
          Your Aadhaar number, your card number, and your face. The card stays with Paytm, the
          identity documents stay where they were produced, and faces are blurred on capture. The
          surveyor&apos;s line on a pack stays empty until a surveyor signs it.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>Getting your data out</h2>
        <p className="demo-note">
          There is no export button and no delete button yet, because there are no accounts yet. Both
          exist before the first account does, and this page names the person who answers a data
          request at the same time.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>The law</h2>
        <p className="demo-note">
          The Digital Personal Data Protection Act, 2023, and the Rules notified on 13 November 2025.
          The duties on a data fiduciary start on 13 May 2027 under G.S.R. 843(E). This product says
          ready, not compliant, and the difference between those two words is the whole point of
          saying it.
        </p>
        <p className="demo-note">{DISCLAIMER}</p>
      </section>

      <footer className="foot">
        <div className="shell">
          <div className="cols">
            <div>
              <Link href="/policy">Policy</Link>
              <Link href="/sources">Sources</Link>
              <Link href="/terms">Terms</Link>
              <Link href="/demo">The demo shop</Link>
            </div>
            <div>Last changed 16 December 2026.</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
