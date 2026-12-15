const rupees = (n: number) => 'Rs ' + n.toLocaleString('en-IN');

// The measured demo numbers, in one place so the landing and the app cannot drift.
const F = {
  register: 1091539,
  bandLow: 869719,
  bandHigh: 1202448,
  cover: 800000,
  shortfallPct: 26.71,
  merchantBorne: 150362,
};

export default function Landing() {
  return (
    <>
      <header className="top">
        <div className="wrap">
          <span className="brand"><span className="dot" />ClaimKro</span>
          <nav className="nav">
            <a href="#arithmetic">The arithmetic</a>
            <a href="#claim">The claim pack</a>
            <a href="#proof">Proof</a>
            <a className="btn primary" href="/onboarding">Start a merchant</a>
          </nav>
        </div>
      </header>

      <main className="wrap">
        <section className="hero">
          <div>
            <h1>
              The sum insured is a guess.
              <span className="second">Paytm is the only party who can make it a number.</span>
            </h1>
            <p className="lead">
              A merchant states a sum insured once a year and forgets it. At claim time the average
              clause pays him his insured fraction of the loss, and a surveyor deducts for missing
              records. ClaimKro builds the number from the payments he already makes, proves it with a
              weekly three-photo sweep, and turns the same record into the evidence pack.
            </p>
            <div className="figures-inline">
              <div className="fig-inline">
                <div className="k">Stock on the shelf</div>
                <div className="v">{rupees(F.register)}</div>
              </div>
              <div className="fig-inline">
                <div className="k">Cover he bought</div>
                <div className="v">{rupees(F.cover)}</div>
              </div>
              <div className="fig-inline">
                <div className="k">He carries on a total loss</div>
                <div className="v gap">{rupees(F.merchantBorne)}</div>
              </div>
            </div>
            <div className="cta">
              <a className="btn primary" href="/demo">Open the demo merchant</a>
              <a className="btn text" href="#arithmetic">Read the arithmetic</a>
            </div>
          </div>
          <div>
            <div className="shot">
              <img src="/register.png" alt="The register screen: cover against stock with the gap drawn" />
            </div>
            <p className="caption">
              Register {rupees(F.register)} · band {rupees(F.bandLow)} to {rupees(F.bandHigh)} · cover{' '}
              {rupees(F.cover)} · shortfall {F.shortfallPct}%
            </p>
          </div>
        </section>

        <section className="band" id="arithmetic">
          <h2>Under-insurance, in words</h2>
          <div className="three">
            <div>
              <h3>What the policy does</h3>
              <p>
                A stock policy pays the loss only up to the fraction of the risk the merchant insured.
                Holding {rupees(F.register)} and declaring {rupees(F.cover)} means the insurer pays{' '}
                {((F.cover / F.register) * 100).toFixed(1)}% of any loss. The standard shop product
                forgives a fifteen percent band. Past that, the deduction applies in full.
              </p>
            </div>
            <div>
              <h3>What the merchant feels</h3>
              <p>
                On a total loss he carries {rupees(F.merchantBorne)} himself, roughly a season of his
                margin. He does not discover it at renewal. He discovers it the day the surveyor hands
                him the settlement note.
              </p>
            </div>
            <div>
              <h3>What changes it</h3>
              <p>
                A number he can defend. The register comes from his own supplier payments and
                settlements, checked against a weekly sweep, and shown as a range so it never claims
                more certainty than it has. Cover is raised to the register plus thirty percent for
                price moves between purchase and claim.
              </p>
            </div>
          </div>
        </section>

        <section className="band" id="claim">
          <h2>The claim pack, and its clocks</h2>
          <div className="three">
            <div>
              <h3>Built before the loss</h3>
              <p>
                Every capture is hashed as it lands. The pack holds the sweep, the loss photos, the
                purchase ledger and the settlements, so nothing has to be reconstructed after a fire.
              </p>
            </div>
            <div>
              <h3>Ten checks, not ten promises</h3>
              <p>
                Money trail, GST bill, live camera, random video, duplicate hashes, price sanity, cover
                cap and the fifteen day wait, event proof, surveyor on flags, small clean claims fast.
                Each reports what it found, including the ones that can only say SAMPLE.
              </p>
            </div>
            <div>
              <h3>The clocks that matter</h3>
              <p>
                Surveyor appointed within 72 hours, report within 30 days, settlement within 30 days
                after. A pack that already exists is the difference between a week and a month.
              </p>
            </div>
          </div>
        </section>

        <section className="band" id="proof">
          <h2>Measured, not asserted</h2>
          <div className="proofrow">
            <div><div className="k">Line item recall</div><div className="v">87.4%</div></div>
            <div><div className="k">SKU match precision</div><div className="v">100%</div></div>
            <div><div className="k">Median rupee variance</div><div className="v">10.1%</div></div>
            <div><div className="k">Abstain rate</div><div className="v">6.7%</div></div>
          </div>
          <p className="caption" style={{ marginTop: 20 }}>
            Thirty synthetic shelves with known ground truth, run against the offline vision detector.
            The numbers measure that detector plus the matching and pricing around it, not a hosted model.
          </p>
        </section>
      </main>

      <footer>
        <div className="wrap">
          ClaimKro · an ordinary sum insured policy. A declaration policy is an opt-in add-on for
          crore-plus stock and is not this merchant.
        </div>
      </footer>
    </>
  );
}
