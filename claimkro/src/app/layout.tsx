import type { Metadata, Viewport } from 'next';
import { ServiceWorker } from '@/components/k/install';
import { ProductInstall } from '@/components/product/install';
import { Archivo, Instrument_Serif } from 'next/font/google';
import './globals.css';
import './tokens.css';
import './direction.css';

const archivo = Archivo({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-archivo', display: 'swap' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: 'italic', variable: '--font-serif', display: 'swap' });

export const metadata: Metadata = {
  title: 'ClaimKro · Stock and claims',
  description: 'Build a stock register from shelf photos and supplier records, compare your cover, and save evidence for a claim.',
  manifest: '/manifest.webmanifest',
  applicationName: 'ClaimKro',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'ClaimKro' },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/favicon-16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon-180.png', sizes: '180x180' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#171717',
  width: 'device-width',
  initialScale: 1,
  // Installed on a phone the app draws edge to edge, so the status bar and the
  // home indicator sit over the page. Only with this does env(safe-area-inset-*)
  // report a real inset for the header and the tab bar to clear.
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${serif.variable}`}>
      <body data-claimkro-product="true">
        {/* First thing in the body, so the stored choice is on the root before
            anything paints: a light device never flashes dark, and no stored
            choice means dark. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('ck-theme')==='light'){document.documentElement.dataset.theme='light';document.documentElement.style.colorScheme='light'}}catch(e){}" }} />
        <ProductInstall>{children}</ProductInstall>
        <ServiceWorker />
      </body>
    </html>
  );
}
