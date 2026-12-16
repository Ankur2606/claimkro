# ClaimKro

A kirana shop's stock cover is priced on a sum insured the shopkeeper guessed once a year, and
settled by a surveyor who deducts for missing records. ClaimKro builds the register from the
merchant's own Paytm supplier payments and settlements plus a weekly sweep of three shelf
photographs, prices what the policy leaves him carrying on a total loss, and turns the same
sheet into the evidence pack a surveyor reads.

Built for the Paytm Build for India challenge by Team Leviathan.

Live: https://claimkro.netlify.app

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
