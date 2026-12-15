Write production code for one React component. Return complete files, no explanation, no placeholders.

CONTEXT
ClaimKro is a stock-insurance product for Indian kirana merchants, built for the Paytm Build for India hackathon. It reads a merchant's Paytm supplier payments and settlements plus a weekly sweep of three shelf photos, then shows what the stock is worth today, what the stated sum insured would actually pay under the average clause, and what the merchant carries himself. The register it produces is a document a surveyor signs, so the interface is designed as a surveyor's ledger: paper, ink, hairlines, tabular figures, one stamp.

DESIGN SYSTEM (use exactly these, do not invent new colours)
:root{
  --paper-0:#FBFAF7; --paper-1:#F3F0E8; --card:#FFFFFF;
  --ink-0:#17160F; --ink-1:#46443A; --ink-2:#7A7768;
  --rule:#E4DFD2; --rule-strong:#C9C2B0;
  --cover:#0F4C3A; --cover-tint:#E4EEE8;
  --gap:#9E2B20; --gap-tint:#F6E4E0;
  --ask:#A96A00; --ask-tint:#FBF0D9;
  --navy:#012B72; --cyan:#00B9F1;
  --sans:"Geist","Noto Sans Devanagari",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
  --mono:"Geist Mono",ui-monospace,SFMono-Regular,Menlo,monospace;
  --serif:"Instrument Serif",Georgia,serif;
}
Type scale: hero h1 Instrument Serif 64/60 letter-spacing -0.02em in --ink-0; hero second line Instrument Serif 40/44 in --ink-1; section h2 Instrument Serif 40/44; body 15/24; lead 18/28; labels 11px uppercase mono letter-spacing 0.06em in --ink-2; figures mono with font-variant-numeric: tabular-nums.
Radii: 2px on inputs and small chips, 3px on cards. Borders 1px var(--rule); a strong rule is var(--rule-strong). No shadows except one: the paper slip may carry 0 1px 0 var(--rule).
Grid: 1240px max width, 48px side padding (16px under 640px). Hero is two columns 7fr / 5fr with 64px gutter, 96px top padding. Under 1024px it stacks.
Money is always formatted Indian style: Rs 10,91,539 (lakh grouping), rupee sign at 0.82em.

TASK
Build the landing hero for this product as a client component.

Layout, left column:
- eyebrow, 11px uppercase mono: PAYTM BUILD FOR INDIA, THEME 4 · INSURANCE FOR THE MERCHANT'S BUSINESS
- h1: The sum insured is a guess.
- second line, smaller serif: ClaimKro makes it a number.
- lead paragraph: A shop holding ten lakh of stock states a sum insured once a year and hopes. ClaimKro reads the merchant's own Paytm supplier payments, settlements and a weekly sweep of three shelf photos, then shows him what his stock is worth today, what his cover would actually pay, and what he carries himself.
- two buttons: primary "Open the demo shop" (cover green, 44px tall, 3px radius) and a text button "Read the arithmetic" with a 14px arrow that shifts 3px on hover.
- under the buttons, 11px mono in --ink-2: Demo merchant: Sharma Kirana Store, Bhopal · 36 lines from 3 shelves · no sign up

Right column: the register panel, a card frame with a 1px rule and 3px radius, containing:
- a label row: REGISTER VALUE on the left, the run time on the right in 11px mono
- the figure Rs 10,91,539 in mono 40px, and under it "range Rs 8,69,719 to 12,02,448" in 11px mono --ink-2
- the band graphic, drawn in SVG, 72px tall: a hairline baseline, a whisker from 8,69,719 to 12,02,448 with 1px end caps, a filled --ink-0 marker at 10,91,539 labelled "register", and a --cover marker at 8,00,000 labelled "stated cover". Between the cover marker and the register marker, a 45 degree hatch in --gap at 18% opacity, and the gap labelled 26.71% in --gap, 11px mono, above the hatch.
- three rows, hairline separated, 13px: "Carried on a total loss" / Rs 1,50,362 in --gap; "Proposed cover" / Rs 14,20,000 in --cover; "Checks flagged" / 2 of 10 in --ask.
- a slip at the bottom of the card, --paper-1, with three 11px mono notes: "Register value at cost, not at market.", "The low end assumes every uncertain line was over-counted.", "Offline detector, 0 tokens spent."

Motion, and this is the part that has to feel cinematic without a video: on mount, the whisker draws left to right over 400ms, the two markers land 240ms after it, the hatch fades in over 400ms, the three figures count up over 560ms, and the three slip notes fade in 60ms apart. Stagger the left column: eyebrow, h1, second line, lead, buttons, meta, 70ms apart, 12px rise, 260ms each. All easing cubic-bezier(.2,.7,.2,1). The card may take pointer depth of at most 6px, opposite the pointer, returning to zero over 240ms on leave. Nothing else on the page responds to the pointer.

REQUIREMENTS
- React 18 + TypeScript, one component file and one CSS module. No external libraries, no Tailwind, no images, no fonts to load (they are loaded by the app already). Use the CSS custom properties above.
- All numbers come from props with sensible defaults matching the figures above; nothing about the layout may shift when a number gets longer (tabular numerals, min-widths).
- Loading state: when a `loading` prop is true, render the same geometry with hairline skeleton bars and no digits. Never render 0.
- Stale state: when `stale` is true, show a small chip reading STALE in --ask next to the run time, and keep the figures.
- Respect prefers-reduced-motion: no transforms, no counting, everything at its end state immediately.
- Accessible: the SVG band has a title and desc, the markers are labelled, buttons are real buttons or anchors with visible focus rings (2px outline offset 2px in --ink-0), and the count-up is aria-hidden with the final value in an aria-label.
- Only transform and opacity animate. No layout properties, no filters, no box-shadow animation.
- Mobile under 640px: single column, h1 34/36, second line 26/30, lead 16/26, buttons full width stacked, the card below the copy at full width, band 56px tall.

Return exactly two files, each in a fenced block with its path as the first line comment:
src/app/(marketing)/hero.tsx
src/app/(marketing)/hero.module.css
