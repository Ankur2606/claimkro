# What this look is built from

Two things were wrong with the last version and both were real. The page had no
structure you could see, and every section was the same row of text and picture.
And it was made of drawings, which is the fastest way to read as generated.

This file records the work that was looked at, what was taken from each piece,
what was refused, and the photographs on the page with their licences.

## The diagnosis, first

Read against the references below, the last landing failed in these specific
ways. This is the list the rebuild answers.

1. **No visible structure.** One 1240px container, every block the same width,
   every block starting at the same left edge. Nothing told the reader which of
   five parts they were in. The fix is the numbered folio and the ink rule that
   opens every section.
2. **One rhythm, repeated.** Four loop beats, each text left and image right, all
   the same height. A designed page changes its composition between spreads. The
   loop now alternates side, and the wall gives its first screen the full width.
3. **A drawing where a photograph belonged.** Two risograph plates stood in for
   the shop. However good a generated image is, a reader can tell, and the tell
   costs the page its credibility. Real photographs now, credited.
4. **An empty rectangle.** The register bar animated in from zero width, so the
   first thing on the page after the headline was a blank box. It now draws at
   its real proportion from the first paint.
5. **Uniform softness.** Tinted rules, 2px radii, 8px gaps everywhere. Rules are
   now ink, corners are square, and the only soft thing left is the paper.
6. **A phone frame with nothing in it.** The loop's first beat showed a phone
   mockup of a screen that renders black. A mockup with an empty screen is worse
   than no mockup. It shows the actual screen at a size you can read.
7. **Density too low to be a product.** The app screens are one column of text on
   white with 200px margins, so screenshots of them read as blank paper. This is
   still the largest open item; see the end of this file.

## The references

Looked at on Dribbble, Behance and on the live sites themselves. Four were worth
taking something from. Five are recorded because they are exactly the vocabulary
that makes a page read as generated, and knowing the shape of it is half the fix.

**Taken from**

- **re_ grocery, The Ecom Awards** (https://www.theecomawards.com/projects/regrocery-storefront).
  The print system: a heavy display serif at full size, letterspaced mono for
  metadata, hairline rules instead of cards, and print artefacts used honestly
  (an order number, a barcode, a till receipt). Took the folio, the rule, the
  mono caption row and the discipline of one accent colour.
- **Mercury** (https://mercury.com). A real photograph as the whole ground of the
  first viewport with the type on top of it, and a single action next to the
  claim. Took the full bleed photograph and the one action.
- **Grab Merchant Onboarding** (https://dribbble.com/shots/22823187-Grab-Merchant-Onboarding).
  Onboarding for a shop, not for a person: numbered steps, real field labels, a
  summary of what is still missing, five screens read as a strip. Took the step
  structure and the summary block for the onboarding rebuild.
- **Snapbuy onboarding** (https://dribbble.com/shots/24480273-Onboarding-E-commerce-Snapbuy).
  Photography cut onto a flat ground, one benefit per screen, a lot of empty
  space used on purpose. Took the idea that one photograph beats three icons.

**Refused, and why**

- **Insurance Underwriting Dashboard** (https://dribbble.com/shots/23679895-Insurance-Underwriting-Dashboard-Design).
  Sidebar, four KPI cards, one line chart, one bar chart. This is the shape the
  product's own dashboard must not take.
- **Glovebox** (https://dribbble.com/shots/24041842-Glovebox-insurance-management-platform-and-dashboard-design).
  Centred headline, gradient wash behind it, a browser mockup floating on the
  gradient.
- **AI Decision Engine** (https://dribbble.com/shots/27132889-AI-Decision-Engine-Dashboard-Explainable-AI-UI-UX-Design).
  Purple gradient, glass card, radial gauge, and a claim of explainability with no
  evidence on the screen.
- **Gurdena Insurance App** (https://www.behance.net/gallery/243130425/Gurdena-Insurance-App-Clean-Modern-UIUX-Case-Study).
  Mesh gradient, a giant blurred wordmark, floating pill tags, a phone held in a
  hand. The most common insurance app shot of the last three years.
- **Organic and Grocery Landing Page** (https://dribbble.com/shots/20533264-Organic-Grocery-Landing-Page-Design).
  Centred hero, cartoon illustration, four identical feature cards in a row,
  purple and green gradients.

The pattern across the five refused: gradient ground, centred composition, equal
cards, mockups instead of the product. Every one of them would pass a glance and
fail a judge who has seen ten of them.

## Type and colour, and what changed

Fraunces for every sentence a person wrote and for the figures, Archivo for
tables, labels and captions, Geist Mono for anything a machine wrote, Mukta for
Devanagari. All four SIL OFL, self hosted, no third party request.

The face was not the problem, the use of it was. Fraunces was being set at 400
weight with a normal optical size, which is the soft variable serif look that
every generated page has. It is now set at 620 weight with the optical size at
144 and the wonk axis on, tracked tight at 74px, against 10px mono labels
letterspaced at 0.16em. That contrast between the two extremes is what a printed
page has and a generated one does not.

One ink, one paper, one red, taken from the print plates the site was already
built on: bone #F3EADA, ink #14130F, vermilion #D8361F. Red is still only ever
the rupees that are not covered. Nothing else on the page is coloured, which is
why the gap reads as the point.

## The photographs

Real photographs, not renders. Four files in `claimkro/public/photos`, all from
Wikimedia Commons, each cropped and desaturated so the packet colours do not
fight the one red.

| file | photograph | by | licence |
| --- | --- | --- | --- |
| hero-shelf-1600.webp | Patel Brothers grocery store | Sdkb | CC BY 4.0 |
| shelves-wide-1600.webp | Patel Brothers grocery store | Sdkb | CC BY 4.0 |
| shop-front-1200.webp | Kirana shop | Renzilde | CC BY SA 3.0 |
| street-1200.webp | Jai Daiya Bhagwati Kirana Stores | Naman Bhagat | CC BY SA 4.0 |

The credit line sits in the footer of the landing, where the licence requires it.
None of the shops in them is a customer, and the page says so under the strip.
The two CC BY SA files are adaptations (crop, tone), so they stay under the same
licence.

The generated plates in `design/plates` are kept as the record of an earlier
direction. They are no longer on the page.

## What is still open

1. **The app screens are still too sparse.** The landing is designed; the product
   behind it is one column of text on white with a lot of margin. The wall makes
   that visible. The register, the clause, the pack, the proof and the onboarding
   each need a real desktop composition and real density, not a phone stretched
   wide.
2. **Astra's four photographs** are not in this workspace, so the page still uses
   the Wikimedia files. When they arrive they replace them, at a size where the
   gibberish on the packaging is not legible.
3. **The camera screen** is black until permission is granted, which is why it
   reads as an empty rectangle in the wall. That is a different agent's fix.
