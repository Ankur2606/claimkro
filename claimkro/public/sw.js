/* ClaimKro service worker.
 *
 * Three rules, and the third is the one that matters:
 *   1. the shell is cached, so an installed copy opens with no network and
 *      shows a ClaimKro screen rather than the browser's offline page
 *   2. static files are cache-first, then network: fonts, icons, the CSS and
 *      the JavaScript the shell needs
 *   3. a page's HTML and an API response are NEVER cached. A register value, a
 *      policy, a pack hash and an export are live answers, and a page cached at
 *      nine this morning would show yesterday's rupees as today's.
 *
 * So the offline screen is a fixed document with no figures on it, and every
 * route that carries a number waits for the network.
 */
const VERSION = 'claimkro-product-v2';
const SHELL = `${VERSION}-shell`;
const STATIC = `${VERSION}-static`;

const PRECACHE = [
  '/offline.html',
  '/manifest.webmanifest',
  '/fonts/fonts.css',
  '/fonts/archivo-var-latin.woff2',
  '/fonts/geist-04ce1a61.woff2',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon-180.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      // one missing file must not fail the whole install
      await Promise.all(
        PRECACHE.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL, STATIC]);
      const names = await caches.keys();
      await Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

const isStatic = (path) =>
  path.startsWith('/_next/static/') ||
  path.startsWith('/icons/') ||
  path.startsWith('/fonts/') ||
  /\.(?:css|js|woff2?|png|jpe?g|svg|webp|ico)$/.test(path);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // rule 3: an API response is live state, not a document
  if (url.pathname.startsWith('/api/')) return;

  // Next's RSC prefetch and client navigation payloads are data, not files
  if (url.searchParams.has('_rsc') || request.headers.get('RSC') === '1') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          // no network: the shell, not a stale page and not a stale figure
          const offline = await caches.match('/offline.html');
          return offline ?? Response.error();
        }
      })(),
    );
    return;
  }

  if (!isStatic(url.pathname)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(STATIC);
      const hit = await cache.match(request);
      if (hit) {
        // refresh in the background; the page never waits for it
        event.waitUntil(
          fetch(request)
            .then((res) => (res.ok ? cache.put(request, res.clone()) : undefined))
            .catch(() => undefined),
        );
        return hit;
      }
      try {
        const res = await fetch(request);
        if (res.ok) cache.put(request, res.clone());
        return res;
      } catch {
        return Response.error();
      }
    })(),
  );
});
