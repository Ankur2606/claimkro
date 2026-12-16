import Link from 'next/link';
import { Wordmark } from '@/components/mark';
import { HarnessFlow } from './harness-flow';
import { buildDemoRun } from '@/lib/demo/run';
import { packHash, hashShort } from '@/lib/pack/hash';
import s from './landing.module.css';

/**
 * The shop window. A headline, one paragraph, two paths and a footer.
 *
 * No figure on this page, because a figure here would be a number about somebody
 * else's shop standing in for the product. The numbers live in the tour, where
 * they are shown rather than described, and behind the login, where they are the
 * merchant's own.
 */
export function ShopWindow() {
  const run = buildDemoRun();
  return (
    <div className={`g ${s.page}`}>
      <header className={s.bar}>
        <Link href="/" className={s.mark} aria-label="ClaimKro">
          <Wordmark size={26} />
        </Link>
        <Link href="/signin" className={`${s.outline} ${s.outlineSm}`}>
          Sign in
        </Link>
      </header>

      <main>
        <section className={s.hero}>
          <div className={s.heroCopy}>
            <h1 className={s.h1}>
              Your shop, <em className={s.em}>counted</em> and covered.
            </h1>
            <p className={s.lede}>
              Photograph the shelf and ClaimKro prices the stock, shows what the cover pays and builds the file a
              surveyor reads.
            </p>
            <div className={s.actions}>
              <Link href="/tour" className={s.outline}>
                Try a tour
              </Link>
              <Link href="/portal" className={s.clay}>
                Try it
              </Link>
            </div>
          </div>
          <div className={s.heroShot}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/astra/shelf.jpg" alt="A shop shelf and counter" width={1672} height={940} loading="eager" decoding="async" />
          </div>
        </section>

        {/* the harness, in the engineer's language: six stages, no percentage on
            the reading step, and no register line until the rebuilt run lands */}
        <section style={{ paddingLeft: 20, paddingRight: 20, paddingBottom: 8 }}>
          <HarnessFlow lines={run.sweep.lines} hash={hashShort(packHash(run))} />
        </section>

        <footer className={s.foot}>
          <Link href="/" className={s.footMark} aria-label="ClaimKro">
            <Wordmark size={22} />
          </Link>
          <nav className={s.footNav} aria-label="Pages">
            <Link href="/about">About</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/sources">Sources</Link>
          </nav>
        </footer>
      </main>
    </div>
  );
}
