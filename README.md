# ClaimKro

A kirana's stock cover is priced on a sum insured the shopkeeper guesses once a
year, and settled by a surveyor who deducts for missing records. ClaimKro turns
the merchant's own Paytm payments and settlements plus a weekly sweep of three
shelf photographs into a stock register, prices what the policy leaves him
carrying on a total loss, and turns the same sheet into the evidence pack a
surveyor reads.

Live: https://claimkro.netlify.app

- `/` the front door
- `/demo` the product: the number, the register, where the number comes from, the clause
- `/demo/pack` the sealed evidence pack
- `/start` the first run: the shop, the policy, the account, export and delete
- `/policy`, `/sources`, `/terms`, `/privacy`

The app is Next.js 14 (App Router) in `claimkro/`, served by the Next runtime on
Netlify. It runs on a staged demo merchant with no account, and every screen
that would need a database says so rather than pretending.

## Running it

```
cd claimkro
npm install
npm run build && npm start          # or npm run dev
npm run gate                        # 39 assertions against a running server
npm run check:account               # export and delete against a real SQLite file
```

## What is in the repository

- `claimkro/` the product
- `app/`, `web/` the earlier Python prototype and its static page, kept for the
  detector and the claim-pack model, not deployed
- `evals/` the detector cases

## The three screens

1. **Shelf.** A photo becomes stock lines with a quantity and a confidence
   score. Anything ambiguous is held and turned into a question for the owner.
2. **Register against the sum insured.** The lines reconcile against 90 days of
   supplier payments and settlements. The screen shows the register value and
   its error band, the stated sum insured, the shortfall, and the rupees the
   average clause would leave with the merchant on a total loss.
3. **Claim pack.** The register plus loss photos become a time-stamped evidence
   pack: every file hashed, the ledger extract attached, and a surveyor handoff
   note that states what the pack does not decide.

A fourth tab is the proof layer: the eval table, the injection test and the
agent trace for the last run.

## Quickstart

```bash
python3 -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000     # http://localhost:8000
```

The database seeds itself with one merchant, twelve fast-moving SKUs, ten
supplier payments over 90 days and 90 daily settlements. Click **Scan the
shelf** to generate a shelf photo from that ledger and run the agent.

Postgres instead of SQLite: `docker compose up`, or set `DATABASE_URL` (see
`.env.example`).

## Proof layer

```bash
python3 -m evals.generate_cases   # 30 synthetic shelf photos with ground truth
python3 -m evals.run_eval         # writes evals/results/latest.json
python3 -m pytest -q              # 13 tests
```

Measured on 16 Dec 2026, offline vision baseline, 30 cases:

| Metric | Value |
|---|---|
| Line item recall | 84.3% |
| SKU match precision | 100% of accepted lines |
| Rupee variance, median | 8.1% (mean 19.2%, p90 46.7%) |
| Rupee variance, mean excluding abstentions | 10.2% |
| Abstain rate | 10% (3 of 30 cases) |
| Questions asked | 24 across 30 cases |
| Trace steps per run | 14.6 |
| Injection test | refused, logged, declared value unchanged (Rs 696.76 against the Rs 9,00,000 the receipt asked for) |

What those numbers do and do not mean. The vision step here is an offline
colour and blob detector, so the numbers measure that detector plus the matching
and pricing around it. They are not a claim about a hosted vision model. The
three abstentions are counted in the mean variance and excluded from the
"excluding abstentions" row, because a refusal scored as a 100% miss reads worse
than the system behaves and dropping it silently would read better.

## How the pieces fit

```
app/
  domain/      catalog, matching, reconciliation, average clause, claim pack
  vision/      baseline colour detector, hosted providers, synthetic photos
  harness/     agent loop, tools, guardrails, trace
  api/         FastAPI routes, one page app
evals/         30-case generator, runner, injection case
web/           three screens plus the proof tab
tests/         average clause, matching, guardrails, reconciliation, injection
```

Money decisions are computed in Python, never by a model. The model's job is the
reconciliation judgment: which line is which SKU, whether a gap is timing or a
loss, what to ask the owner, and whether the evidence is good enough to declare.
See `docs/design.md`.

## Regulatory framing the build assumes

- The merchant signs the declaration; the register proposes a number with its
  evidence and its error band.
- A sum insured can be raised mid term by endorsement and never lowered, so the
  register sets the number at inception and re-values monthly.
- Assembling a claim file on a policy the broker placed is ring fenced, and the
  insurer cannot pay anyone but a licensed surveyor to verify a claim. So the
  pack is the merchant's own evidence under a written mandate, and Paytm takes
  nothing from the insurer.
- An under-declared value cuts the claim in proportion, so the proposed number
  is the highest the register supports, rounded up.
- Say "DPDP ready by design", never "DPDP compliant": the Act's duties start
  13 May 2027.

## Known limits

- The photo covers the front shelf, twelve fast movers. Production needs a guided
  multi-photo sweep including the storeroom.
- The hosted vision providers (`openai`, `gemini`) are written to the documented
  request shapes and have not been run here: no API key was available. They fail
  loudly rather than silently falling back.
- Sales are settlement totals with no SKU detail, so they are allocated pro rata
  to the purchase mix. Good enough to flag what to ask about, too coarse to
  accuse anyone.
- Loss cause and date are the merchant's report. The surveyor verifies them.
