# Design handover, 16 Dec 2026, 18:32 IST

Production is live at https://claimkro.netlify.app from master commit 1bfd750.
What is on it: the ink design, the empty dashboard state (no figure until the
rebuilt run lands), one ink manifest with the old white icons deleted, the PWA
(worker, offline screen, install path), the account screens, and the prune where
/demo redirects to /app and /demo/pack to /claims.

## Next, in this order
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
