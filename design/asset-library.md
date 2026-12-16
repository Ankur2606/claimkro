# The asset library

Every file the site serves out of `public/`, what it is, and where it is used. This page is
generated: `npm run assets` rewrites it from the tree, so it cannot drift. `public/assets/manifest.json`
is the same list for a script to read.

The rule: nothing stock that is not used ships. A row with no screen against it is a candidate for
deletion, not a spare.

| File | Size | Used in |
| --- | --- | --- |
| `/_headers` | 0.2 KB | **unused** |
| `/fonts/OFL-Archivo.txt` | 4.3 KB | **unused** |
| `/fonts/OFL-Fraunces.txt` | 4.3 KB | **unused** |
| `/fonts/OFL-Newsreader.txt` | 4.3 KB | **unused** |
| `/fonts/anek-devanagari-500.woff2` | 55.4 KB | public/fonts/fonts.css |
| `/fonts/anek-latin.woff2` | 43.7 KB | public/fonts/fonts.css |
| `/fonts/archivo-var-latin.woff2` | 83.8 KB | public/fonts/fonts.css |
| `/fonts/devanagari-14078023.woff2` | 13.3 KB | public/fonts/fonts.css |
| `/fonts/devanagari-5c5b6b8f.woff2` | 24.5 KB | public/fonts/fonts.css |
| `/fonts/devanagari-c33d2510.woff2` | 117.2 KB | public/fonts/fonts.css |
| `/fonts/direction-fonts.css` | 1 KB | app/direction.css |
| `/fonts/fonts.css` | 4.5 KB | app/direction.css, app/globals.css, public/sw.js, public/offline.html |
| `/fonts/fraunces-var-latin.woff2` | 118 KB | public/fonts/fonts.css |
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
| `/fonts/instrument-sans-400.woff2` | 29.4 KB | public/fonts/direction-fonts.css |
| `/fonts/instrument-sans-500.woff2` | 29.4 KB | public/fonts/direction-fonts.css |
| `/fonts/instrument-sans-600.woff2` | 29.4 KB | public/fonts/direction-fonts.css |
| `/fonts/instrument-serif-400-italic.woff2` | 21.6 KB | public/fonts/direction-fonts.css |
| `/fonts/instrument-serif-400.woff2` | 20.5 KB | public/fonts/direction-fonts.css |
| `/fonts/mukta-400.woff2` | 20 KB | public/fonts/direction-fonts.css |
| `/fonts/mukta-500.woff2` | 20.7 KB | public/fonts/direction-fonts.css |
| `/fonts/newsreader-italic-latin.woff2` | 128.9 KB | public/fonts/fonts.css |
| `/fonts/newsreader-latin.woff2` | 61.8 KB | public/fonts/fonts.css |
| `/icon-192.png` | 0.6 KB | public/manifest.webmanifest, public/sw.js |
| `/icon-512.png` | 1.9 KB | public/manifest.webmanifest, public/sw.js |
| `/icon-maskable-512.png` | 1.9 KB | public/manifest.webmanifest |
| `/manifest.webmanifest` | 0.6 KB | app/layout.tsx, public/sw.js |
| `/offline.html` | 2.1 KB | public/sw.js |
| `/plates/plate-shelf-band.webp` | 128.1 KB | app/page.tsx |
| `/plates/plate-shelf.webp` | 237.7 KB | **unused** |
| `/plates/plate-shop.webp` | 216.3 KB | app/page.tsx |
| `/register.png` | 162.4 KB | **unused** |
| `/shelf.png` | 439.4 KB | ../design/plates.md |
| `/shots/clause-1440-crop.webp` | 33.2 KB | **unused** |
| `/shots/clause-1440.webp` | 31.4 KB | **unused** |
| `/shots/clause-390.webp` | 63.4 KB | **unused** |
| `/shots/pack-1440-crop.webp` | 24.7 KB | **unused** |
| `/shots/pack-1440.webp` | 23.7 KB | **unused** |
| `/shots/pack-390.webp` | 56.7 KB | **unused** |
| `/shots/proof-1440-crop.webp` | 37 KB | **unused** |
| `/shots/proof-1440.webp` | 36.3 KB | **unused** |
| `/shots/proof-390.webp` | 58.8 KB | **unused** |
| `/shots/register-1440-crop.webp` | 19.1 KB | **unused** |
| `/shots/register-1440.webp` | 18.8 KB | **unused** |
| `/shots/register-390.webp` | 41.1 KB | **unused** |
| `/shots/setup-1440.webp` | 27.1 KB | **unused** |
| `/shots/setup-390.webp` | 50.9 KB | **unused** |
| `/shots/sources-1440-crop.webp` | 34.6 KB | **unused** |
| `/shots/sources-1440.webp` | 43.7 KB | **unused** |
| `/shots/sources-390.webp` | 60.7 KB | **unused** |
| `/shots/start-1440-crop.webp` | 28.3 KB | **unused** |
| `/shots/start-1440.webp` | 27.5 KB | **unused** |
| `/shots/start-390.webp` | 61.6 KB | **unused** |
| `/shots/sweep-1440.webp` | 7.9 KB | **unused** |
| `/shots/sweep-390.webp` | 17.8 KB | app/page.tsx |
| `/sw.js` | 3.2 KB | components/k/install.tsx, components/pwa/register.tsx |
| `/sweep-backshelf.jpg` | 40.4 KB | app/start/setup/page.tsx, components/landing/proof.tsx, components/landing/sections.tsx |
| `/sweep-counter.jpg` | 40.4 KB | app/start/setup/page.tsx, components/landing/proof.tsx, components/landing/sections.tsx |
| `/sweep-storeroom.jpg` | 37.2 KB | app/start/setup/page.tsx, components/landing/proof.tsx, components/landing/sections.tsx |
