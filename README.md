# ClaimKro

A kirana shop's stock cover is priced on a sum insured the shopkeeper guessed once a year, and
settled by a surveyor who deducts for missing records. ClaimKro builds the register from the
merchant's own Paytm supplier payments and settlements plus a weekly sweep of three shelf
photographs, prices what the policy leaves him carrying on a total loss, and turns the same
sheet into the evidence pack a surveyor reads.

Built for the Paytm Build for India challenge by Team Leviathan.

Live: [claimkro.netlify.app](https://claimkro.netlify.app/)

## The product, screen by screen

- `/` the front door. One line, one sentence, one way in, and the mechanism as a loop of four
  beats built from the run's own figures.
- `/demo` the register. The figure, the bar, the three rows that say where it comes from, the
  range the sweep supports, and four rows that open into the sweep, the reconciliation, the
  average clause and the pack.
- `/demo/clause` the clause as arithmetic. The cover over the register, the ratio to four
  places, and the five rows that close to the paise.
- `/demo/pack` what the pack holds, the regulator's clocks, and the seal.
- `/start` the account. What is held, the export, the delete, and the sentence that says the
  register, the photographs and the pack are the merchant's.
- `/start/setup` the first run: the shop, the policy, the account.
- `/about` the team, and `/policy`, `/sources`, `/terms`, `/privacy` the documents.

The demo runs on one staged merchant with no account. Every screen that would need a database
says so rather than pretending, and the export on the demo hands back the staged run as a file
marked as the staged run.

## Architecture

Three diagrams, drawn from the code in this build. A node or a check that is not in the code is not in the diagram.

### The system

![System architecture, browser to database](docs/diagrams/diagram-1-system.png)

The browser routes, the route handlers, Postgres, the vision model and the payment ledger, in the order a sweep and a claim take.

### Every model in the product

Three model calls exist in this build. Each one reads something and reports what
it saw. None of them decides money, and none of them decides whether the event
happened.

| Where it runs | Model | What it is allowed to do | What it is not allowed to do |
| --- | --- | --- | --- |
| Sweep reader, one call per shelf photo (src/lib/harness/read-photo.ts) | `gemini-3.1-flash-lite` by default, `PRODUCT_VISION_MODEL` overrides; a second pass by `gemini-2.5-flash` (`HARNESS_CRITIC_MODEL`) through the same Google endpoint, with an OpenAI-shaped fallback provider when `FALLBACK_API_KEY` is set | Place groups of identical packs: shape, colour, row, how many stand together. Name a brand only if it can be read. | Price anything, name a product as fact, or decide a line is accepted. |
| Catalogue ranking, once per sweep (src/lib/harness/semantic.ts) | An embedding model over the shop's own catalogue | Order the catalogue's existing codes against the words the reader produced, so a miss becomes a question. | Return a code the catalogue does not hold, invent a price, or gate a sweep. Every failure falls back to literal name and colour matching. |
| Loss photo check, once per claim (src/lib/product/loss-vision.ts) | `gemini-2.5-flash` by default, `PRODUCT_LOSS_MODEL` overrides, same fallback provider | Read the loss photo and answer whether it shows damaged stock consistent with the declared loss type (yes / no / cannot tell), with one line saying why. | Change any quantity or amount in the file, price anything, rule on whether a flood or fire happened, or block a claim. No key, a timeout, a refused request or an unparseable answer all come back as cannot tell, which leaves the number where the register put it. |

Item counting is off by default: the reader is not sent the claimed items, and no quantity is capped by the photo. `PRODUCT_LOSS_COUNTING` turns it on, and with it on the model also counts damaged units for each claimed item and can lower a quantity.

What code decides instead, in every case: the catalogue match and the supplier
cost (`src/lib/harness/register.ts`), the valuation arithmetic
(`src/lib/harness/valuation.ts`), the claim's seven checks and every sentence in
them (`src/lib/product/claims.ts`, `src/lib/product/location.ts`), the cap on a
claimed line, which is the smaller of what was claimed and what the register
supports, with a third number, what the photo counted, added only when counting
is on, the state of the file, and the SHA-256 fingerprint that seals it. The loss
type is declared by the owner, is stored as declared, and is labelled as declared
on the screen and in the file.

The seven checks, in the order the claim file shows them: Recorded quantities,
Photograph fingerprints, Loss shown in the photo, Damage at supplier cost, Policy
on date of loss, Sweep at the insured address, Loss photographed on site. The
eighth row on that screen, "Insurer decision", is not a check: it says so on its
own badge, because this app never sees an insurer's decision. Only the seven
count toward "N of 7 checks passed", and a row that was not measured is reported
on its own line rather than counted as a pass.

**No model sits in the money arithmetic.** Every rupee in a claim comes from a
stored supplier cost multiplied by a counted quantity. The loss photo check reads
the photograph and answers one question, whether it shows damage consistent with
the declared loss type, and that answer sets the third check to pass, review or
not measured. It never changes any quantity or amount in the file: the number
stays exactly where the register put it, whether the photo shows damage, shows
none, or could not be read.

### The LangGraph harness, every node and edge

![LangGraph nodes and edges](docs/diagrams/diagram-2-graph.png)

Ten nodes as compiled in claimkro/src/lib/harness/graph.ts: intake, extract, guardrail, judge, judge_tools, owner, value, clause, seal, abstain. Retries sit on extract only. Abstention can fire from extract, guardrail or judge, and every other edge is unconditional, so a run ends at seal or at abstain and never in a half priced state.

### The policy checks as gates

![Policy checks as gates](docs/diagrams/diagram-3-gates.png)

Eight stages from frame stored to total, and the seven gates a line passes before it carries a rupee figure: guardrail, bulk gate, outlier demotion, price sanity, cover cap, claim checks and surveyor route. The ten checks behind them are in claimkro/src/lib/domain/checks.ts.

## Running it

```
cd claimkro
npm install
npx prisma generate                 # the deploy regenerates against Postgres, so run this first
npm run build && npm start          # or npm run dev
npm run gate                        # 40 assertions, against a server on 3100
npm run check:account               # export and delete against a real SQLite file
```

Deploys are not git linked. The site is built and uploaded from this machine:

```
cd claimkro
NETLIFY_AUTH_TOKEN=... ./node_modules/.bin/netlify deploy --build --prod --skip-functions-cache
```

## Where the numbers come from

No figure on any screen is typed into markup. The register value, its band, the shortfall, the
share, the average clause deduction and the raise are all computed from
`claimkro/src/data/demo-fixture.json` on every request, and the pack id is a hash of that same
payload, so the page and the document cannot drift apart.

The gate is the guard on all of it: `claimkro/scripts/gate.ts` reads what the running server
actually serves and checks it against the payload, at 390 and at 1440, with every row open.

## What is in the repository

The product is `claimkro/`. Everything else is either the record of how it got here or the
documents around it.

- `claimkro/` the product, a Next.js 14 app in the App Router. This is the whole of what ships.
- `legacy/` the earlier Python prototype, its static page, the detector cases and the old
  Dockerfile. Kept for the record. Not deployed, and not the product.
- `docs/` the demo script, the design notes and the build state.

## The honest limits

- The demo merchant is staged. The sweep photographs are staged, the ninety days of payments
  are staged, and three of the ten checks in the pack say SAMPLE because there is no third
  party to compare against yet.
- The detector in this build runs offline. A regenerated run read by the vision model is in
  progress, and when it lands this line changes in the same commit.
- The team's photographs, roles and links are empty slots on `/about` because nobody has sent
  them. The page says so rather than filling them with stock images.
- ClaimKro is a technology layer. The policy is the insurer's, the decision on a claim is the
  insurer's, and the signature on the sum insured is the merchant's.

## Running it locally

1. `cp .env.example .env.local` and fill it in. Nothing in the example file has a value.
2. `npm install` (this also generates the Prisma client), then `npm run dev`.

What is required and what happens when it is missing:

- `DATABASE_URL` and `AUTH_SECRET` are required. Without a database every screen that reads
  a figure answers "The database is not available", and without a secret of at least 32
  characters no session can be signed, so every route stays closed rather than falling back
  to a guessable default.
- `GEMINI_API_KEY` is required to read a photograph. Without it the sweep opens and the
  reader fails on the frame; nothing else in the app needs it.
- `GMAIL_SMTP_USER` and `GMAIL_SMTP_PASS` are required for the email sign-in link only.
  Without them the link cannot be sent, but the demo door at `/api/auth/demo?next=/app`
  still opens a working sample shop with no email at all.
- Everything else is optional: Sarvam voice, the Paytm simulator values, and the script
  only variables at the end of the example file. The screens that use them say so when the
  value is absent; nothing else degrades.

So with just a database and a secret you get a running app with the demo shop and the email
sign-in disabled. With the Gemini key you get the reader as well.

## What breaks without a key

`.env.example` is reconciled against the code: every variable in it is read
somewhere in this repository. The production deployment sets `DATABASE_URL`,
`AUTH_SECRET`, `GMAIL_SMTP_USER`, `GMAIL_SMTP_PASS` and `GEMINI_API_KEY`.

- No `DATABASE_URL`: nothing starts; every page that reads the register fails.
- No `AUTH_SECRET`: the session cookie cannot be signed, so nobody signs in. The
  sample workspace still opens through the demo door.
- No `GMAIL_SMTP_*`: the email sign-in code cannot be sent; only the sample
  workspace is reachable.
- No `GEMINI_API_KEY`: a sweep still saves the photo and the frame digest, but no
  stock lines are read from it, so the register is empty until it is typed in. A
  claim still builds: the loss photo check reports cannot tell, is shown as not
  measured, and caps nothing.
- No `SARVAM_API_KEY`: voice transcription answers "not configured". Nothing else
  is affected. Paytm is a simulator and is not configured in production at all.
