import type { Metadata } from 'next';
import Link from 'next/link';
import { SweepCapture } from '@/components/sweep/capture';

export const metadata: Metadata = {
  title: 'Sweep a shelf · ClaimKro',
  description: 'Three photographs, hashed on the phone, priced against ninety days of supplier payments.',
};

/**
 * The sweep screen. It is a real camera path, not a mock: a file input with
 * capture="environment" opens the phone's camera, and every frame is hashed in
 * the browser before anything moves.
 */
export default function Sweep() {
  return (
    <main className="sweep-page">
      <header className="top">
        <div className="wrap">
          <Link className="brand" href="/">
            <span className="dot" aria-hidden="true" />
            ClaimKro
          </Link>
          <nav className="nav" aria-label="Sections">
            <Link href="/demo">The product</Link>
            <Link href="/start">Set up a shop</Link>
          </nav>
        </div>
      </header>

      <section className="wrap sweep-head">
        <p className="eyebrow">The weekly sweep</p>
        <h1>Three shelves, one sweep, and a hash on every frame.</h1>
        <p className="lead">
          Walk the shelves in the order you already walk them. Each photograph is hashed the moment it is
          taken, on this phone, so a claim can prove which frame it priced. Nothing is uploaded until you
          seal the pack.
        </p>
      </section>

      <section className="wrap sweep-body">
        <SweepCapture />
        <p className="sweep-foot">
          A sweep prices the register. It does not decide a claim, and it does not send anything to Paytm or
          to an insurer. <Link href="/demo/pack">The evidence pack</Link> is what a surveyor reads, and it
          states what it does not decide.
        </p>
      </section>
    </main>
  );
}
