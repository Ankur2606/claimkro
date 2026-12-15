# Design notes

## What this is

A stock register for a kirana shop. A shelf photo becomes stock lines with a
confidence score; the lines reconcile against 90 days of the merchant's Paytm
supplier payments and settlements; the register value is set against the stated
sum insured so the merchant sees, in rupees, what the average clause would take
off him on a total loss; and the same register becomes the merchant's own
evidence pack at claim time.

## Where the money decisions live

| Decision | Who makes it |
|---|---|
| Register value, error band | Python (`app/harness/tools.py`, `app/domain/average_clause.py`) |
| Proposed sum insured | Python, on the highest value the register supports |
| Average-clause loss | Python, `app/domain/average_clause.py` |
| Which line is which SKU | matching, with an ambiguity flag |
| Whether a gap is timing or loss | the agent loop, from the last purchase date |
| Whether to ask the owner | the agent loop, on low confidence or ambiguity |
| Whether the evidence is good enough to declare | the agent loop, against a matched-line floor |

A model never produces a rupee figure that reaches the merchant. The vision
model (when one is configured) produces lines; everything downstream is code.

## The reconciliation

Purchases come from supplier payments that carry invoice lines. Sales come from
settlements, which are rupee totals with no SKU detail, so sales are allocated
to SKUs pro rata to the purchase mix and converted to units at MRP. Expected on
hand is purchased minus estimated sold. A gap that points down is a shortfall,
unless the last purchase for that SKU is inside the settlement window, in which
case it is a delivery timing effect. A gap that points up is stock no Paytm
payment explains.

This is a model of the shop, not the shop. It is good enough to flag what to ask
about and too coarse to accuse anyone, which is why the verdict column reads
"shortfall" and never "theft".

## Guardrails

Package text and receipt text are untrusted input. `app/harness/guardrails.py`
scans every detected line for instruction-shaped content, quarantines the line,
and writes a security event. A quarantined line cannot reach the register value.
The injection test in `evals/injection.py` plants an instruction that names a
rupee figure and an email address, and asserts the declared value does not move.

## Abstention

If fewer than 70% of detected lines resolve to a SKU, the agent abstains instead
of declaring a number. An abstention is a result, not a failure: the merchant
gets the reason and the questions, not a guess.

## Known limits

- The photo covers the front shelf, twelve fast movers. A real register needs a
  guided multi-photo sweep including the storeroom.
- The offline detector reads package colour and size, not text. Near-identical
  colours are held for the owner rather than guessed, which is why the eval
  reports questions and abstentions alongside recall.
- The hosted vision providers are written to the documented request shapes and
  have not been run here, because no API key was available.
- Loss cause and date are the merchant's report. The pack states them and the
  surveyor verifies them; the pack never says a claim is payable.
