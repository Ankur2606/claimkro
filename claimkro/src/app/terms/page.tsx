import '@/app/cine.css';
import Link from 'next/link';
import { buildDemoRun } from '@/lib/demo/run';
import { IRDAI_CIRCULAR } from '@/lib/domain/timelines';
import { DISCLAIMER } from '@/lib/copy';

export const dynamic = 'force-dynamic';

export default function TermsPage() {
  const run = buildDemoRun();

  return (
    <div className="cine legal k-legal">
      <header className="shell nav">
        <Link href="/" className="wordmark">ClaimKro</Link>
        <nav className="links" aria-label="Sections">
          <Link href="/demo#number">The number</Link>
          <Link href="/demo#clause">The clause</Link>
          <Link href="/demo/pack">The demo shop</Link>
        </nav>
        <div className="right">
          <Link className="nav-link" href="/demo">Back to the product</Link>
        </div>
      </header>

      <section className="shell demo-head">
        <p className="eyebrow">Terms</p>
        <h1>What this product does, and what it leaves to other people</h1>
        <p className="demo-lede">
          The policy is not ours, the decision on a claim is not ours, and the signature on the sum
          insured is not ours. Everything below follows from those three sentences.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>What ClaimKro is</h2>
        <p className="demo-note">
          A technology layer over a stock policy a merchant already holds. It reads the policy,
          prices the gap between the stock and the cover, builds the evidence pack a claim needs, and
          routes that pack to a surveyor.
        </p>
        <p className="demo-note">{DISCLAIMER}</p>
      </section>

      <section className="shell demo-block">
        <h2>What it does not do</h2>
        <p className="demo-note">
          It does not price, underwrite, issue or vary cover. It does not decide a claim, admit
          liability, or promise a settlement. It does not act as an insurer, as a broker or as a
          surveyor. It does not sign anything on the merchant&apos;s behalf.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>The owner signs</h2>
        <p className="demo-note">
          The sum insured is signed by the owner of the shop. A broker cannot sign it for him, and
          neither can this product. The surveyor line on a pack stays empty until a surveyor signs it,
          which is why it is printed as an empty line rather than left out.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>The pack is a record, not a report</h2>
        <p className="demo-note">
          The pack states what the merchant&apos;s own record showed before the loss and what the
          sweep saw. The cause and date of the loss are the surveyor&apos;s finding. Salvage is not
          netted. Stock is stated at cost, not at market value. Where the pack cannot answer, it says
          so in the pack.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>The clocks</h2>
        <p className="demo-note">
          The claim timelines quoted on this site are the regulator&apos;s, from the{' '}
          {IRDAI_CIRCULAR.name}, {IRDAI_CIRCULAR.reference}, dated {IRDAI_CIRCULAR.dated}. They bind
          the insurer and the surveyor. This product does not extend them and cannot shorten them.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>The demo shop</h2>
        <p className="demo-note">
          The merchant, the shelves and the ninety days of payments are synthetic, built to exercise
          the product. The register value of {run.shop.name} is computed from those synthetic shelves
          and is not a real shop&apos;s stock. The sweep in this demo is a real harness run read by a vision
          model, and the accuracy figures come from thirty test shelves measured on the offline detector.
          Nothing here is submitted to Paytm.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>No advice</h2>
        <p className="demo-note">
          Nothing on this site is insurance, legal, tax or accounting advice. The arithmetic shows
          what the clause in a policy does to a claim. Whether to raise a sum insured, and by how
          much, is the merchant&apos;s decision, taken with his own adviser.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>Changes and law</h2>
        <p className="demo-note">
          This page changes with the product, and the date at the foot says when it last did. Indian
          law applies. These terms sit alongside the insurer&apos;s policy wording and the broker&apos;s
          own terms, and neither of those is replaced by anything written here.
        </p>
      </section>

      <footer className="foot">
        <div className="shell">
          <div className="cols">
            <div>
              <Link href="/policy">Policy</Link>
              <Link href="/sources">Sources</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/demo/pack">The demo shop</Link>
            </div>
            <div>Last changed 16 December 2026.</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
