# The asset library

Every file the site serves out of `public/`, what it is, and where it is used. This page is
generated: `npm run assets` rewrites it from the tree, so it cannot drift. `public/assets/manifest.json`
is the same list for a script to read.

The rule: nothing stock that is not used ships. A row with no screen against it is a candidate for
deletion, not a spare.

| File | Size | Used in |
| --- | --- | --- |
| `/fonts/OFL-Archivo.txt` | 4.3 KB | **unused** |
| `/fonts/OFL-Newsreader.txt` | 4.3 KB | **unused** |
| `/fonts/anek-devanagari-500.woff2` | 55.4 KB | public/fonts/fonts.css |
| `/fonts/anek-latin.woff2` | 43.7 KB | public/fonts/fonts.css |
| `/fonts/archivo-latin.woff2` | 34.1 KB | public/fonts/fonts.css |
| `/fonts/devanagari-14078023.woff2` | 13.3 KB | public/fonts/fonts.css |
| `/fonts/devanagari-5c5b6b8f.woff2` | 24.5 KB | public/fonts/fonts.css |
| `/fonts/devanagari-c33d2510.woff2` | 117.2 KB | public/fonts/fonts.css |
| `/fonts/fonts.css` | 3.9 KB | app/layout.tsx, public/sw.js, public/offline.html |
| `/fonts/geist-04ce1a61.woff2` | 28.7 KB | public/fonts/fonts.css |
| `/fonts/geist-57c9311b.woff2` | 14.7 KB | public/fonts/fonts.css |
| `/fonts/geist-5ca352fa.woff2` | 7.8 KB | public/fonts/fonts.css |
| `/fonts/geist-f8181936.woff2` | 16.1 KB | public/fonts/fonts.css |
| `/fonts/geist-fa6e08c2.woff2` | 7.2 KB | **unused** |
| `/fonts/geist-mono-1202a970.woff2` | 12.6 KB | public/fonts/fonts.css |
| `/fonts/geist-mono-341e8238.woff2` | 14.4 KB | public/fonts/fonts.css |
| `/fonts/geist-mono-3f14fa81.woff2` | 5.7 KB | public/fonts/fonts.css |
| `/fonts/geist-mono-749b501e.woff2` | 22.6 KB | public/fonts/fonts.css |
| `/fonts/geist-mono-c7da5b4c.woff2` | 7.5 KB | **unused** |
| `/fonts/geist-mono-f62a1b6a.woff2` | 6 KB | **unused** |
| `/fonts/instrument-253e49fe.woff2` | 21.6 KB | public/fonts/fonts.css |
| `/fonts/instrument-73b57d12.woff2` | 11.3 KB | public/fonts/fonts.css |
| `/fonts/instrument-7f73269f.woff2` | 12.1 KB | public/fonts/fonts.css |
| `/fonts/instrument-d65c2644.woff2` | 20.5 KB | public/fonts/fonts.css |
| `/fonts/newsreader-italic-latin.woff2` | 128.9 KB | public/fonts/fonts.css |
| `/fonts/newsreader-latin.woff2` | 61.8 KB | public/fonts/fonts.css |
| `/icons/apple-touch-icon.png` | 4.3 KB | app/layout.tsx |
| `/icons/favicon-32.png` | 1.5 KB | app/layout.tsx |
| `/icons/icon-192.png` | 4.2 KB | app/layout.tsx, public/manifest.webmanifest, public/sw.js |
| `/icons/icon-512.png` | 2.1 KB | public/manifest.webmanifest, public/sw.js |
| `/icons/icon.svg` | 0.8 KB | **unused** |
| `/icons/maskable-512.png` | 7.7 KB | public/manifest.webmanifest |
| `/manifest.webmanifest` | 1.1 KB | app/layout.tsx, public/sw.js |
| `/offline.html` | 2.1 KB | public/sw.js |
| `/register.png` | 162.4 KB | **unused** |
| `/shelf.png` | 439.4 KB | **unused** |
| `/sw.js` | 3.2 KB | components/pwa/register.tsx |
| `/sweep-backshelf.jpg` | 40.4 KB | app/start/page.tsx, components/landing/sections.tsx |
| `/sweep-counter.jpg` | 40.4 KB | app/start/page.tsx, components/landing/sections.tsx |
| `/sweep-storeroom.jpg` | 37.2 KB | app/start/page.tsx, components/landing/sections.tsx |

## What the unused rows are

- The two `OFL-*.txt` files are the licences for Archivo and Newsreader. They ship
  because the OFL requires the notice to travel with the font, not because a page
  links them.
- `register.png` and `shelf.png` are left over from the earlier landing page. Nothing
  in `src/` references them; they are candidates for deletion.
- Three Geist subsets and the icon source are referenced by the font stack and the
  manifest rather than by a component; the manifest and the worker are scanned, so a
  row here really is unreferenced.
