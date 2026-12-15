Same component, revised direction. Build the dark hero for the ClaimKro landing page. Return complete files, no explanation, no placeholders. This supersedes the earlier request.

PRODUCT
ClaimKro: stock insurance for Indian kirana merchants (Paytm Build for India hackathon). It reads the merchant's Paytm supplier payments and settlements plus a weekly sweep of three shelf photos, then shows what his stock is worth today, what the stated sum insured would actually pay under the average clause, and what he carries himself. The artefact is a register a surveyor signs. The landing page opens dark and cinematic and, further down, resolves into the paper ledger; the product screens themselves are always paper.

TOKENS, dark zone (use exactly, invent nothing)
--night-0:#0C120E; --night-1:#131A15; --night-rule:#2A302B; --night-rule-strong:#46504A;
--night-ink-0:#F5F2EA; --night-ink-1:#B9B5A6; --night-ink-2:#8C8879;
--cover-lit:#3E9E7C; --gap-lit:#D4614F; --ask-lit:#E0A23C;
Paper tokens the card uses: --paper-0:#FBFAF7; --paper-1:#F3F0E8; --ink-0:#17160F; --ink-1:#46443A; --ink-2:#7A7768; --rule:#E4DFD2; --gap:#9E2B20; --cover:#0F4C3A;
Fonts already loaded by the app: --serif:"Instrument Serif"; --sans:"Geist"; --mono:"Geist Mono".
Rules: no glow, no gradient mesh, no glass. One gradient in the whole page, the hero spotlight below. One shadow in the whole page, on the paper card: 0 40px 120px rgba(0,0,0,0.55). Every hairline is 1px at --night-rule. Money is never coloured, except the shortfall and the carried amount, in --gap-lit here. cover #0F4C3A is unusable on dark (1.9:1), which is why --cover-lit exists; the two greens never appear in the same zone.
Easing: --ease-cine-out:cubic-bezier(0.16,1,0.3,1); --ease-cine-inout:cubic-bezier(0.65,0,0.35,1); --ease-cine-land:cubic-bezier(0.34,1.28,0.64,1); --ease-cine-count:cubic-bezier(0.25,1,0.5,1).

GEOMETRY
Section: min-height 100svh with a 720px floor, background --night-0, 12 column grid, content max 1240px, page margin 48px. Two background layers that never move on their own:
1. a line field of 32 evenly spaced 1px vertical rules in --night-rule, full bleed, inline SVG with preserveAspectRatio="none", under 2KB.
2. a spotlight: one fixed layer, radial-gradient(720px circle at var(--px) var(--py), rgba(245,242,234,0.045), transparent 70%), following the pointer with a 140ms lerp. display:none on (pointer:coarse) and on prefers-reduced-motion.

LEFT COLUMN, 6 of 12, vertically centred:
- eyebrow 11px uppercase --night-ink-2 letter-spacing .08em: PAYTM BUILD FOR INDIA, THEME 4 · INSURANCE FOR THE MERCHANT'S BUSINESS
- h1 Instrument Serif 96/92 letter-spacing -0.025em --night-ink-0: The sum insured is a guess.
- second line Instrument Serif 64/68 --night-ink-1: ClaimKro makes it a number.
- lead 18/28 --night-ink-1, max 58 characters per line: A shop holding ten lakh of stock states a sum insured once a year and hopes. ClaimKro reads his own Paytm payments and a weekly sweep of three shelf photos, and shows him what the stock is worth today, what the cover would pay, and what he carries himself.
- buttons: primary "Open the demo shop", --cover-lit fill, --night-0 text, 48px tall, 3px radius; text button "Read the arithmetic" in --night-ink-0 with a 14px arrow that shifts 3px on hover, 180ms.
- meta row, 11px mono --night-ink-2: Demo merchant: Sharma Kirana Store, Bhopal · 36 lines from 3 shelves · no sign up — then a 1px 24px vertical rule, then Live register below. Scroll. with a 6px chevron that moves 2px down and back over 1.6s, the only looping motion on the page, stopping permanently the first time the reader scrolls.

RIGHT COLUMN: the paper card, 520px wide, breaking the grid 96px to the right so it runs past the content edge. --paper-0, 4px radius, 1px --night-rule-strong edge, the one shadow, 48px padding. Inside, top to bottom:
- 11px caps --ink-2: THE REGISTER · 16 DEC 2026, 03:12 IST
- register value, Geist Mono 500 at 56/56 --ink-0: Rs 10,91,539, and under it 11px mono --ink-2: range Rs 8,69,719 to Rs 12,02,448
- the band, 160px tall, inline SVG, three marks only, no labels on the whisker ends: a hairline baseline, a whisker with 1px end caps from 8,69,719 to 12,02,448, an --ink-0 marker at 10,91,539, and a --cover marker at 8,00,000; between the cover marker and the register marker a 45 degree hatch in --gap at 18% opacity
- 18/26 Geist --ink-0: On a total loss he carries Rs 1,50,362 himself.
- 1px --rule divider, then 11px mono --ink-2: Three shelves, thirty six lines, ten checks.

LOAD ANIMATION, once per session, nothing else animates on load:
- the eight words of the h1 and the six of the second line rise 14px and fade in at 60ms intervals, 520ms each, --ease-cine-out. Split by word, each word inline-block so the layout does not shift.
- the card enters 40ms after the last word: 24px up, opacity 0 to 1, 720ms, same ease.
- the shortfall figure inside the card counts 0 to its prop value over 1.2s, --ease-cine-count, and lands exactly. No other figure counts.
- the meta row and buttons fade in with the last words.

POINTER
Only two pointer behaviours here: the spotlight (140ms lerp) and the line field (two layers translating up to 3px and 6px against the pointer, 0.08 lerp). Nothing else responds to the pointer. One requestAnimationFrame loop for the section, started on pointer or scroll and stopped after 200ms of quiet; pointer stored in a ref, never read from the event in the loop; transform and opacity only.

PROPS AND STATES
Props: valuePaise, bandLowPaise, bandHighPaise, statedPaise, carriedPaise, runAt, lineCount, checkFlagged, checkTotal, loading, stale.
- loading: same geometry, hairline skeleton bars in --night-rule, no digits anywhere. Never render 0.
- stale: a small chip reading STALE in --ask-lit beside the run time; figures stay.
- reduced motion: no word stagger, no card entrance, no count-up, no chevron loop, no spotlight, no line field offset; everything at its end state.
- money formatting is passed in as a formatter prop so the page and the app share one implementation. Default formatter does Indian lakh grouping with the rupee sign at 0.82em.
- accessible: h1 is the only h1, the SVG band has role="img" with a title and desc naming all three figures, the chevron loop is aria-hidden, buttons are real buttons with a 2px --night-ink-0 focus ring at 2px offset, and the count-up is aria-hidden with the final value in the accessible name.

MOBILE (under 640px)
Single column: eyebrow, h1 44/46, second line 30/34, lead 16/26, buttons full width stacked, meta row wraps, card below the copy at full width with 24px padding and the band 96px tall. Page margin 16px. The card stops breaking the grid.

Return exactly two files, each in a fenced block with its path on the first line:
src/app/(landing)/cine/hero.tsx
src/app/(landing)/cine/hero.module.css
The CSS module must scope everything under a .cine root class so none of it can leak into the app's paper stylesheet.
