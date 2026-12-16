# The plates

Two risograph plates carry the landing's imagery. They are generated, not
photographed, so they can be regenerated at any size, and they are drawn in the
same two inks the site is set in: bone paper, one warm black, one vermilion.

Source files live in `design/plates/` as PNG. The site serves WebP built from
them, under `claimkro/public/plates/`.

| File | Aspect | Where it is used | Prompt |
| --- | --- | --- | --- |
| `plate-shop.png` | 4:5 | the hero, right column | A flat two color risograph print illustration on warm bone paper: a small Indian kirana grocery shop counter at dusk seen from the street, shutters half up, stacked biscuit packets and soap cartons on shelves behind the counter, a weighing scale, a hanging bulb. Only two inks, deep near black and one vermilion red, coarse grain, hand drawn woodcut line, thick confident strokes, generous negative space, no text, no letters, no logos, no faces. |
| `plate-shelf.png` | 3:2 | the plate band above the wall | A flat two color risograph print illustration on warm bone paper: a close view of a shop shelf holding rows of packaged grocery goods, biscuit packets, soap bars, oil pouches, a tin, all drawn as simple blocks with rough woodcut outlines. Only two inks, deep near black and one vermilion red, coarse grain, hand drawn, thick strokes, flat perspective straight on, generous negative space, no text, no letters, no logos. |

Both were made with the image tool at 2K, then cut to the sizes the layout asks
for: 900px wide for the hero, 1400px for the shelf, and a 1400 by 538 crop of the
shelf for the band. Neither plate contains a letter, so nothing on them can be
misread as a claim.

The ink values were sampled from the plates themselves and became the palette:
`#F0DCBD` bone, `#1C1C1B` black, `#D8361F` vermilion.

## The screens

`claimkro/public/shots/` holds the eight screens the wall shows, at 1440 and at
390, plus a crop of each 1440 capture that keeps the app's own column. They are
made by `claimkro/scripts/capture-screens.mjs` against a running build:

```
BASE=https://idyllic-lollipop-42a46e.netlify.app node scripts/capture-screens.mjs
```

Run it after any change to a screen and commit the WebP files. A screen on the
wall that no longer matches the app is worse than no wall.
