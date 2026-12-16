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

        {/* 2. the problem, in one paragraph, with one image */}
        <section className={s.problem} aria-label="The problem">
          <div className={s.problemCopy}>
            <h2 className={s.h2}>The sum insured is a guess.</h2>
            <p className={s.body}>
              A shopkeeper renews cover at whatever the last policy said, because nobody knows what the stock is
              worth on any given Tuesday. When the shelf burns the insurer compares the cover with what was actually
              there, and pays the difference out of the shop&rsquo;s own pocket.
            </p>
          </div>
          <div className={s.problemShot}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/astra/phone.jpg" alt="A phone at the shop counter" width={1122} height={1402} loading="lazy" decoding="async" />
          </div>
        </section>

        {/* the harness, in the engineer's language: six stages, no percentage on
            the reading step, and no register line until the rebuilt run lands */}
        <section style={{ paddingLeft: 20, paddingRight: 20, paddingBottom: 8 }}>
          <HarnessFlow lines={run.sweep.lines} hash={hashShort(packHash(run))} />
        </section>

        {/* 4. there is a product behind this page */}
        <section className={s.screens} aria-label="The app">
          <h2 className={s.h2}>Four screens, and the file at the end of them.</h2>
          <div className={s.screenGrid}>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/dashboard.png" alt="The dashboard, before the first sweep" width={780} height={1688} loading="lazy" />
              <figcaption>The dashboard, before the first sweep</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/scan.png" alt="The scan screen, camera open" width={780} height={1688} loading="lazy" />
              <figcaption>The scan, hashing on the phone</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/lines.png" alt="The tour, showing the lines it could not place" width={780} height={1688} loading="lazy" />
              <figcaption>The lines it would not guess at</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/money.png" alt="The money trail, before any rows" width={780} height={1688} loading="lazy" />
              <figcaption>The money trail, from the shop&rsquo;s own records</figcaption>
            </figure>
          </div>
        </section>

        {/* 5. for the person who has already decided to care */}
        <section className={s.evals} aria-label="How it is measured">
          <h2 className={s.h2}>How it is measured.</h2>
          <p className={s.body}>
            What is measured is the reader: how many packets on a shelf it finds, how many it names correctly, and how
            often it says nothing rather than guessing. Every line it cannot place is held for the owner, and a held
            line widens the register range instead of counting at face value. The register arithmetic is code, not a
            model, and the sampler is pinned, so the same photographs and the same payments produce the same register
            every time. The scores appear here when the rebuilt run lands, because the ones we hold were measured on a
            run we no longer trust.
          </p>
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
