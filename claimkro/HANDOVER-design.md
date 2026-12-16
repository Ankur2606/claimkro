# Design handover, 16 Dec 2026, 18:32 IST

Production is live at https://idyllic-lollipop-42a46e.netlify.app from master commit 1bfd750.
What is on it: the ink design, the empty dashboard state (no figure until the
rebuilt run lands), one ink manifest with the old white icons deleted, the PWA
(worker, offline screen, install path), the account screens, and the prune where
/demo redirects to /app and /demo/pack to /claims.

## Next, in this order (latest brief, 18:41)

1. The tour, now, without waiting for the rebuilt run: one public anonymous
   route, seven steps, no rupee figure on any step. The money steps say what
   they will say instead of printing a number. A fixed line on every step that
   says it is a tour and not the shop. Steps as a query parameter so old
   /demo links land on the matching step. Anonymous /app renders the tour.
   Then the hero in the same commit: headline, one paragraph, one accent
   "See it work", one quiet "Get a shop", footer. "See the numbers" comes off
   the landing. A later commit fills the figures and touches only numbers.
2. Transactions against the money trail API, printing its own paidOut,
   settledIn, net and closing balance, with the seeded flag shown per row.
3. The trace against the stage channel, a real failed state on the step that
   died, and the model stage shown as one honest step with no percentage.
4. The rest of the audit list.

Each tour step must show what the product actually did from a real run. A step
that cannot be shown from a real run is not in the tour yet.

## Superseded plan
1. The shop window landing: one headline, one paragraph, three buttons (open the
   app, see it work, set up a shop), a four link footer (about, privacy, terms,
   sources). No figures, no screen shots, no feature list, no body links to the
   footer pages.
2. One public walkthrough route replacing /demo, /demo/pack and /demo/clause:
   read only, no account, no model call, no database write. Seven steps on a
   fixed example shop, each step carrying a line that says this is a tour and not
   your shop. Every figure read from the same run the app reads, so there is one
   set of numbers in the tree. Old routes redirect to the matching step.
3. /pay stays inside the app only, reached from the gap. /start/merchant becomes
   the third landing button.

## Open, not mine to close
- /claims logs a 401 on production: its own fetch runs before there is a
  session. Either gate the fetch or sign the visitor in first.
- The six conflicted routes were checked for 200, no console error and no
  overflow, and /app was checked as pixels. The captures of /pay, /proof,
  /start, /start/merchant and /sweep exist but were not eyeballed frame by frame.
- The sweep screen's ask taps only render after a run, so a model call is needed
  to confirm they survived the merge.
- The landing still prints five rupee strings, /proof seven, /policy five,
  /demo/clause ten, /sources eight. All of them are the stored run. The shop
  window landing removes the landing's, the walkthrough replaces the rest, and
  none of them should print the rebuilt run until it exists.

## How to check a change here
- `npx prisma generate --schema prisma/schema.postgres.prisma` before a local
  build, or the generated client is stale.
- `node tools/ui-map/measure.js` then `python3 tools/ui-map/make_map.py`: the
  second exits non zero if any page has no way in, which is a failing test.
- Contrast is measured from computed colours, not eyeballed: the floor on the
  ink system is 4.73 to 1 (secondary text), body text 9.32 to 1.
