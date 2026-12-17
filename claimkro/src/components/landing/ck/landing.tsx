import Link from 'next/link';
import { Camera, Check, FileCheck2, Fingerprint, Images, MapPin, ShieldCheck, X } from 'lucide-react';
import { Wordmark } from '@/components/mark';
import { ThemeSwitch } from './theme-toggle';

/**
 * The landing page.
 *
 * No screenshots of the app. The product is shown the way it is built: the
 * real shelf photographs from the sample shop's five-bay sweep, and the
 * register, the cover and the gap drawn as live cards from the stored run.
 *
 * Every figure on it is either the sample shop's stored run (recomputed on this
 * load) or one of the sourced market figures in the footer. Nothing is typed
 * into markup by hand, and there is no logo wall, testimonial or savings claim
 * anywhere on the page, because there is no evidence for one.
 */

export type LandingLine = { name: string; qty: number; cost: number | null; held: boolean };

export type LandingFigures = {
  register: number;
  bandLow: number;
  bandHigh: number;
  cover: number;
  carried: number;
  shortfallPct: number;
  insurer: string;
  policyNo: string;
  coverFrom: string;
  coverTo: string;
  shop: string;
  city: string;
  runDate: string;
  captures: number;
  lines: number;
  priced: number;
  held: number;
  sample: LandingLine[];
};

const inr = (paise: number) => '₹' + Math.round(paise / 100).toLocaleString('en-IN');
const rupees = (r: number) => '₹' + r.toLocaleString('en-IN');

const BAYS = [1, 2, 3, 4, 5].map((n) => '/reference/bay-0' + n + '.jpg');

export function Landing({ figures }: { figures: LandingFigures }) {
  const coveredExact = ((figures.cover / figures.register) * 100).toFixed(1);
  const aboveExact = (100 - (figures.cover / figures.register) * 100).toFixed(1);
  const coveredW = ((figures.cover / figures.register) * 100).toFixed(2) + '%';
  const pricedW = ((figures.priced / figures.lines) * 100).toFixed(2) + '%';

  const CoverBar = ({ big = false }: { big?: boolean }) => (
    <div
      className={'ck-bar' + (big ? ' is-big' : '')}
      role="img"
      aria-label={coveredExact + ' percent of the stock value is covered, ' + aboveExact + ' percent sits above the cover.'}
    >
      <i className="is-covered" style={{ width: coveredW }} />
      <i className="is-above" />
    </div>
  );

  const claimSteps = [
    ['Damaged quantities', 'The owner selects quantities against the saved register.'],
    ['Supplier cost per line', 'The same cost the register was priced at, not a shelf price.'],
    [
      'Upper limit',
      'The lower of the damaged stock cost and the stated sum insured. Nothing above either number is claimed.',
    ],
    ['Checks before sealing', 'The claim checks run, and each result is kept with the file.'],
    ['Sealed file', 'Fingerprinted, with the register it was built from named in it.'],
    ['Export', 'A draft the owner takes to the surveyor. Nothing is sent to an insurer.'],
  ];

  return (
    <div className="ckl" data-ck="dark">
      <header className="ck-head">
        <nav className="ck-wrap ck-nav" aria-label="ClaimKro">
          <Link href="/" className="ck-nav-mark" aria-label="ClaimKro, home">
            <Wordmark size={26} />
          </Link>
          <div className="ck-nav-links">
            <a href="#comparison">The comparison</a>
            <a href="#record">The record</a>
            <a href="#claim">The claim</a>
            <a href="#boundary">The boundary</a>
          </div>
          <div className="ck-nav-right">
            <ThemeSwitch />
            <a className="ck-btn is-small" href="/api/auth/demo?next=/app">
              Open the sample shop
            </a>
          </div>
        </nav>
      </header>

      <main>
        {/* hero: the copy, and the real shelf with the record laid over it */}
        <section className="ck-hero">
          <div className="ck-wrap ck-hero-grid">
            <div className="ck-hero-copy">
              <p className="ck-pill">Paytm Build for India · Theme 4.3</p>
              <h1 className="ck-h1">The sum insured is a <em>guess</em>.</h1>
              <p className="ck-lede">
                ClaimKro photographs the shelf, prices the stock at what the supplier charged, and shows how much of
                that stock the cover on file leaves out.
              </p>
              <div className="ck-actions">
                <a className="ck-btn" href="/api/auth/demo?next=/app">
                  Open the sample shop
                </a>
                <a className="ck-btn-ghost" href="#record">
                  See the four steps <span aria-hidden="true">→</span>
                </a>
              </div>
              <p className="ck-note">
                Sample shop: {figures.shop}, {figures.city}. No sign up, nothing submitted.
              </p>
            </div>

            <figure className="ck-stage">
              <div className="ck-stage-photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={BAYS[0]}
                  alt={'Bay 01 of ' + figures.shop + ': packed shelves of tea, biscuits and staples under a tube light.'}
                  width={1448}
                  height={1086}
                  decoding="async"
                  fetchPriority="high"
                />
                <span className="ck-scan" aria-hidden="true" />
              </div>

              <div className="ck-float ck-float-stock">
                <span className="ck-k">Stock at cost</span>
                <span className="ck-v">{inr(figures.register)}</span>
                <span className="ck-s">
                  {figures.captures} frames · {figures.lines} lines read
                </span>
              </div>

              <div className="ck-float ck-float-cover">
                <div className="ck-float-row">
                  <span className="ck-k">Sum insured</span>
                  <span className="ck-v-sm">{inr(figures.cover)}</span>
                </div>
                <CoverBar />
                <div className="ck-float-row ck-s">
                  <span>
                    <b className="t-ok">{coveredExact}%</b> covered
                  </span>
                  <span>
                    <b className="t-warn">{aboveExact}%</b> above
                  </span>
                </div>
              </div>

              <div className="ck-float ck-float-gap">
                <span className="ck-k">Above cover</span>
                <span className="ck-v">{inr(figures.carried)}</span>
                <span className="ck-s">Carried by the shop, not by the policy.</span>
              </div>

              <figcaption className="ck-cap">
                {figures.shop}, sweep of {figures.runDate}.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* one sweep, in four figures */}
        <section className="ck-wrap ck-strip-sec" aria-label="One sweep, in four figures">
          <div className="ck-strip">
            <div className="ck-stat">
              <span className="ck-stat-v">{figures.captures}</span>
              <span className="ck-stat-k">Frames per sweep</span>
              <span className="ck-stat-n">
                The capture screen allows up to five frames that do not overlap. A clip contributes one still.
              </span>
            </div>
            <div className="ck-stat">
              <span className="ck-stat-v">{figures.lines}</span>
              <span className="ck-stat-k">Lines read</span>
              <span className="ck-stat-n">Every pack on those frames, named or held.</span>
            </div>
            <div className="ck-stat">
              <span className="ck-stat-v t-held">{figures.held}</span>
              <span className="ck-stat-k">Held for the owner</span>
              <span className="ck-stat-n">
                A line the reader cannot place becomes a question, and the register stops there.
              </span>
            </div>
            <div className="ck-stat">
              <span className="ck-stat-v">{inr(figures.register)}</span>
              <span className="ck-stat-k">Register at cost</span>
              <span className="ck-stat-n">Priced at the supplier’s cost, not at the shelf price.</span>
            </div>
          </div>
          <p className="ck-src">
            All four are the sample shop’s stored five-bay run of {figures.runDate}, recomputed on this page.
          </p>
        </section>

        {/* the comparison, on the cream ground */}
        <section className="ck-cream" id="comparison">
          <div className="ck-wrap">
            <div className="ck-head-2">
              <p className="ck-eyebrow">The comparison</p>
              <h2 className="ck-h2">Your stock. Your cover.</h2>
              <p className="ck-body">
                A kirana holds Rs 2 to 3 lakh of stock and states a sum insured once a year. The two numbers are rarely
                set against each other, and the difference is the shopkeeper’s own money.
              </p>
            </div>

            <div className="ck-compare">
              <div className="ck-compare-top">
                <p className="ck-eyebrow">
                  {figures.shop} · {figures.runDate}
                </p>
                <p className="ck-small">
                  The register priced at cost, the cover on file, and the gap between them. This is the one screen the
                  shopkeeper has never been shown.
                </p>
              </div>

              <div className="ck-figs">
                <div className="ck-fig">
                  <span className="ck-k">Stock at cost</span>
                  <span className="ck-fig-v">{inr(figures.register)}</span>
                  <span className="ck-chip">
                    Register range {inr(figures.bandLow)} to {inr(figures.bandHigh)}
                  </span>
                  <span className="ck-small">Built line by line from what the reader could place.</span>
                </div>
                <div className="ck-fig">
                  <span className="ck-k">Sum insured</span>
                  <span className="ck-fig-v">{inr(figures.cover)}</span>
                  <span className="ck-chip">
                    {figures.insurer} · {figures.policyNo}
                  </span>
                  <span className="ck-small">
                    Cover {figures.coverFrom} to {figures.coverTo}, on file.
                  </span>
                </div>
                <div className="ck-fig is-gap">
                  <span className="ck-k">Above cover</span>
                  <span className="ck-fig-v">{inr(figures.carried)}</span>
                  <span className="ck-chip is-warn">{figures.shortfallPct.toFixed(1)}% of the stock value</span>
                  <span className="ck-small">Carried by the shop, not by the policy.</span>
                </div>
              </div>

              <CoverBar big />
              <div className="ck-legend">
                <span>
                  <i className="dot is-covered" />
                  <b>{coveredExact}%</b> covered · {inr(figures.cover)}
                </span>
                <span>
                  <i className="dot is-above" />
                  <b>{aboveExact}%</b> above cover · {inr(figures.carried)}
                </span>
              </div>

              <div className="ck-compare-foot">
                <p>
                  This compares the value of the stock with the cover on file. It is not an estimate of what a claim
                  would pay.
                </p>
                <p className="ck-src">
                  The sample shop’s stored run, priced at supplier cost, recomputed on this page. Cover and policy
                  number from the policy on file.
                </p>
              </div>
            </div>

            <div className="ck-market">
              <div className="ck-market-cell">
                <span className="ck-market-v">13 million</span>
                <span className="ck-market-k">Kirana and neighbourhood stores</span>
                <span className="ck-src">Invest India, 2021.</span>
              </div>
              <div className="ck-market-cell">
                <span className="ck-market-v">80 to 85%</span>
                <span className="ck-market-k">Of MSMEs hold no insurance</span>
                <span className="ck-src">ETBFSI, June 2026.</span>
              </div>
              <div className="ck-market-cell">
                <span className="ck-market-v">Rs 2 to 3 lakh</span>
                <span className="ck-market-k">Stock a kirana holds</span>
                <span className="ck-src">Estimate carried in the Paytm Build for India brief.</span>
              </div>
            </div>
          </div>
        </section>

        {/* the record: four states of one record, drawn rather than screenshotted */}
        <section className="ck-sec" id="record">
          <div className="ck-wrap">
            <div className="ck-head-2">
              <p className="ck-eyebrow">The record</p>
              <h2 className="ck-h2">One sweep, four states of the same record.</h2>
              <p className="ck-body">
                The photographs become lines, the lines become a register, the register becomes the comparison. The
                owner only confirms the lines the reader is unsure of; prices come from the supplier payments.
              </p>
            </div>

            <div className="ck-bento">
              <article className="ck-tile is-wide">
                <div className="ck-tile-text">
                  <span className="ck-step">01</span>
                  <h3 className="ck-h3">The shelf</h3>
                  <p className="ck-small">
                    Five frames at the counter. Each frame is fingerprinted before it leaves the phone, so the photograph
                    a line came from can be proved later.
                  </p>
                </div>
                <div className="ck-frames" aria-label="The five shelf frames of the sample sweep">
                  {BAYS.map((src, i) => (
                    <div className="ck-frame" key={src}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={'Bay 0' + (i + 1)} width={1448} height={1086} loading="lazy" decoding="async" />
                      <span>
                        <Fingerprint size={12} aria-hidden="true" /> Bay 0{i + 1}
                      </span>
                    </div>
                  ))}
                </div>
              </article>

              <article className="ck-tile">
                <span className="ck-step">02</span>
                <h3 className="ck-h3">The lines</h3>
                <p className="ck-small">
                  {figures.priced} of {figures.lines} lines were placed and priced. The other {figures.held} went to the
                  owner as questions, not as guesses.
                </p>
                <ul className="ck-lines">
                  {figures.sample.map((l) => (
                    <li key={l.name} className={l.held ? 'is-held' : ''}>
                      <span className="nm">{l.name}</span>
                      <span className="q">×{l.qty}</span>
                      <span className="c">{l.held ? 'Owner asked' : rupees(l.cost ?? 0)}</span>
                    </li>
                  ))}
                </ul>
                <div className="ck-split-bar" aria-hidden="true">
                  <i style={{ width: pricedW }} />
                </div>
              </article>

              <article className="ck-tile">
                <span className="ck-step">03</span>
                <h3 className="ck-h3">The register</h3>
                <p className="ck-small">
                  Priced at the supplier cost and saved with the date of the sweep and the number of frames behind it.
                </p>
                <div className="ck-receipt">
                  <div>
                    <span>Recorded</span>
                    <b>{figures.runDate}</b>
                  </div>
                  <div>
                    <span>Frames</span>
                    <b>{figures.captures}</b>
                  </div>
                  <div>
                    <span>Lines priced</span>
                    <b>{figures.priced}</b>
                  </div>
                  <div className="tot">
                    <span>Register at cost</span>
                    <b>{inr(figures.register)}</b>
                  </div>
                </div>
              </article>

              <article className="ck-tile is-wide is-ink">
                <div className="ck-tile-text">
                  <span className="ck-step">04</span>
                  <h3 className="ck-h3">The comparison</h3>
                  <p className="ck-small">
                    Stock against the cover on file, and the rupees that sit above it. {aboveExact} percent of this
                    shop’s stock is above its sum insured.
                  </p>
                </div>
                <div className="ck-mini">
                  <div className="ck-mini-row">
                    <span>Stock at cost</span>
                    <b>{inr(figures.register)}</b>
                  </div>
                  <div className="ck-mini-row">
                    <span>Sum insured</span>
                    <b>{inr(figures.cover)}</b>
                  </div>
                  <CoverBar />
                  <div className="ck-mini-row">
                    <span>Above cover</span>
                    <b className="t-warn">{inr(figures.carried)}</b>
                  </div>
                </div>
              </article>
            </div>

            <p className="ck-src ck-after">
              Frames, line counts and the register total come from the stored five-bay run of {figures.runDate}.
            </p>
          </div>
        </section>

        {/* the shopkeeper */}
        <section className="ck-sec ck-line-top" id="shopkeeper">
          <div className="ck-wrap">
            <div className="ck-head-2">
              <p className="ck-eyebrow">The owner</p>
              <h2 className="ck-h2">Built around the shopkeeper, not around the model.</h2>
              <p className="ck-body">
                The evidence has to survive a surveyor reading it a month later, so the record carries who took it,
                where it was taken and which photographs it was priced from.
              </p>
            </div>

            <div className="ck-cards3">
              <article className="ck-card">
                <span className="ck-ico">
                  <Camera size={20} aria-hidden="true" />
                </span>
                <h3 className="ck-h3">A selfie on the shop record</h3>
                <p className="ck-small">
                  The identity check is one photograph of the owner. Until it is taken the screen says it has not been
                  checked, rather than showing a tick it has not earned.
                </p>
              </article>
              <article className="ck-card">
                <span className="ck-ico">
                  <MapPin size={20} aria-hidden="true" />
                </span>
                <h3 className="ck-h3">One location, measured once</h3>
                <p className="ck-small">
                  A sweep records whether a location fix was measured. Where there is no fix, the screen prints that it
                  was not measured, and the claim file carries the same line.
                </p>
              </article>
              <article className="ck-card">
                <span className="ck-ico">
                  <Images size={20} aria-hidden="true" />
                </span>
                <h3 className="ck-h3">The frames stay with the record</h3>
                <p className="ck-small">
                  Every saved sweep keeps the frames it priced. A claim can show which photograph a line came from
                  instead of asking anyone to take its word for it.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* the claim */}
        <section className="ck-sec ck-deep" id="claim">
          <div className="ck-wrap">
            <div className="ck-head-2">
              <p className="ck-eyebrow">The claim</p>
              <h2 className="ck-h2">From the saved register to a sealed claim file.</h2>
              <p className="ck-body">
                The claim is prepared against the register, not against anyone’s memory of the shelf.
              </p>
            </div>

            <ol className="ck-steps">
              {claimSteps.map(([t, d], i) => (
                <li key={t}>
                  <span className="n">{String(i + 1).padStart(2, '0')}</span>
                  <b>{t}</b>
                  <span className="d">{d}</span>
                </li>
              ))}
            </ol>

            <div className="ck-claim-row">
              <div className="ck-flood">
                <span className="ck-ico">
                  <FileCheck2 size={20} aria-hidden="true" />
                </span>
                <p className="ck-body">
                  A flood is the case the file is built for. In the 2018 Kerala floods, traders lost about Rs 1,500
                  crore of stock.
                </p>
                <p className="ck-src">Kerala traders’ 2018 flood stock loss, as carried in the Paytm Build for India brief.</p>
              </div>
              <a className="ck-diagram" href="/diagrams/d1-system-overview.png" target="_blank" rel="noreferrer">
                <span className="ck-k">The whole system in one drawing</span>
                <span className="ck-small">
                  Five execution boundaries, from the phone at the counter to the sealed draft. This is the workflow the
                  deployed app runs, not an illustration of it.
                </span>
                <span className="ck-link">
                  Open the diagram full size <span aria-hidden="true">→</span>
                </span>
              </a>
            </div>
          </div>
        </section>

        {/* the boundary */}
        <section className="ck-sec" id="boundary">
          <div className="ck-wrap">
            <div className="ck-head-2">
              <p className="ck-eyebrow">The boundary</p>
              <h2 className="ck-h2">What the draft establishes, and what it does not.</h2>
              <p className="ck-body">
                A claim file is worth what its limits are worth, so the limits are printed on the file rather than left
                for the insurer to discover.
              </p>
            </div>

            <div className="ck-bound">
              <div className="ck-bound-col is-does">
                <p className="ck-k">It establishes</p>
                <ul>
                  {[
                    'The stock lines and the supplier cost each one was priced at.',
                    'The damaged quantities the owner selected against the register.',
                    'The upper limit, as the lower of the damaged stock cost and the stated sum insured.',
                    'A fingerprint over the file, so the draft that leaves matches the register it came from.',
                  ].map((t) => (
                    <li key={t}>
                      <Check size={16} aria-hidden="true" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="ck-bound-col is-doesnt">
                <p className="ck-k">It does not</p>
                <ul>
                  {[
                    'Decide whether the insurer pays, or how much.',
                    'Underwrite a policy or set a premium.',
                    'Submit anything to an insurer on the owner’s behalf.',
                    'Turn a missing measurement into a number.',
                  ].map((t) => (
                    <li key={t}>
                      <X size={16} aria-hidden="true" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="ck-irdai">
              <ShieldCheck size={22} aria-hidden="true" />
              <div>
                <p className="ck-body">
                  The clock the file is built for is the regulator’s: a retail claim is decided within seven days of the
                  surveyor’s report.
                </p>
                <p className="ck-src">IRDAI circular IRDAI/PP&amp;GR/CIR/MISC/117/9/2024, 5 September 2024.</p>
              </div>
            </div>
          </div>
        </section>

        {/* one call */}
        <section className="ck-close">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ck-close-bg" src={BAYS[4]} alt="" width={1448} height={1086} loading="lazy" decoding="async" />
          <div className="ck-wrap ck-close-inner">
            <h2 className="ck-h1 ck-close-h">Record your shelves.</h2>
            <p className="ck-lede">
              Five frames at the counter, and the register is priced at the cost the supplier charged you.
            </p>
            <div className="ck-actions is-center">
              <a className="ck-btn" href="/api/auth/demo?next=/app">
                Open the sample shop
              </a>
              <Link className="ck-btn-ghost" href="/signin">
                Sign in to your shop <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="ck-foot">
        <div className="ck-wrap">
          <div className="ck-foot-grid">
            <div>
              <p className="ck-k" style={{ marginBottom: 12 }}>
                Every figure, and where it comes from
              </p>
              <dl className="ck-audit">
                <div>
                  <dt>13 million kirana and neighbourhood stores</dt>
                  <dd>Invest India, 2021</dd>
                </div>
                <div>
                  <dt>An estimated 80 to 85 percent of MSMEs uninsured</dt>
                  <dd>ETBFSI, June 2026</dd>
                </div>
                <div>
                  <dt>Rs 2 to 3 lakh of stock a kirana holds</dt>
                  <dd>Paytm Build for India brief</dd>
                </div>
                <div>
                  <dt>About Rs 1,500 crore of stock lost by Kerala traders, 2018 floods</dt>
                  <dd>Paytm Build for India brief</dd>
                </div>
                <div>
                  <dt>A retail claim decided within seven days of the surveyor’s report</dt>
                  <dd>IRDAI/PP&amp;GR/CIR/MISC/117/9/2024, 5 Sep 2024</dd>
                </div>
                <div>
                  <dt>
                    {inr(figures.register)} register, {inr(figures.cover)} cover, {inr(figures.carried)} above cover,{' '}
                    {aboveExact} percent, {figures.captures} frames, {figures.lines} lines, {figures.priced} priced,{' '}
                    {figures.held} held
                  </dt>
                  <dd>The sample shop’s stored five-bay run of {figures.runDate}, recomputed on every load</dd>
                </div>
              </dl>
            </div>

            <div className="ck-foot-links">
              <Wordmark size={22} />
              <Link href="/policy">The policy</Link>
              <Link href="/sources">Sources</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <Link href="/signin">Sign in</Link>
            </div>
          </div>

          <p className="ck-disclaimer">
            The sample shop is a staged record with a synthetic ledger; the sweep behind it is a real harness run of the
            five shelf photographs shown above. ClaimKro prepares and exports a sealed evidence draft. It does not submit
            claims, underwrite policies or determine payout eligibility. Built for Paytm Build for India, Theme 4.3;
            nothing here is submitted to Paytm.
          </p>
        </div>
      </footer>
    </div>
  );
}
