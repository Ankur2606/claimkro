import '@/app/cine.css';
import Link from 'next/link';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { IRDAI_CIRCULAR } from '@/lib/domain/timelines';
import { rupees } from '@/lib/money';
import { RUN_TRUSTWORTHY } from '@/lib/demo/trust';
import { DISCLAIMER } from '@/lib/copy';

export const dynamic = 'force-dynamic';

const BENCHMARK = {
  title: 'Precise Detection in Densely Packed Scenes',
  authors: 'Eran Goldman, Roei Herzig, Aviv Eisenschtat, Oria Ratzon, Itsik Levi, Jacob Goldberger and Tal Hassner',
  venue: 'CVPR 2019',
  url: 'https://arxiv.org/abs/1904.00853',
  density: '147.4 items on an average image',
  error: 'a mean counting error of about sixteen items per image',
};

/** Every figure the page prints, with the thing it came out of. */
export default function SourcesPage() {
  const run = buildDemoRun();
  // Purchases and sales come from the reconciliation inside the same run the
  // register comes from, so the ledger trail and the register cannot describe
  // two different shops.
  const recon = (demoDetail().harness as unknown as { reconciliation?: { purchasesValuePaise?: number; salesValuePaise?: number } }).reconciliation ?? {};
  const paidPaise = Number(recon.purchasesValuePaise ?? 0);
  const bankedPaise = Number(recon.salesValuePaise ?? 0);

  const rows: { what: string; where: string; kind: string }[] = [
    {
      what: RUN_TRUSTWORTHY ? `Register value, ${rupees(run.register.value_paise)}` : 'Register value',
      where: `${run.sweep.lines} lines priced from ${run.sweep.captures} shelf captures, at cost, each line carrying the detector's own confidence. ${run.sweep.held} lines were held rather than priced.`,
      kind: 'Measured',
    },
    {
      what: RUN_TRUSTWORTHY ? `Register range, ${rupees(run.register.band_low_paise)} to ${rupees(run.register.band_high_paise)}` : 'Register range',
      where: 'Built line by line from that confidence, so an unsure line widens the range instead of counting at face value.',
      kind: 'Measured',
    },
    {
      what: RUN_TRUSTWORTHY ? `Cover, ${rupees(run.cover.stated_paise)}` : 'Cover',
      where: 'The policy schedule the insurer issued for this shop.',
      kind: 'Policy',
    },
    {
      what: RUN_TRUSTWORTHY ? `Carried on a total loss, ${rupees(run.cover.carried_paise)}` : 'Carried on a total loss',
      where: "The register less the cover. On a total loss the sum insured is the ceiling, so the whole gap is the merchant's.",
      kind: 'Arithmetic',
    },
    {
      what: RUN_TRUSTWORTHY ? `Average clause deduction, ${rupees(run.cover.average_clause_deduction_paise)}` : 'Average clause deduction',
      where: 'The average clause on a claim at full register value, with the fifteen percent band the standard shop product carries. This is a different number from the carried figure and is labelled as such wherever it appears.',
      kind: 'Policy',
    },
    {
      what: RUN_TRUSTWORTHY ? `Purchases, ${rupees(paidPaise)} over ninety days` : 'Purchases over ninety days',
      where: 'Supplier payments out of the Paytm merchant account the shop already holds, each with its invoice reference.',
      kind: 'Ledger',
    },
    {
      what: RUN_TRUSTWORTHY ? `Settlements, ${rupees(bankedPaise)} over ninety days` : 'Settlements over ninety days',
      where: 'Paytm settlements into the same account over the same window. Cash takings never appear here, which is why the two trails are not expected to meet.',
      kind: 'Ledger',
    },
    {
      what: 'Shrinkage on a line',
      where: 'The ledger quantity against the shelf count. A line with no ledger entry is unrecorded rather than lost, and a line the detector would not price is held for the owner.',
      kind: 'Measured',
    },
    {
      what: RUN_TRUSTWORTHY ? `The proof numbers, ${run.proof.cases} cases` : 'The proof numbers',
      where: RUN_TRUSTWORTHY
        ? 'Thirty synthetic shelves, each a photograph with its own ground truth file, scored through the same pipeline the product runs. The reader that scored them is named beside every figure, and anyone can reproduce the figures from a clone of the repository.'
        : 'The cases are synthetic shelves scored by an offline detector, so the case count, the recall, the variance and the wrong SKU figure are withdrawn from this page until the eval is re-run on real shelves with the reader the product uses.',
      kind: 'Measured',
    },
    {
      what: 'The clocks on a claim',
      where: `${IRDAI_CIRCULAR.name}, ${IRDAI_CIRCULAR.reference}, dated ${IRDAI_CIRCULAR.dated}.`,
      kind: 'Regulator',
    },
    {
      what: 'Why no count is printed',
      where: 'The standard benchmark for packed retail shelves holds 147.4 items on an average image, and the strongest baseline reported on it counts to a mean error of about sixteen items per image. That error is the reason the page refuses to print a count of its own.',
      kind: 'Benchmark',
    },
  ];

  const placeholders: { what: string; state: string }[] = [
    {
      what: 'Face blurring',
      state: 'The footer says faces are blurred on capture. No capture in this build was tested for it, so it stands as a behaviour and not as a measurement.',
    },
    {
      what: 'Salvage',
      state: 'Not netted in any figure here. A surveyor nets it after the loss.',
    },
    {
      what: 'Cause and date of the loss',
      state: "The surveyor's finding, not this pack's. The pack states what it saw and leaves the finding where it belongs.",
    },
    {
      what: 'Market value',
      state: 'The register is at cost. A market valuation is a different number and is not on this page.',
    },
    {
      what: 'A third party price',
      state: 'The price check has no third party source, so it says SAMPLE and passes nothing off as verified.',
    },
    {
      what: 'A random video',
      state: 'The check is wired and had nothing to test in this run, so it says SAMPLE.',
    },
    {
      what: 'A small clean claim',
      state: 'The fast route is wired and this claim does not qualify for it, so it says SAMPLE.',
    },
  ];

  return (
    <div className="cine legal k-legal">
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
        <p className="eyebrow">Sources</p>
        <h1>Every number on the page, and the thing it came out of</h1>
        <p className="demo-lede">
          A figure a merchant cannot trace is a figure he has to take on trust. These are the sources
          behind the ones this page prints, in the order they appear, and then the seven that are
          placeholders rather than sources.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>The figures</h2>
        <div className="src-list">
          {rows.map((r) => (
            <div className="src-row" key={r.what}>
              <p className="src-what">{r.what}</p>
              <p className="src-where">{r.where}</p>
              <p className="src-how">{r.kind}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="shell demo-block">
        <h2>The benchmark</h2>
        <p className="demo-note">
          {BENCHMARK.authors}, <em>{BENCHMARK.title}</em>, {BENCHMARK.venue}.{' '}
          <a href={BENCHMARK.url}>{BENCHMARK.url}</a>
        </p>
        <p className="demo-note">
          It is cited for how hard a packed shelf is to count, not for this product&apos;s accuracy.
          The dataset holds 11,762 images at {BENCHMARK.density}, and the strongest baseline the paper
          reports carries {BENCHMARK.error}. Nothing on this page claims to beat that number.
        </p>
      </section>

      <section className="shell demo-block">
        <h2>Seven placeholders, kept at the foot</h2>
        <p className="demo-note">
          Each of these is a thing a reader might expect to find a source for, and each one is
          missing. They are listed here rather than left to look sourced.
        </p>
        <div className="src-list">
          {placeholders.map((p) => (
            <div className="src-row" key={p.what}>
              <p className="src-what">{p.what}</p>
              <p className="src-where">{p.state}</p>
              <p className="src-how">Placeholder</p>
            </div>
          ))}
        </div>
      </section>

      <section className="shell demo-block">
        <h2>What this page is not</h2>
        <p className="demo-note">
          It is not a promise about the figure an insurer or a surveyor will reach. It says where each
          number on the page came from, so that a reader can check it against the same source.
        </p>
        <p className="demo-note">{DISCLAIMER}</p>
      </section>

      <footer className="foot">
        <div className="shell">
          <div className="cols">
            <div>
              <Link href="/policy">Policy</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <Link href="/claims">The demo shop</Link>
            </div>
            <div>Nothing here is submitted to Paytm.</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
