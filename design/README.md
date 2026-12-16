# The ClaimKro design system

One page of rules, and the tokens that enforce them. `design/tokens.css` is the
source of truth; `claimkro/src/app/tokens.css` carries it into the app and
`claimkro/src/app/globals.css` reads from it, so no component is allowed to
invent a colour, a size or a duration of its own.

`claimkro/src/app/tokens.css` is a copy of this file, because the app cannot import from
outside its own directory. Change both in the same commit; if they disagree, the app wins and
this page is wrong.

The design system sits at the repository root while the app sits in `claimkro/`. The split is
deliberate for now: the tokens outlive any one app, and the next screen should start from them
rather than from whatever the last one happened to use. It is not a bug, and `npm run assets`
fails if the app's copy drifts from this file.

## The palette

Two grounds and one colour.

| Token | Value | On | Contrast | Used for |
| --- | --- | --- | --- | --- |
| `--paper-0` | `#FBFAF7` | | | the page, daylight |
| `--paper-1` | `#F3F0E8` | | | a tinted band inside the page |
| `--ink-ground` | `#0C120E` | | | the night ground: landing, hero only |
| `--ink-0` | `#17160F` | paper | 16.4:1 | body |
| `--ink-1` | `#46443A` | paper | 9.1:1 | secondary |
| `--ink-2` | `#6F6C5E` | paper | 5.6:1 | labels, captions |
| `--ink-text` | `#FBFAF7` | night | 18.2:1 | body |
| `--ink-text-2` | `#B9B5A6` | night | 9.4:1 | secondary |
| `--ink-label` | `#A9A495` | night | 7.6:1 | labels |
| `--deficit` | `#E0685A` | night | 5.78:1 | the gap |
| `--deficit-paper` | `#A8402F` | paper | 5.71:1 | the gap |
| `--cover` | `#0F4C3A` | paper | 8.4:1 | covered money, primary action |

**The red rule.** Red is only ever the uncovered rupees: the shortfall, the
hatched band, the deduction the clause makes, the gap in the workflow. It is
never a brand accent, never a button, never a form error, never decoration. If a
red appears anywhere a rupee gap is not, it is a bug. The band in the figure
tells its regions apart by weight (2px against 1px), not by hue, so it survives
a greyscale print.

Amber (`--ask`, `--ask-text`) is a question we are asking the merchant, not a
warning about him. Green (`--cover`) is money that is covered, or the one primary
action on paper.

## The type scale

Four faces, four jobs:

| Token | Face | Job |
| --- | --- | --- |
| `--figure` | Archivo | the display face, and it carries the numbers |
| `--voice` | Anek Latin | speaks the page |
| `--merchant` | Anek Devanagari | speaks for the shop, Devanagari first |
| `--mono` | Geist Mono | anything a machine wrote: a hash, a time, a SKU |

Sizes are 11 / 13 / 15 / 18 / 22 / 28 / 34 / 44 / 62 with their line heights, in
`tokens.css` as `--t-*` and `--lh-*`. Nothing on screen goes below 11px, and at
390 that floor is checked on every screen. Body is 15/24; a caption is 13/20; a
figure is 44/46 at 390 and 62/60 at 1440.

## Spacing

A 4px base in eight steps: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 (`--s-1` to
`--s-10`). Sections are `--s-8` apart at 390 and `--s-9` at 1440. Nothing uses a
value that is not on this list.

## Shape

Sheets and buttons are squared (`--r-1: 2px`), because this is a document, not an
app card. `--r-pill` exists for exactly one thing: the beat dots in the workflow
strip.

## Motion

One easing curve (`--ease`) and one snap curve (`--ease-snap`), three durations
(`--d-fast` 120ms, `--d-base` 220ms, `--d-beat` 520ms, `--d-snap` 640ms).

Rules:

1. Motion explains a change; it never decorates an idle screen.
2. Nothing moves on its own except the workflow strip on the landing, and that
   stops the moment a finger touches it.
3. Every animated surface honours `prefers-reduced-motion: reduce` by jumping
   straight to its end state.
4. The landing strip never animates a layout property: it moves a transform and
   cross-fades opacity, so it stays on the compositor at 60fps on a mid-range
   Android.

## Components

| Component | File | What it is |
| --- | --- | --- |
| `Hero` | `src/components/landing/hero.tsx` | the figure and the one sentence that says what it is |
| `Workflow` | `src/components/landing/workflow.tsx` | the four-beat loop, swipe driven |
| `Band` / `BandSmall` | `src/components/landing/band*.tsx` | the cover against the register, drawn to scale |
| `RegisterSheet` | `src/components/landing/register-sheet.tsx` | the register as a document |
| `Sources` | `src/components/landing/sections.tsx` | the captures, the two money trails, the reconciliation |
| `Clause` | `src/components/landing/sections.tsx` | the average clause, row by row |
| `Measured` | `src/components/landing/sections.tsx` | the eval, quoted from the run |
| `Refusals` | `src/components/landing/sections.tsx` | what the product will not do |
| `Footer` | `src/components/landing/sections.tsx` | the company footer and the one disclaimer |
| `Zones` | `src/components/landing/zones.tsx` | the two grounds and the fold between them |
| `SweepCapture` | `src/components/sweep/capture.tsx` | the real camera path: file input with capture, viewfinder behind it |
| `Onboarding` | `src/components/onboarding/onboarding.tsx` | the first run, seven screens |

Buttons are `.btn` (primary, on paper) and `.btn-ghost` (secondary), both defined
once in `globals.css`. A chip is `.vchip` and its colour is the verdict's, never
the gap's red.

## Assets

`design/asset-library.md` lists every file in `claimkro/public/` with what it is, its
size, and the screens that use it. `claimkro/public/assets/manifest.json` is the same
list, machine readable, generated by `npm run assets` (`scripts/asset-manifest.mjs`).
Nothing stock that is not used ships.
