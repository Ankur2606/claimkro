import type { Metadata, Viewport } from 'next';
import { SweepCapture } from '@/components/sweep/capture';

export const viewport: Viewport = { themeColor: '#0D0D0D' };

export const metadata: Metadata = {
  title: 'Sweep a shelf · ClaimKro',
  description: 'Three photographs, hashed on the phone, priced against ninety days of supplier payments.',
};

/**
 * The sweep screen. The one dark screen in the product, because it is the only
 * place the merchant is holding a camera at a shelf. A file input with
 * capture="environment" is the primary way in; getUserMedia is the viewfinder
 * behind it. Every frame is hashed in the browser before anything moves.
 */
export default function Sweep() {
  return (
    <main className="sweep-page">
      <SweepCapture />
    </main>
  );
}
