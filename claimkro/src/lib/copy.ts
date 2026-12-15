/** The landing copy bank. One string, one place, so no section drifts from the spec. */
export const COPY = {
  nav: {
    links: [
      { label: 'How it works', href: '#how' },
      { label: 'The arithmetic', href: '#arithmetic' },
      { label: 'Proof', href: '#proof' },
      { label: 'GitHub', href: 'https://github.com/Ankur2606/stock-register' },
    ],
    cta: 'Open the demo shop',
    menu: 'Menu',
  },
  hero: {
    eyebrow: "PAYTM BUILD FOR INDIA, THEME 4 · INSURANCE FOR THE MERCHANT'S BUSINESS",
    h1: 'The sum insured is a guess.',
    h2: 'ClaimKro makes it a number.',
    lead: 'A shop holding ten lakh of stock states a sum insured once a year and hopes. ClaimKro reads his own Paytm payments and a weekly sweep of three shelf photos, and shows him what the stock is worth today, what the cover would pay, and what he carries himself.',
    primary: 'Open the demo shop',
    secondary: 'Read the arithmetic',
    meta: 'Demo merchant: Sharma Kirana Store, Bhopal · 36 lines from 3 shelves · no sign up',
    hint: 'Live register below. Scroll.',
    cardLabel: 'THE REGISTER',
    cardMeta: 'Three shelves, thirty six lines, ten checks.',
  },
  strip: {
    asof: 'a real run against the demo shop · offline detector, 0 tokens',
    link: 'See the run',
    stale: 'STALE',
    labels: {
      value: 'REGISTER VALUE',
      range: 'REGISTER RANGE',
      stated: 'STATED COVER',
      shortfall: 'SHORTFALL',
      carried: 'CARRIED ON A TOTAL LOSS',
      lines: 'LINES FROM 3 SHELVES',
      checks: 'CHECKS FLAGGED',
    },
  },
  arithmetic: {
    h: 'Two numbers, one signature.',
    p1: 'Every stock policy has an average clause. If the sum insured is below what the stock was worth, the claim is cut in the same ratio. The merchant is not uninsured. He is under declared, and he finds out on the worst day.',
    p2: "Policybazaar's own worked example: stock worth fifty lakh, insured for forty, a ten lakh loss, eight lakh paid. The shop bears the other two.",
    p3: 'And the paperwork fails as well. In a fire claim decided by the Jammu and Kashmir consumer commission in November 2026, the surveyor assessed fifty thousand rupees after deducting twenty five percent, because two lakh sixty two thousand of the bills were proforma rather than invoices.',
    note: 'Average clause as implemented: covered = min(1, ratio ÷ 0.85), where ratio is the stated cover divided by the register value. The 15 percent band is what the standard MSME shop product states today. It is not a promise from any partner insurer.',
    figA: 'Stock worth',
    figB: 'Insured for',
    figC: 'Paid on a ten lakh loss',
  },
  piece: {
    captions: [
      'Three shelves. No count, no cover.',
      'One shelf, photographed in the order the shop is walked.',
      'Thirty six lines, each with what it is worth and how sure we are.',
      'Two money trails meet the shelf: what he paid, what he banked.',
      'Thirty six lines become one number, with a range around it.',
      'Against the cover he already bought. The gap is what he carries.',
      'A claim is the same rows, sealed, with ten checks run on them.',
      'Measured against thirty known shelves, including the ones it got wrong.',
    ],
    steps: ['Capture', 'Register', 'Cover', 'Claim'],
  },
  seam: 'Everything above this line was an estimate. Everything below it is evidence.',
  refuses: {
    h: 'What it refuses to do.',
    items: [
      { h: 'It abstains.', p: 'On two of thirty test cases the model declined to answer rather than guess. Abstain rate 6.7 percent.' },
      { h: 'It says SAMPLE when there is no source.', p: 'Three of the ten checks have no third party data behind them in this build, and they say SAMPLE instead of passing themselves.' },
      { h: 'It does not sign for the merchant.', p: 'The register proposes a number with its evidence and its error band. The owner signs it. A broker cannot sign it for him.' },
      { h: 'It says DPDP ready by design.', p: "Not compliant. The Act's duties start on 13 May 2027." },
    ],
  },
  proof: {
    h: 'Measured, including what it got wrong.',
    body: 'Thirty synthetic shelves with known ground truth, run twice with a prompt change and the regression shown. The worst case of the thirty sits in the table with its rupee error, not in a footnote.',
    rows: [
      'One run: latency and cost read live from the last run',
      '13 tests, covering the average clause, matching, guardrails, reconciliation and the injection case',
      'Provider routing: Gemini, Groq and Superlinked behind one interface, so a rate limit degrades the result instead of failing the demo',
    ],
    link: 'Open the proof tab',
  },
  who: {
    h: 'Five to fifteen lakh of stock, and no way to count it.',
    lead: 'A kirana, a pharmacy, a hardware shop, a spare parts counter. All of them hold stock they have never counted, and all of them sign a number once a year.',
    cols: [
      { k: 'THE BROKER', v: 'Paytm Insurance Broking, IRDAI registration 700, Direct Life and General. Valid 17 February 2026 to 16 February 2029, per the Reg 30 filing of 10 February 2026.' },
      { k: 'THE INSURER', v: 'Open. A general insurer partner underwrites and prices the shop policy. The broker does not price, underwrite or issue cover, and does not.' },
      { k: 'THE DATA', v: 'Supplier payments and settlement history, both directions of the merchant’s money, already inside Paytm. No standalone insurer and no broker sees both.' },
    ],
  },
  close: {
    h: 'The policy stays the same. It stops being a guess.',
    primary: 'Open the demo shop',
    secondary: 'Read the one pager (PDF)',
    note: 'Built for the Paytm Build for India AI Hackathon, Theme 4. Nothing here is submitted to Paytm yet.',
  },
  footer: {
    lines: [
      'The demo merchant and its ninety days of payments are synthetic. The detector in this build runs offline. Three of the ten checks have no third party source and say SAMPLE.',
      'ClaimKro is not an insurer and does not sell cover. Cover is sold by Paytm Insurance Broking and underwritten by a partner insurer.',
      'Faces are blurred on capture. The weekly sweep is optional. Consent is separate from the policy.',
    ],
    links: [
      { label: 'GitHub', href: 'https://github.com/Ankur2606/stock-register' },
      { label: 'The eval table', href: '/demo/proof' },
      { label: 'The one pager', href: '/one-pager' },
      { label: 'Contact', href: '/contact' },
    ],
  },
} as const;

/** Written once, reused everywhere. Never paraphrased. */
export const DISCLAIMER =
  'ClaimKro is a technology layer. The policy is issued by the insurer and placed through Paytm Insurance Broking, IRDAI registration 700.';
