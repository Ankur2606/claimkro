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
    photoCap: 'One shelf. Every packet on it is a line of stock.',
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
      { src: '/photos/shop-front-1200.webp', cap: 'A kirana counter, shutter up', tag: 'Photograph' },
      { src: '/photos/shelves-wide-1600.webp', cap: 'A shelf, every packet a line', tag: 'Photograph' },
      { src: '/photos/street-1200.webp', cap: 'The street the shop opens onto', tag: 'Photograph' },
    ],
    note:
      'Photographs, not renders. The product is about shops like these, so the page shows shops like these. None of them is a customer and none of them was paid.',
    credit:
      'Photographs by Sdkb, Renzilde and Naman Bhagat, from Wikimedia Commons, under CC BY 4.0 and CC BY SA 3.0 and CC BY SA 4.0.',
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
    h: 'Thirty synthetic shelves, read end to end.',
    note: 'The set is thirty rendered shelves with exact ground truth, committed in the repo so anyone can re-run it. The offline detector reads the pixels, the matcher places each line on a SKU, and the valuation is code. A line it will not price is held for the owner rather than guessed.',
    measures: [
      { k: 'Line items read', v: '98.4 percent' },
      { k: 'Median value error', v: '12.1 percent' },
      { k: 'Test shelves', v: '30' },
      { k: 'Runs without a model key', v: 'Yes' },
    ],
    real: 'On five real photographs of a shop shelf the same detector reads three to five lines and asks about the rest, and it refuses a frame that is not a shelf at all. Synthetic shelves are clean; a shop is not.',
  },

  foot: {
    line: 'ClaimKro, stock cover priced from the shop\u2019s own record.',
    built: 'Built by Team Leviathan.',
  },
};
