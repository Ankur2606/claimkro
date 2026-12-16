# ClaimKro design guide: Plakatstil

One named aesthetic, taken whole: **Plakatstil** (Sachplakat, the German object
poster, Lucian Bernhard, 1906), from `chrislemke/website_designs`, MIT licensed,
guide at `designs/Plakatstil.md` in that repository.

Read why, in one line: a poster allows one subject and one idea per screen, and
its lettering is a heavy condensed grotesque at poster size, which is the only
kind of type that survives a mid range Android in a room with bad light.

What the movement actually asks for, from the reference guide: a single isolated
subject, flat solid colour with no gradient or shading, extreme reduction, two
to four strong colours, a plain uncluttered field, generous negative space, no
ornament of any kind, and the brand or figure set as the composition rather than
decorating it. Everything below is that list applied to a stock cover product.

## 1. Type

Two faces. No serif, no monospace, no third face.

| Face | File | Where it is used | Where it is not |
| --- | --- | --- | --- |
| **Anton** | `public/fonts/anton-latin.woff2` | the register figure, the gap figure, the headline, the one number that opens a section, the wordmark | any sentence, any label, any button, any caption |
| **Archivo** (variable, already in the repo) | `public/fonts/archivo-var-latin.woff2` | every word of running text, every button, every label, every caption, every table row, the run id | display sizes above 56px, where it goes soft |

The deviation from the reference pairing (Anton with Work Sans) is deliberate:
Archivo is already self hosted and is a grotesque of the same class, so the app
keeps one text face instead of three. Nothing else changes.

Scale, phone then desktop, and nothing below 14px on a phone because the demo is
a phone in a room:

| Role | Phone | Desktop | Face | Weight | Tracking |
| --- | --- | --- | --- | --- | --- |
| Poster figure | 64px / 62 | 128px / 118 | Anton | 400 | -0.02em |
| Headline | 34px / 36 | 56px / 56 | Anton | 400 | -0.01em |
| Section opener | 24px / 26 | 34px / 36 | Anton | 400 | 0 |
| Body | 16px / 25 | 18px / 29 | Archivo | 400 | 0 |
| Label | 14px / 20 | 15px / 22 | Archivo | 600 | 0.06em, uppercase |
| Table row | 15px / 22 | 16px / 24 | Archivo | 500 | 0, tabular numerals |
| Plate (run id, counts) | 14px / 20 | 14px / 20 | Archivo | 500 | 0, tabular numerals |

Uppercase is allowed on labels only, and a label is never longer than four
words. Figures are always tabular. A figure never sits below 20px.

## 2. Colour

Four values. Each one has exactly one job. No gradient, no texture, no shadow,
no fourth colour, no tint of any of them.

| Token | Value | Job | Never |
| --- | --- | --- | --- |
| `--pl-paper` | `#F4EFE3` | the ground of a light screen | as a card fill inside another field |
| `--pl-ink` | `#17130E` | every word, every rule, every dark field | as a background behind photographs |
| `--pl-red` | `#C8102E` | the rupees the cover does not reach, and the one action on a screen | anywhere else, at any size, ever |
| `--pl-steel` | `#5C5548` | secondary text only, 5.1:1 on paper | as a border, a fill, or a disabled state |

Contrast, measured not assumed: ink on paper 15.6:1, steel on paper 5.1:1, paper
on ink 15.6:1, paper on red 4.9:1. Red is never used for text smaller than 20px
on paper; the loss figure is set on ink or at poster size, where it is 5.6:1.

The dark field is a poster field, not a theme: one section of the landing is a
full bleed ink block, and that is the only place the ground inverts.

## 3. Spacing

A 4px scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Sections are 64px apart on a
phone and 96px on a desktop. A poster field runs to the edge of the window; the
text inside it sits on a 20px phone gutter and a 48px desktop gutter, on a 12
column grid with a 24px gap. Nothing is centred. Everything is set left, against
the same edge, so the page has one vertical line running through it.

## 4. Corners and edges

Radius 0, everywhere, on every element including buttons, fields and the plate.
Posters are cut, not rounded. Rules are 2px for a section edge and 4px for the
rule under the register, never 1px. No border on a field; a field is a colour
change, not a box. No shadows. No outline except a 3px red focus ring.

## 5. Motion

Motion is only used where something is actually happening. Each one below has a
job, and there are no others.

| Motion | Where | Duration | What it is for |
| --- | --- | --- | --- |
| Mask wipe | the poster figure, once on load | 520ms, hard edge, no fade | the number arrives like a print run, and it lands in one move so a slow phone never sees it half drawn |
| Rule draw | the register rule under the figure | 900ms, left to right, on enter | it is the sweep reading the shelf, so the rule is the reading, not a decoration |
| Count up | the gap figure, once on enter | 700ms, tabular, no easing bounce | the product's claim being made in front of the reader |
| Frame sequence | the sweep screen, three captures | 240ms per frame, stepped, no cross fade | processing is the thing being shown, so it is shown as steps rather than a dissolve |
| State slide | a row moving from held to priced | 180ms, 4px lift, no scale | a decision changed, and the reader has to see which one |

Nothing loops. Nothing moves on hover except a colour change. Nothing moves
without a state change behind it. All of it is off under `prefers-reduced-motion`,
where every element is already in its finished state.

## 6. The one thing that makes it this product

**The plate.** Every screen carries a small printed plate in a corner: the run
id, the number of shelves read, the date of the run, and the cover share, set in
Archivo at 14px on a 2px rule. It is the imprint of a printed sheet, and it is
the thing no other product can put on its page, because no other product has a
stored run behind every figure.

The register is printed as a poster around that plate: the gap figure at poster
scale in poster red, the printed rule at the true proportion under it, and the
three rupee figures on one line beneath, set left. One subject, one idea, one
number.

## 7. What is banned

Rounded corners. Shadows. Gradients of any kind. Glass or blur. Icons used as
decoration. A card inside a card. Monospace. A serif. A logo wall. A testimonial.
A stock photograph of a person in an office. Anything that moves without a state
change. Any colour outside the four. Any type below 14px on a phone.

## 8. The demo constraint

It has to survive a phone in a room: no thin type at small sizes, no low
contrast, no effect that only works on a fast laptop. That is why the display
face is heavy, why steel is checked at 5.1:1 rather than eyeballed, why motion is
a hard cut rather than a blur, and why the poster frame of the 3D scene will be a
rendered still rather than a live scene on a device that cannot hold the frame.
