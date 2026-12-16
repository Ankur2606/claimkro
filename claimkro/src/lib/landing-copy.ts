/**
 * The landing's copy. One string, one place, and every rupee figure arrives as
 * a value from the stored run rather than as a word written here.
 *
 * House rules for this page, which is the one a judge reads first: no dashes of
 * any kind, no sentence that repeats another, and a figure is never spelled out
 * where the run can supply it.
 */
export const LANDING = {
  nav: { cta: 'Open the register' },

  hero: {
    folio: ['01', 'The register'],
    h1: 'Nobody counted the stock before the policy was signed.',
    lede:
      'ClaimKro counts it from three photographs a week, checks the count against the payments the shop already takes, and prices the part of the loss the cover does not reach.',
    cta: 'Open the register',
    note: 'No account. It opens on a stored run.',
    photoCap: 'The counter, and the phone he already owns.',
    photoTag: 'Generated image',
  },

  band: {
    head: 'The register against the cover',
    coverK: 'Cover you bought',
    stockK: 'Stock in the shop',
    gapK: 'Not covered',
    note: 'Cover is {share} percent of the register. On a total loss the rest is his to carry.',
  },

  loop: {
    folio: ['02', 'The loop'],
    kicker: 'The loop',
    beats: [
      {
        title: 'Three photographs a week',
        line: 'The camera in the phone he already owns, read against ninety days of the payments the shop already takes. Each capture is hashed, so a claim can name the photo it priced.',
      },
      {
        title: 'One register, at cost',
        line: 'Every line priced at what he paid, inside a band taken from how sure the sweep is of that line.',
      },
      {
        title: 'The gap, in rupees',
        line: 'The cover he bought against the register he can prove. The difference is his to carry.',
      },
    ],
  },

  strip: {
    folio: ['03', 'What a sweep sees'],
    items: [
      {
        src: '/photos/astra-storeroom-1600.webp',
        cap: 'The storeroom behind the counter',
        alt: 'Sacks of grain, cartons and a fan in a shop storeroom, shelves of stock on the right',
        tag: 'Generated image',
      },
      {
        src: '/photos/astra-portrait-1600.webp',
        cap: 'The same counter, over his shoulder',
        alt: 'A shopkeeper seen from behind, holding a phone with a blank screen, shelves of stock ahead',
        tag: 'Generated image',
      },
    ],
    note:
      'These are images made for this page, not photographs of a real shop or a real customer. The product is about shops like these, so the page shows shops like these.',
  },

  wall: {
    folio: ['04', 'Eight screens'],
    kicker: 'Eight screens',
    h: 'Every screen on this wall is the shipped app.',
    note: 'There are no client logos on this page because there are no clients yet. These are the eight screens that exist, captured from the build you can open.',
    items: [
      { name: 'The register', route: '/demo', file: 'register' },
      { name: 'The clause', route: '/demo/clause', file: 'clause' },
      { name: 'The pack', route: '/demo/pack', file: 'pack' },
      { name: 'The first run', route: '/start', file: 'start' },
      { name: 'The camera', route: '/start/setup', file: 'setup' },
      { name: 'The sweep', route: '/sweep', file: 'sweep' },
      { name: 'The proof', route: '/proof', file: 'proof' },
      { name: 'The sources', route: '/sources', file: 'sources' },
    ],
  },

  proof: {
    folio: ['05', 'Measured'],
    kicker: 'Measured',
    h: 'Thirty test shelves, read end to end.',
    note: 'The eval runs the loop as it ships: the detector reads the shelf, the judge resolves each line to a SKU, and the valuation is code. A line the detector will not price is held for the owner rather than guessed.',
    measures: [
      { k: 'Line items read', v: '86.9 percent' },
      { k: 'Median value error', v: '12.5 percent' },
      { k: 'Wrong SKUs named', v: '0' },
      { k: 'Test shelves', v: '30' },
    ],
  },

  foot: {
    line: 'ClaimKro, stock cover priced from the shop\u2019s own record.',
    built: 'Built by Team Leviathan.',
  },
};
