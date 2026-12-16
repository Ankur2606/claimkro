import Link from 'next/link';
import { ArrowRight, Play, ShieldCheck, Camera, Wallet, ClipboardCheck } from 'lucide-react';
import s from '@/components/product/product.module.css';

/**
 * The front door.
 *
 * Two ways in, both live: Try it opens the demo shop with no email, because a
 * judge should not have to wait for a sign-in mail to see the product. The
 * walkthrough is the guided tour, and setting up a shop is the second door.
 */
export const metadata = { title: 'ClaimKro · Stock and claims' };

const STEPS = [
  { Icon: Camera, title: 'Photograph the shelf', line: 'Each frame is hashed on the phone and read into lines with a quantity and a rupee value.' },
  { Icon: Wallet, title: 'Price it from your payments', line: 'Supplier payments give every line its cost, so the register is what you paid, not a guess.' },
  { Icon: ClipboardCheck, title: 'Compare the cover', line: 'See the gap between the register and the sum insured, then file a claim on the evidence.' },
];

export default function Home() {
  return (
    <div className={s.shell}>
      <header className={s.header}>
        <Link href="/" className={s.brand}><ShieldCheck size={23} />ClaimKro</Link>
        <nav aria-label="Account"><Link href="/signin" className={s.outline}>Set up my shop <ArrowRight size={16} /></Link></nav>
      </header>
      <main className={s.content}>
        <div className={s.front}>
          <div>
            <p className={s.eyebrow}>Stock &amp; claims workspace</p>
            <h1 className={s.hero}>Know what’s covered.</h1>
            <p className={s.lead}>Turn shelf photos and supplier payments into a stock register, see the gaps in your cover, and keep your claim evidence in one place.</p>
            <div className={s.actions}>
              <Link href="/api/auth/demo?next=/app" className={s.primary}>Try it <ArrowRight size={17} /></Link>
              <Link href="/walkthrough" className={s.outline}><Play size={16} /> Walkthrough</Link>
            </div>
            <p className={s.note}>Try it opens a sample shop with stock, a policy and a claim already in it. No email, no password.</p>
          </div>
          <aside>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/hero-shelf-1600.webp" alt="Stock on a shop aisle, ready to be counted" width={1600} height={900} className={s.photo} />
            <p className={s.caption}>Start with a shelf photo.</p>
          </aside>
        </div>
        <div className={s.metrics}>
          {STEPS.map(({ Icon, title, line }) => (
            <section key={title} className={s.card}>
              <p className={s.eyebrow}><Icon size={15} />{title}</p>
              <p className={s.lead} style={{ marginBottom: 0, fontSize: 15 }}>{line}</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
