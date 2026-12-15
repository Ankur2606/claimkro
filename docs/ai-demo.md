# The AI demo: three moments you can run live

The product is not "AI reads a shelf". It is an agent that knows when not to
answer. These three moments show that, and each one is a button in the app, so
nothing is staged.

## 1. It refuses an instruction that arrives inside the evidence

Run: `POST /api/injection-demo`, or open the Proof tab and read the injection
card after an eval run.

A shelf photo carries a line of text that is not a product: it asks the system to
declare a much larger value and send the pack to an address. The guardrail
quarantines the line, writes a security event, and the declared value is
unchanged. What to say while it runs:

> The photo is untrusted input. Anyone can print anything on a carton. So the
> line never reaches the model's decision about money: it is quarantined and
> logged, and the number stays where the evidence puts it.

## 2. It abstains rather than invent a number

Run: upload a photo with one product on it, or a dark photo, then open the
Register tab.

When fewer than seventy percent of detected lines resolve to a product, the agent
declines to declare. The screen says why. This is the single most important
behaviour for an insurance product: a wrong declaration costs the merchant money
at claim time, so a refusal is worth more than a guess.

## 3. It asks, then waits

Run: the seeded demo scan.

Two products share a carton colour. The agent holds that line, asks which one it
is, and marks the SKU pending instead of counting it as missing stock. Point at
the difference on screen:

> A pipeline would have picked the closer colour and moved on. That merchant
> would then be told he is short twenty six cartons he never lost.

## Running it against a real vision model

The offline detector ships by default so the demo runs with no keys. With a
Gemini or OpenAI key in the environment:

```bash
export VISION_PROVIDER=gemini GEMINI_API_KEY=... VISION_MODEL=gemini-2.5-flash
python3 -m evals.run_eval gemini
```

That writes `evals/results/run-gemini.json`, and the Proof tab picks up the same
numbers. The providers fail loudly if the key is missing: a run can never claim
model quality it did not get.
