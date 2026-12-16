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
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'ClaimKro' },
};

export const viewport: Viewport = {
  themeColor: '#FFFFFF',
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
