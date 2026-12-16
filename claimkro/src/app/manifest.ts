import type { MetadataRoute } from 'next';

/**
 * The app is installed, not bookmarked: a kirana owner adds it to the home
 * screen of a cheap Android phone and opens it standalone, with no browser
 * chrome. So the manifest is part of the design, not a build afterthought:
 * dark surface, one accent, and the register as the start screen.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ClaimKro, stock cover for shops',
    short_name: 'ClaimKro',
    description: 'Count the stock from three photographs a week, and price the part of the loss the cover does not reach.',
    start_url: '/demo',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#17130C',
    theme_color: '#17130C',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
