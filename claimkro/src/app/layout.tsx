import type { Metadata, Viewport } from 'next';
import { ServiceWorker } from '@/components/k/install';
import './globals.css';
import './tokens.css';
import './direction.css';

export const metadata: Metadata = {
  title: 'ClaimKro: the sum insured is a guess',
  description:
    'ClaimKro turns a merchant\u2019s Paytm supplier payments, settlements and a weekly three-photo sweep into a stock register, prices the under-insurance in rupees, and builds the claim evidence pack.',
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
  themeColor: '#090D10',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
