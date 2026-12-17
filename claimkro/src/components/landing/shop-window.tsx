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
    <div className={`g ${s.page} ${s.deck}`}>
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
            <h1 className={s.h1}>Your shop, counted and covered.</h1>
            <p className={s.lede}>
              Photograph the shelf and ClaimKro prices the stock, shows what the cover pays and builds the file a
              surveyor reads.
            </p>
            <div className={s.actions}>
              <a href="/api/auth/demo?next=/app" className={s.clay}>
                Try it
              </a>
              <Link href="/signin" className={s.outline}>
                Set up my shop
              </Link>
              <Link href="/tour" className={s.quiet}>
                Try a tour
              </Link>
            </div>
          </div>
          <div className={s.heroShot}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/hero-shelf-1600.webp" alt="A kirana aisle, every packet a line of stock" width={1753} height={2200} loading="eager" decoding="async" />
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
        </section>

        {/* the harness, in the engineer's language: six stages, no percentage on
            the reading step, and no register line until the rebuilt run lands */}
        <section style={{ paddingLeft: 20, paddingRight: 20, paddingBottom: 8 }}>
          <HarnessFlow lines={run.sweep.lines} hash={hashShort(packHash(run))} />
        </section>

        {/* the system, in the three drawings the deck carries: what runs where,
            the node graph behind a run, and the gates a line passes */}
        <section className={s.diagrams} aria-label="The system">
          <h2 className={s.h2}>The system, in three drawings.</h2>
          <div className={s.diagramGrid}>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/diagrams/system.png" alt="System architecture, browser to database" width={1440} height={810} loading="lazy" />
              <figcaption>What runs where, browser to database.</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/diagrams/graph.png" alt="The harness node graph, every node and edge" width={1440} height={810} loading="lazy" />
              <figcaption>Every node and edge of a run, including the retry and the way out.</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/diagrams/gates.png" alt="The harness with its policy checks as gates" width={1440} height={810} loading="lazy" />
              <figcaption>The policy checks as gates a line has to pass.</figcaption>
            </figure>
          </div>
        </section>

        {/* 4. there is a product behind this page */}
        <section className={s.screens} aria-label="The app">
          <h2 className={s.h2}>Four screens, and the file at the end of them.</h2>
          <div className={s.screenGrid}>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/sweep.png" alt="The shelf sweep screen, adding a frame for each shelf" width={780} height={1688} loading="lazy" />
              <figcaption>The sweep, one frame for each shelf</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/stock-lines.png" alt="The stock list, showing lines with no supplier cost on file" width={780} height={1688} loading="lazy" />
              <figcaption>The lines it will not price without a cost</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/money-trail.png" alt="The money trail, supplier payments and Paytm settlements simulated for the demo" width={780} height={1688} loading="lazy" />
              <figcaption>The money trail, on simulated Paytm records</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/claim-file.png" alt="The claim file, sealed at 1,510, against the saved register and the sum insured" width={780} height={1688} loading="lazy" />
              <figcaption>The claim file, sealed at 1,510</figcaption>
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
