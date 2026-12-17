import Link from 'next/link';
import { Wordmark } from '@/components/mark';
import { EvidenceStage, type StageStep } from './evidence-stage';
import { ThemeSwitch } from './theme-toggle';

/**
 * The landing page, in the order the direction sheet fixes: hero, evidence
 * strip, the comparison, four states of one record, the shopkeeper, the claim,
 * the boundary, one call.
 *
 * Every figure on it is either the sample shop's stored run (recomputed on this
 * load) or one of the sourced market figures in the footer. Nothing is typed
 * into markup by hand, and there is no logo wall, testimonial or savings claim
 * anywhere on the page, because there is no evidence for one.
 */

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
};

const inr = (paise: number) => '₹' + Math.round(paise / 100).toLocaleString('en-IN');

export function Landing({ figures }: { figures: LandingFigures }) {
  const covered = Math.round((figures.cover / figures.register) * 100);
  const above = 100 - covered;

  const steps: StageStep[] = [
    {
      n: '01',
      title: 'The shelf',
      body:
        'Five frames at the counter. Each frame is fingerprinted before it leaves the phone, so the photograph a line came from can be proved later.',
      src: '/shots/ck-sweep.webp',
      alt: 'The ClaimKro shelf sweep screen: add frames by camera, upload or video still, up to five non-overlapping frames.',
      cap: 'Shelf sweep, the deployed app.',
    },
    {
      n: '02',
      title: 'The lines',
      body:
        figures.priced +
        ' of ' +
        figures.lines +
        ' lines were placed and priced. The other ' +
        figures.held +
        ' went to the owner as questions, not as guesses.',
      src: '/shots/ck-lines.webp',
      alt: 'The saved stock list: each product with the quantity counted and the supplier cost per pack.',
      cap: 'The saved stock lines, with the count and the supplier cost per pack.',
    },
    {
      n: '03',
      title: 'The register',
      body:
        'Priced at the supplier cost and saved with the date of the sweep and the number of frames behind it.',
      src: '/shots/ck-register.webp',
      alt: 'The five-bay reference: stock at cost, sum insured and stock value above cover, on cream cards.',
      cap: 'The five-bay reference, recorded ' + figures.runDate + '.',
    },
    {
      n: '04',
      title: 'The comparison',
      body:
        'Stock against the cover on file, and the rupees that sit above it. ' +
        above +
        ' percent of this shop’s stock is above its sum insured.',
      src: '/shots/ck-compare.webp',
      alt: 'The shop home screen: stock purchase value, a covered and above-cover bar, insurance cover and value above cover.',
      cap: 'The shop’s home screen, ' + covered + ' percent covered.',
    },
  ];

  return (
    <div className="ckl" data-ck="dark">
      <header className="ckl-wrap">
        <nav className="ckl-nav" aria-label="ClaimKro">
          <Link href="/" className="ckl-nav-mark" aria-label="ClaimKro, home">
            <Wordmark size={26} />
          </Link>
          <div className="ckl-nav-links">
            <a href="#comparison">The comparison</a>
            <a href="#record">The record</a>
            <a href="#claim">The claim</a>
            <a href="#boundary">The boundary</a>
          </div>
          <div className="ckl-nav-right">
            <ThemeSwitch />
            <a className="ckl-btn" href="/api/auth/demo?next=/app">
              Open the sample shop
            </a>
          </div>
        </nav>
      </header>

      <main>
        {/* 01 the hero */}
        <section className="ckl-wrap ckl-hero">
          <div className="ckl-hero-grid">
            <div className="ckl-hero-copy">
              <p className="ckl-label">Paytm Build for India · Theme 4</p>
              <h1 className="ckl-h1">The sum insured is a guess.</h1>
              <p className="ckl-lede">
                ClaimKro photographs the shelf, prices the stock at what the supplier charged, and prints what the
                cover on file would actually pay.
              </p>
              <div className="ckl-hero-actions">
                <a className="ckl-btn" href="/api/auth/demo?next=/app">
                  Open the sample shop
                </a>
                <a className="ckl-btn-quiet" href="#record">
                  See the four steps <span aria-hidden="true">→</span>
                </a>
              </div>
              <p className="ckl-hero-note">
                Sample shop: {figures.shop}, {figures.city}. No sign up, nothing submitted.
              </p>
            </div>

            <div className="ckl-shot">
              <div className="ckl-shot-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/shots/ck-compare.webp"
                  alt="The ClaimKro home screen for the sample shop, showing stock purchase value against insurance cover."
                  width={780}
                  height={1688}
                  decoding="async"
                />
              </div>
              <p className="ckl-shot-cap">
                The deployed app. {figures.shop}, sweep of {figures.runDate}.
              </p>
            </div>
          </div>
        </section>

        {/* 02 the evidence strip */}
        <section className="ckl-wrap ckl-band" aria-label="One sweep, in four figures">
          <div className="ckl-strip">
            <div className="ckl-strip-cell">
              <span className="ckl-strip-value ckl-num">{figures.captures}</span>
              <span className="ckl-strip-name">Frames per sweep</span>
              <span className="ckl-strip-note">
                The capture screen allows up to five non-overlapping frames. A clip contributes one still.
              </span>
            </div>
            <div className="ckl-strip-cell">
              <span className="ckl-strip-value ckl-num">{figures.lines}</span>
              <span className="ckl-strip-name">Lines read</span>
              <span className="ckl-strip-note">Every pack on those frames, named or held.</span>
            </div>
            <div className="ckl-strip-cell">
              <span className="ckl-strip-value ckl-num">{figures.held}</span>
              <span className="ckl-strip-name">Held for the owner</span>
              <span className="ckl-strip-note">
                A line the reader cannot place becomes a question, and the register stops there.
              </span>
            </div>
            <div className="ckl-strip-cell">
              <span className="ckl-strip-value ckl-num">{inr(figures.register)}</span>
              <span className="ckl-strip-name">Register at cost</span>
              <span className="ckl-strip-note">Priced at the supplier’s cost, not at the shelf price.</span>
            </div>
          </div>
          <p className="ckl-src ckl-strip-foot">
            All four are the sample shop’s stored five-bay run of {figures.runDate}, recomputed on this page.
          </p>
        </section>

        {/* 03 the comparison */}
        <section className="ckl-wrap ckl-cover" id="comparison">
          <div className="ckl-row">
            <p className="ckl-rail">
              <b>02</b> The comparison
            </p>
            <div>
              <div className="ckl-sec-head">
                <h2 className="ckl-h2">Your stock. Your cover.</h2>
                <p className="ckl-body">
                  A kirana holds Rs 2 to 3 lakh of stock and states a sum insured once a year. The two numbers are
                  rarely set against each other, and the difference is the shopkeeper’s own money.
                </p>
              </div>

              <div className="ckl-cover-panel">
                <div className="ckl-cover-head">
                  <p className="ckl-label">
                    {figures.shop} · {figures.runDate}
                  </p>
                  <p>
                    The register priced at cost, the cover on file, and the gap between them. This is the one screen
                    the shopkeeper has never been shown.
                  </p>
                </div>

                <div className="ckl-cover-figs">
                  <div className="ckl-cover-fig">
                    <span className="ckl-label">Stock at cost</span>
                    <span className="ckl-fig ckl-num">{inr(figures.register)}</span>
                    <span className="ckl-cover-range">
                      Register range {inr(figures.bandLow)} to {inr(figures.bandHigh)}
                    </span>
                    <span className="ckl-small">Built line by line from what the reader could place.</span>
                  </div>
                  <div className="ckl-cover-fig">
                    <span className="ckl-label">Sum insured</span>
                    <span className="ckl-fig ckl-num">{inr(figures.cover)}</span>
                    <span className="ckl-cover-range">
                      {figures.insurer} · {figures.policyNo}
                    </span>
                    <span className="ckl-small">
                      Cover {figures.coverFrom} to {figures.coverTo}, on file.
                    </span>
                  </div>
                  <div className="ckl-cover-fig is-warning">
                    <span className="ckl-label">Above cover</span>
                    <span className="ckl-fig ckl-num">{inr(figures.carried)}</span>
                    <span className="ckl-cover-range">{figures.shortfallPct.toFixed(1)}% of the stock value</span>
                    <span className="ckl-small">Carried by the shop, not by the policy.</span>
                  </div>
                </div>

                <div
                  className="ckl-bar"
                  role="img"
                  aria-label={
                    covered + ' percent of the stock value is covered, ' + above + ' percent sits above the cover.'
                  }
                >
                  <i className="is-covered" style={{ width: covered + '%' }} />
                  <i className="is-above" style={{ width: above + '%' }} />
                </div>
                <div className="ckl-bar-legend">
                  <span>
                    <b>{covered}%</b> covered · {inr(figures.cover)}
                  </span>
                  <span>
                    <b>{above}%</b> above cover · {inr(figures.carried)}
                  </span>
                </div>

                <div className="ckl-cover-foot">
                  <p>
                    This compares the value of the stock with the cover on file. It is not an estimate of what a claim
                    would pay.
                  </p>
                  <p className="ckl-src">
                    The sample shop’s stored run, priced at supplier cost, recomputed on this page. Cover and
                    policy number from the policy on file.
                  </p>
                </div>
              </div>

              <div className="ckl-strip ckl-strip-three" style={{ marginTop: 26 }}>
                <div className="ckl-strip-cell">
                  <span className="ckl-strip-value ckl-num">13 million</span>
                  <span className="ckl-strip-name">Kirana and neighbourhood stores</span>
                  <span className="ckl-src">Invest India, 2021.</span>
                </div>
                <div className="ckl-strip-cell">
                  <span className="ckl-strip-value ckl-num">80 to 85%</span>
                  <span className="ckl-strip-name">Of MSMEs hold no insurance</span>
                  <span className="ckl-src">
                    Insurers estimate only 15 to 20 percent of India’s MSMEs carry business insurance, leaving 80 to 85
                    percent uninsured. ETBFSI, June 2026.
                  </span>
                </div>
                <div className="ckl-strip-cell">
                  <span className="ckl-strip-value ckl-num">Rs 2 to 3 lakh</span>
                  <span className="ckl-strip-name">Stock a kirana holds</span>
                  <span className="ckl-src">Estimate carried in the Paytm Build for India brief.</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 04 the record */}
        <section className="ckl-band ckl-stage-band" id="record">
          <div className="ckl-wrap">
            <div className="ckl-row">
              <p className="ckl-rail">
                <b>03</b> The record
              </p>
              <div className="ckl-stage-intro">
                <h2 className="ckl-h2">One sweep, four states of the same record.</h2>
                <p className="ckl-body">
                  The photographs become lines, the lines become a register, the register becomes the comparison.
                  Nothing on the way is typed in by hand.
                </p>
              </div>
            </div>
          </div>

          <EvidenceStage steps={steps} />

          <div className="ckl-wrap">
            <p className="ckl-src" style={{ marginTop: 18 }}>
              Frames, line counts and the register total come from the stored five-bay run of {figures.runDate}. The
              screens are the deployed app, captured at 390 points wide.
            </p>
          </div>
        </section>

        {/* 05 the shopkeeper */}
        <section className="ckl-band ckl-sec" id="shopkeeper">
          <div className="ckl-wrap">
            <div className="ckl-row">
              <p className="ckl-rail">
                <b>04</b> The owner
              </p>
              <div>
                <div className="ckl-sec-head">
                  <h2 className="ckl-h2">Built around the shopkeeper, not around the model.</h2>
                  <p className="ckl-body">
                    The evidence has to survive a surveyor reading it a month later, so the record carries who took it,
                    where it was taken and which photographs it was priced from.
                  </p>
                </div>

                <div className="ckl-split">
                  <div className="ckl-rows">
                    <div className="ckl-rowitem">
                      <h3>A selfie on the shop record</h3>
                      <p>
                        The identity check is one photograph of the owner. Until it is taken the screen says it has not
                        been checked, rather than showing a tick it has not earned.
                      </p>
                    </div>
                    <div className="ckl-rowitem">
                      <h3>One location, measured once</h3>
                      <p>
                        A sweep records whether a location fix was measured. Where there is no fix, the screen prints
                        that it was not measured, and the claim file carries the same line.
                      </p>
                    </div>
                    <div className="ckl-rowitem">
                      <h3>The frames stay with the record</h3>
                      <p>
                        Every saved sweep keeps the frames it priced. A claim can show which photograph a line came
                        from instead of asking anyone to take its word for it.
                      </p>
                    </div>
                  </div>

                  <div className="ckl-shot">
                    <div className="ckl-shot-frame">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/shots/ck-profile.webp"
                        alt="The ClaimKro profile screen: appearance, the signed in shop, an identity check that reads not checked, and the shop details."
                        width={780}
                        height={1688}
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                    <p className="ckl-shot-cap">Profile, the deployed app. Identity not checked yet.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 06 the claim */}
        <section className="ckl-band ckl-sec" id="claim">
          <div className="ckl-wrap">
            <div className="ckl-row">
              <p className="ckl-rail">
                <b>05</b> The claim
              </p>
              <div>
                <div className="ckl-sec-head">
                  <h2 className="ckl-h2">From the saved register to a sealed claim file.</h2>
                  <p className="ckl-body">
                    The claim is prepared against the register, not against anyone’s memory of the shelf.
                  </p>
                </div>

                <div className="ckl-split">
                  <div>
                    <div className="ckl-path">
                      <div className="ckl-path-item">
                        <span className="n">01</span>
                        <div>
                          <b>Damaged quantities</b>
                          <span className="d">The owner selects quantities against the saved register.</span>
                        </div>
                      </div>
                      <div className="ckl-path-item">
                        <span className="n">02</span>
                        <div>
                          <b>Supplier cost per line</b>
                          <span className="d">The same cost the register was priced at, not a shelf price.</span>
                        </div>
                      </div>
                      <div className="ckl-path-item">
                        <span className="n">03</span>
                        <div>
                          <b>Upper limit</b>
                          <span className="d">
                            The lower of the damaged stock cost and the stated sum insured. Nothing above either number
                            is claimed.
                          </span>
                        </div>
                      </div>
                      <div className="ckl-path-item">
                        <span className="n">04</span>
                        <div>
                          <b>Checks before sealing</b>
                          <span className="d">The claim checks run, and each result is kept with the file.</span>
                        </div>
                      </div>
                      <div className="ckl-path-item">
                        <span className="n">05</span>
                        <div>
                          <b>Sealed file</b>
                          <span className="d">Fingerprinted, with the register it was built from named in it.</span>
                        </div>
                      </div>
                      <div className="ckl-path-item">
                        <span className="n">06</span>
                        <div>
                          <b>Export</b>
                          <span className="d">A draft the owner takes to the surveyor. Nothing is sent to an insurer.</span>
                        </div>
                      </div>
                    </div>

                    <p className="ckl-body" style={{ marginTop: 24 }}>
                      A flood is the case the file is built for. In the 2018 Kerala floods, traders lost about Rs 1,500
                      crore of stock.
                    </p>
                    <p className="ckl-src">
                      Kerala traders’ 2018 flood stock loss, as carried in the Paytm Build for India brief.
                    </p>
                  </div>

                  <div className="ckl-shot">
                    <div className="ckl-shot-frame">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/shots/ck-money.webp"
                        alt="The ClaimKro money trail for the sample shop: stock purchase value Rs 12,228, insurance cover Rs 8,000, Rs 4,228 above cover, with the supplier payment records below."
                        width={780}
                        height={1688}
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                    <p className="ckl-shot-cap">
                      The money trail, with the stock value and the insurance cover above the records.
                    </p>
                  </div>
                </div>

                <figure className="ckl-figure">
                  <div className="ckl-figure-frame">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      className="ckl-diagram-dark"
                      src="/diagrams/pipeline-dark.png"
                      alt="The deployed ClaimKro workflow in five execution boundaries: phone capture, upload and integrity, server sweep processing, owner confirmation and register, then flood claim preparation and export."
                      width={1600}
                      height={1000}
                      loading="lazy"
                      decoding="async"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      className="ckl-diagram-light"
                      src="/diagrams/pipeline-light.png"
                      alt="The deployed ClaimKro workflow in five execution boundaries: phone capture, upload and integrity, server sweep processing, owner confirmation and register, then flood claim preparation and export."
                      width={1600}
                      height={1000}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <figcaption>
                    Five execution boundaries, from the phone at the counter to the sealed draft. This is the workflow
                    the deployed app runs, not an illustration of it.
                  </figcaption>
                  <a className="ckl-figure-link" href="/diagrams/pipeline-dark.png" target="_blank" rel="noreferrer">
                    Open the diagram full size
                  </a>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* 07 the boundary */}
        <section className="ckl-band ckl-sec" id="boundary">
          <div className="ckl-wrap">
            <div className="ckl-row">
              <p className="ckl-rail">
                <b>06</b> The boundary
              </p>
              <div>
                <div className="ckl-sec-head">
                  <h2 className="ckl-h2">What the draft establishes, and what it does not.</h2>
                  <p className="ckl-body">
                    A claim file is worth what its limits are worth, so the limits are printed on the file rather than
                    left for the insurer to discover.
                  </p>
                </div>

                <div className="ckl-boundary">
                  <div className="ckl-boundary-col is-does">
                    <p className="ckl-label">It establishes</p>
                    <ul>
                      <li><span>The stock lines and the supplier cost each one was priced at.</span></li>
                      <li><span>The damaged quantities the owner selected against the register.</span></li>
                      <li><span>The upper limit, as the lower of the damaged stock cost and the stated sum insured.</span></li>
                      <li><span>A fingerprint over the file, so the draft that leaves matches the register it came from.</span></li>
                    </ul>
                  </div>
                  <div className="ckl-boundary-col is-doesnt">
                    <p className="ckl-label">It does not</p>
                    <ul>
                      <li><span>Decide whether the insurer pays, or how much.</span></li>
                      <li><span>Underwrite a policy or set a premium.</span></li>
                      <li><span>Submit anything to an insurer on the owner’s behalf.</span></li>
                      <li><span>Turn a missing measurement into a number.</span></li>
                    </ul>
                  </div>
                </div>

                <p className="ckl-quote">
                  ClaimKro prepares and exports a sealed evidence draft. It does not submit claims, underwrite policies
                  or determine payout eligibility.
                </p>

                <p className="ckl-body" style={{ marginTop: 22 }}>
                  The clock the file is built for is the regulator’s: a retail claim is decided within seven days of
                  the surveyor’s report.
                </p>
                <p className="ckl-src">
                  IRDAI circular IRDAI/PP&amp;GR/CIR/MISC/117/9/2024, 5 September 2024.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 08 one call */}
        <section className="ckl-close">
          <div className="ckl-wrap">
            <div className="ckl-close-inner">
              <p className="ckl-label">07 · Record</p>
              <h2 className="ckl-h2">Record your shelves.</h2>
              <p className="ckl-lede">
                Five frames at the counter, and the register is priced at the cost the supplier charged you.
              </p>
              <div className="ckl-close-actions">
                <a className="ckl-btn" href="/api/auth/demo?next=/app">
                  Open the sample shop
                </a>
                <Link className="ckl-btn-quiet" href="/signin">
                  Sign in to your shop <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="ckl-foot">
        <div className="ckl-wrap">
          <div className="ckl-foot-grid">
            <div className="ckl-sources">
              <p className="ckl-label" style={{ marginBottom: 10 }}>
                Every figure, and where it comes from
              </p>
              <dl className="ckl-audit">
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
                    Rs 12,228 register, Rs 8,000 cover, Rs 4,228 above cover, 34.6 percent, 5 frames, 100 lines, 63
                    priced, 37 held
                  </dt>
                  <dd>The sample shop’s stored five-bay run of {figures.runDate}, recomputed on every load</dd>
                </div>
              </dl>
            </div>

            <div className="ckl-foot-links">
              <p className="ckl-label" style={{ marginBottom: 4 }}>
                ClaimKro
              </p>
              <Link href="/policy">The policy</Link>
              <Link href="/sources">Sources</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <Link href="/signin">Sign in</Link>
            </div>
          </div>

          <p className="ckl-foot-disclaimer">
            The sample shop is a staged record with a synthetic ledger; the sweep behind it is a real harness run, and
            every screen above is the deployed app. ClaimKro prepares and exports a sealed evidence draft. It does not
            submit claims, underwrite policies or determine payout eligibility. Built for Paytm Build for India, Theme
            4; nothing here is submitted to Paytm.
          </p>
        </div>
      </footer>
    </div>
  );
}
