# The ClaimKro design system

One page of rules, and the tokens that enforce them. `design/tokens.css` is the
source of truth; `claimkro/src/app/tokens.css` carries it into the app and
`claimkro/src/app/globals.css` reads from it, so no component is allowed to
invent a colour, a size or a duration of its own.

`claimkro/src/app/tokens.css` is a copy of this file, because the app cannot
import from outside its own directory. Change both in the same commit; if they
disagree, the app wins and this page is wrong. `npm run assets` fails if the
app's copy drifts from this file.

## The two faces, and why

| Token | Face | Job |
| --- | --- | --- |
| `--display` | Fraunces | every sentence a person wrote, and the figures |
| `--text` | Archivo | tables, labels, captions, anything beside a figure |
| `--mono` | Geist Mono | anything a machine wrote: a hash, a run id, a time |
| `--deva` | Mukta | the shop's own Devanagari |

Fraunces is a soft serif with an optical size axis and a wonk axis, so the same
face sets a 70px headline and a 22px row without either looking borrowed, and the
display sizes can be turned one notch off true where the page needs a hand in it.
Archivo is a newspaper grotesque on a weight and a width axis, which is what lets
a label sit tight under a rupee figure. Both are SIL Open Font License, self
hosted, no budget and no third party request.

Instrument Serif and Instrument Sans, the pair this replaced, are gone: that
pairing is the default editorial look of the last two years and it is most of
why the page read as a template.

Sizes are 11 / 13 / 15 / 18 / 22 / 28 / 34 / 44 / 62 / 76 / 104 with their line
heights, in `tokens.css` as `--t-*` and `--lh-*`. Nothing on screen goes below
11px, and at 390 that floor is checked on every screen. Body is 15/24.

## The palette

Three inks and one ground colour, taken from the two risograph plates.

| Token | Value | On | Used for |
| --- | --- | --- | --- |
| `--paper-0` | `#F3EADA` | | the page, the plates' own bone |
| `--paper-1` | `#EBDFC9` | | a tinted band inside the page |
| `--paper-2` | `#E2D4B9` | | the mat a photograph or a screen sits on |
| `--ink-ground` | `#14130F` | | the night ground: hero and proof only |
| `--ink-0` | `#1A1815` | paper | body, 15.1:1 |
| `--ink-1` | `#46423A` | paper | secondary, 8.2:1 |
| `--ink-2` | `#6B6558` | paper | labels, 5.0:1 |
| `--ink-text` | `#F3EADA` | night | body, 15.1:1 |
| `--ink-text-2` | `#C6BDA8` | night | secondary, 9.6:1 |
| `--ink-label` | `#A79C84` | night | labels, 7.1:1 |
| `--deficit-paper` | `#A32A18` | paper | the gap, as text, 5.7:1 |
| `--signal` | `#D8361F` | paper | the gap, as a mark: the hatch, the bar |
| `--deficit` | `#E8604A` | night | the gap on the night ground |
| `--cover` | `#1F5340` | paper | covered money, a primary action |

**The red rule.** Red is only ever the uncovered rupees: the shortfall, the
hatched band, the deduction the clause makes, the gap in the workflow. It is
never a brand accent, never a button, never a form error, never decoration. If a
red appears anywhere a rupee gap is not, it is a bug. The band tells its regions
apart by weight and by hatch, not by hue alone, so it survives a greyscale print.

Amber (`--ask`) is a question we are asking the merchant. Green (`--cover`) is
money that is covered, or the one primary action on paper.

## Spacing and shape

A 4px base in ten steps: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 (`--s-1` to
`--s-10`). Sheets and buttons are squared (`--r-1: 2px`). `--r-pill` exists for
the beat rail and nothing else.

## Motion

One easing (`--ease`), one snap curve (`--ease-snap`), four durations
(`--d-fast` 140ms, `--d-base` 260ms, `--d-beat` 600ms, `--d-snap` 760ms).

1. Motion explains a change; it never decorates an idle screen. Nothing on the
   site moves on its own.
2. The landing's scroll driven work uses framer-motion: `useScroll` on a ref,
   `useMotionValueEvent` to choose a beat, `useTransform` to draw the band. No
   hand rolled scroll listener anywhere.
3. Every animated surface honours `prefers-reduced-motion: reduce` by jumping to
   its end state: the band is drawn, and the loop stacks as four finished beats
   with no sticky stage.
4. Nothing animates a layout property. The band moves a transform, the beats
   cross fade opacity, so the page stays on the compositor.

## Components

| Component | File | What it is |
| --- | --- | --- |
| `Band` | `src/components/landing/band.tsx` | the register against the cover, hatched, drawn from the run |
| `Loop` | `src/components/landing/loop.tsx` | the four beats, one sticky stage, the scroll picks the beat |
| `Wall` | `src/components/landing/wall.tsx` | the eight real screens, two of them as phones |
| `Proof` | `src/components/landing/proof.tsx` | the three captures with their hashes, and the eval |
| `TopBar` / `SiteFooter` | `src/components/k/chrome.tsx` | the bar and the company footer of the product screens |
| `SweepCapture` | `src/components/sweep/capture.tsx` | the real camera path: file input with capture, viewfinder behind it |
| `Onboarding` | `src/components/onboarding/onboarding.tsx` | the first run |

Buttons are `.btn` (primary, on paper) and `.btn-ghost`, defined once in
`globals.css`. The landing carries its own classes in
`src/components/landing/landing.module.css`, because it is the only surface on a
night ground.

The landing's copy lives in `src/lib/landing-copy.ts` and every rupee figure in
it arrives from the stored run. No dash of any kind is allowed in that file.

## Assets

`design/asset-library.md` lists every file in `claimkro/public/` with what it is, its
size, and the screens that use it. `claimkro/public/assets/manifest.json` is the same
list, machine readable, generated by `npm run assets` (`scripts/asset-manifest.mjs`).
`design/plates.md` records how the two plates were generated and how the eight
screens are captured. Nothing stock that is not used ships.
