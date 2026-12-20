import type { Metadata, Viewport } from 'next';
import { ServiceWorker } from '@/components/k/install';
import { ProductInstall } from '@/components/product/install';
import './globals.css';
import './tokens.css';
import './direction.css';

export const metadata: Metadata = {
  title: 'ClaimKro · Stock and claims',
  description: 'Build a stock register from shelf photos and supplier records, compare your cover, and save evidence for a claim.',
  manifest: '/manifest.webmanifest',
  applicationName: 'ClaimKro',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'ClaimKro' },
  icons: {
    icon: [
      { url: '/favicon.svg?v=3', type: 'image/svg+xml' },
      { url: '/icons/favicon-32.png?v=3', sizes: '32x32', type: 'image/png' },
      { url: '/icons/favicon-16.png?v=3', sizes: '16x16', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon-180.png?v=3', sizes: '180x180' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#F0EEE9',
  width: 'device-width',
  initialScale: 1,
  // Installed on a phone the app draws edge to edge, so the status bar and the
  // home indicator sit over the page. Only with this does env(safe-area-inset-*)
  // report a real inset for the header and the tab bar to clear.
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body data-claimkro-product="true">
        <ProductInstall>{children}</ProductInstall>
        <ServiceWorker />
      </body>
    </html>
  );
}
