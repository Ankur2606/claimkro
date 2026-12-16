import Link from 'next/link';
import { buildDemoRun } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import s from '@/components/landing/glass.module.css';

export const dynamic = 'force-dynamic';

/**
 * The front door: glass, clay and one neon line. One action, plain words, and
 * the shop's own numbers on the card. Every figure comes from the stored run.
 */
export default function Landing() {
  const run = buildDemoRun();
  const register = run.register.value_paise;
  const cover = run.cover.stated_paise;
  const gap = run.cover.carried_paise;
  const sharePct = Number(((cover / register) * 100).toFixed(2));

  return (
    <div className={`g ${s.page}`}>
      <header className={s.bar}>
        <Link href="/" className={s.mark}>
          Claim<span>Kro</span>
        </Link>
        <Link href="/demo" className={s.ghost}>
          Open the app
        </Link>
      </header>

      <main className={s.shell}>
        <section className={s.hero}>
          <div>
            <p className={s.eyebrow}>
              <span className={s.dot} aria-hidden="true" />
              Live for one shop
            </p>
            <h1 className={s.h1}>Your shop, counted and covered.</h1>
            <p className={s.lede}>Three photos a week. We price the stock and show what the cover does not pay for.</p>
            <div className={s.actions}>
              <Link href="/demo" className={s.clay}>
                Try it
              </Link>
            </div>
          </div>

          <div className={s.card}>
            <div className={s.cardTop}>
              <span className={s.cardLabel}>Stock in the shop</span>
              <span className={s.live}>
                <span className={s.dot} aria-hidden="true" />
                Live
              </span>
            </div>
            <p className={s.figure}>{rupees(register)}</p>
            <p className={s.figureLabel}>Counted from three photos today</p>
            <div className={s.track} role="img" aria-label={`${rupees(cover)} covered, ${rupees(gap)} not covered`}>
              <span className={s.covered} style={{ width: `${sharePct}%` }} />
              <span className={s.gap} style={{ width: `${100 - sharePct}%` }} />
            </div>
            <dl className={s.rows}>
              <div>
                <dt>Cover</dt>
                <dd>{rupees(cover)}</dd>
              </div>
              <div>
                <dt>Not covered</dt>
                <dd className={s.loss}>{rupees(gap)}</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>
    </div>
  );
}
