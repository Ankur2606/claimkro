import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ClaimKro: the sum insured is a guess',
  description:
    'ClaimKro turns a merchant\u2019s Paytm supplier payments, settlements and a weekly three-photo sweep into a stock register, prices the under-insurance in rupees, and builds the claim evidence pack.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/fonts/fonts.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
