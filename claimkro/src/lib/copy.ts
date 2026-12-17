/**
 * The landing copy bank. One string, one place.
 *
 * House rules, applied to every line below: eyebrows are three to five words in
 * mono caps; headlines are noun phrases with no question mark and no colon; a
 * subhead is one sentence carrying a number or a refusal; a proof line is a
 * number with its unit. No sentence repeats another.
 */
export const COPY = {
  nav: {
    links: [
      { label: 'The number', href: '#number' },
      { label: 'The register', href: '#register' },
      { label: 'The clause', href: '#clause' },
      { label: 'Proof', href: '#measured' },
      { label: 'Policy', href: '/policy' },
    ],
    cta: 'Open the demo shop',
    menu: 'Menu',
  },

  hero: {
    /* the meaning sits above the figure, the merchant and the run below it */
    label: '01 · Carried on a total loss',
    headline: 'What this shop carries if the shelf burns tonight.',
    sub: 'He is insured for {cover} against {register} of stock, so on a total loss the difference is his to carry.',
    primary: 'Open the demo shop',
    secondary: 'See where the number comes from',
    friction: 'No sign up · nothing submitted · staged demo data',
    caveat: 'Demo merchant with a synthetic ledger. The sweep is a real harness run read by a vision model; the accuracy figures are measured on thirty test shelves.',
    figureLabel: '',
  },

  band: {
    coverK: 'Cover you bought',
    stockK: 'Stock you hold',
    rangeK: 'Register range',
    rangeNote: 'the whisker is the register range, built line by line from detection confidence',
  },

  register: {
    eyebrow: '02 · The register',
    h: 'Not a dashboard. A page you can print.',
    p1: 'It carries an id, a page count, a signature line and a hash. The owner signs the sum insured and the surveyor line stays empty until a surveyor signs it, which is the point of the line.',
    p2: 'When there is a loss the same sheet becomes the evidence pack. Same watermark, same footer, same hash.',
    caption: '02 · The register · {pages} pages · page 1 of {pages} · hash {hash}',
  },

  sources: {
    eyebrow: '03 · Where the number comes from',
    h: 'Three shelf photos and ninety days of payments.',
    sweepNote: 'These three shelves are staged for the demo, photographed to show what a sweep captures. A real sweep reads a real shelf. Each capture is hashed, so a claim can prove which photo it priced.',
    paid: { k: 'What he paid · 90 days', p: 'Supplier payments out of the Paytm merchant account he already has.' },
    banked: { k: 'What Paytm settled · 90 days', p: 'Settlements into the Paytm account over the same window. Cash takings never appear here, so the difference between the two trails is not a loss.' },
    recon: 'Where the two meet. A line that shrank against the ledger is shrinkage, a line with no ledger entry is unrecorded, and a line the detector would not price is held for the owner.',
    reconK: 'The two trails, met',
    cols: { sku: 'SKU', shelf: 'Shelf', ledger: 'Ledger', variance: 'Variance', rupees: 'Rupees', verdict: 'Verdict' },
  },

  clause: {
    eyebrow: '04 · The clause',
    h: 'Two numbers, one signature.',
    p1: 'Every stock policy has an average clause. If the sum insured is below what the stock was worth, the claim is cut in the same ratio. The merchant is not uninsured. He is under declared, and he finds out on the worst day.',
    note: 'The cover is {share} of the register. The average clause pays a claim in that ratio, lifted by the fifteen point band to {paidShare} of the loss, so a partial loss is cut and a total loss stops at the sum insured.',
    scenarios: 'The two partial rows are illustrative losses. The cover, the register and the total loss row are this run\u2019s own.',
    colLoss: 'Loss',
    colPaid: 'Paid at a cover of {cover}',
    colPaidShort: 'Paid',
    colCarries: 'He carries',
    totalLoss: 'Total loss',
    partial: 'Partial loss',
  },

  measured: {
    eyebrow: '05 · What is measured',
    h: 'Measured, including what it got wrong.',
    p: 'Thirty synthetic shelves with known ground truth, run twice with a prompt change and the regression shown.',
    recall: 'Line item recall',
    precision: 'SKU match precision',
    variance: 'Median rupee variance',
    abstain: 'Abstain rate',
    // the sentence the product owner wrote for this claim; it is deliberate and
    // must not be replaced by a copy pass
    foot: 'On 30 test shelves it named no wrong SKU, read 86.9 percent of line items, and its median value error was 12.5 percent.',
  },

  refuses: {
    eyebrow: '06 · The refusals',
    h: 'A count it will not stand behind.',
    lede: 'The best published shelf counter on the standard benchmark is off by about fifteen items on a shelf of a hundred and fifty, so this product does not show a count it cannot stand behind.',
    items: [
      { h: 'It abstains', p: 'On two of thirty cases it declined to answer rather than guess.' },
      { h: 'It says SAMPLE', p: 'Three of ten checks have no third party source and pass nothing off as verified.' },
      { h: 'It does not sign', p: 'The owner signs the sum insured. A broker cannot sign it for him.' },
      { h: 'It says DPDP ready', p: 'Not compliant. The duties start 13 May 2027.' },
    ],
  },

  close: {
    h: 'The policy stays the same. It stops being a guess.',
    primary: 'Open the demo shop',
    secondary: 'Read the policy',
    note: 'Built for the Paytm Build for India AI Hackathon, Theme 4.3. Nothing here is submitted to Paytm yet.',
  },

  footer: {
    links: [
      { label: 'Policy', href: '/policy' },
      { label: 'Sources', href: '/sources' },
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
    ],
    note: 'Faces are blurred on capture. The weekly sweep is optional. Consent is separate from the policy.',
  },

  /* the fold between the estimate and the evidence */
  fold: {
    nightLabel: 'Above the fold · the estimate',
    paperLabel: 'Below the fold · the evidence',
    line: 'Everything above this line was an estimate. Everything below it is evidence.',
    hatchNote: 'The hatch is the gap. On a total loss he carries all of it, {figure}.',
  },
} as const;

/** Written once, reused everywhere. Never paraphrased. */
export const DISCLAIMER =
  'ClaimKro is a technology layer. The policy is issued by the insurer and placed through Paytm Insurance Broking, IRDAI registration 700.';
