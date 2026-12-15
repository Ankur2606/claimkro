# ClaimKro build state

Updated 16 Dec 2026, 04:15 IST. Written so the next session starts where this one stopped.

## Live today
- Render app (the safety net, do not break it): https://stock-register-q6t9.onrender.com
- Repo: https://github.com/Ankur2606/stock-register, branch master. Next build lives in `claimkro/`.
- Nothing is deployed from `claimkro/` yet. Render deploys manually from the dashboard, so a push does not update the live app.

## Known wrong on the live app, corrected only in the Next build
1. The carried figure. Live shows 1,50,362 as "carried on a total loss". On a total loss the sum insured is the ceiling, so he carries 2,91,539, the whole gap. 1,50,362 is the average clause deduction on a claim at full register value and must be labelled as such.
2. Check 7. Live says the sum insured cannot exceed the register value, which contradicts raising cover above the register. The rule is: a claim cannot exceed the register value, the sum insured may.
3. IRDAI timelines. Live still cites the old clocks. The regulator's are in `src/lib/domain/timelines.ts`: circular IRDAI/PP&GR/CIR/MISC/117/9/2024 dated 5 September 2024, surveyor within 24 hours, report within 15 days with Rs 500 a day, decision within 7 days of the report or 15 days from allocation whichever is earlier, interest at bank rate plus 2, mandatory survey at Rs 1 lakh and above for non motor.

## Built and verified in `claimkro/`
- `src/lib/demo/run.ts` recomputes the register, band, average clause and proposed cover from the sweep fixture; matches the live app to the paise (Rs 10,91,539 / 8,69,719 to 12,02,448 / 26.71% / Rs 14,20,000).
- `src/app/api/demo-run/route.ts` is the landing contract.
- Landing: dark zone resolving to paper, `.cine` scoped styles in `src/app/cine.css`, hero, data strip with STALE and derivations, arithmetic, scroll piece with eight states and the handover inside state 5 (`HANDOVER_ANCHOR` in `piece.tsx`), paper sections, footer with the single disclaimer.
- `src/lib/domain/checks.ts` ten checks with the corrected claim cap rule.
- `src/lib/domain/timelines.ts` the regulator's clocks.
- `src/lib/paytm/*` simulator with the real checksum algorithm and the gateway's result codes, switched by `PAYTM_MODE`.
- `src/lib/voice/*` Hinglish quantity parser (Awaaz tables ported, see NOTICE), speech router, sweep recorder.
- `src/lib/harness/*` not written yet: provider router over Gemini, Groq, Superlinked with fallback.

## Queue, in order
1. Patch the three corrections into the live Python app and redeploy, then reseed.
2. Four legal routes from `claimkro-policy-sources-privacy-terms-595fdfd2.md`: policy, sources (33 rows, seven placeholders quarantined at the foot), privacy, terms. Disclaimer written once in `src/lib/copy.ts`, reused verbatim.
3. Document surface from `claimkro-document-surface-c0c531c3.md`: one DocumentShell for register, claim pack and raise request; SVG band, hatch, stamp; watermark as paper tint with knockouts; read-only surveyor line; server-side `/api/documents/{id}.pdf`; print test asserting the id on every page and the footer hash.
4. Type and motion from `claimkro-type-motion-habit-ea3cc1e4.md`: Newsreader, Geist, Geist Mono, Mukta self-hosted with OFL texts; sixteen motion moments; one reduced-motion block; onboarding screens 4 and 6 habit changes.
5. Demo shop screens: register, reconcile, claim pack, proof tab, trace view, injection case.
6. Onboarding, seven screens with every empty and error state.
7. Auth, per merchant records, Postgres, deploy to Vercel (Netlify fallback).
8. Harness provider router and the AI leg.
9. Codex: attach v3-1440.png, v3-390.png and the spec to a Codex chat for the design critique; the composer attachment path did not take the files. Keep its answer verbatim and report it beside ours.

## Fixtures
- `src/data/demo-fixture.json` is the sweep and ledger produced by the Python service. Regenerate with `dump_fixture.py` at the repo root against a fresh DATA_DIR.
- `npm run check:voice` prints the parser cases; `npx tsx check-run.ts` prints the demo run payload.
