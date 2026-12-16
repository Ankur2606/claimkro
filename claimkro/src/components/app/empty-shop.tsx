import Link from 'next/link';
import { InstallHint } from '@/components/pwa/register';
import s from './dashboard.module.css';

/**
 * The dashboard before there is a register. No figure, no band, no ledger: a
 * shop that has not been swept has nothing true to show, and a made up number
 * on this screen is the fault this product exists to fix.
 */
export function EmptyShop() {
  return (
    <div className={s.wrap}>
      <header className={s.bar}>
        <Link href="/" className={s.mark}>
          Claim<span>Kro</span>
        </Link>
        <Link href="/sweep" className={s.ghost}>
          Add photos
        </Link>
      </header>

      <main className={s.main}>
        <section className={s.card} aria-label="Stock in the shop">
          <div className={s.cardTop}>
            <span className={s.kicker}>Stock in the shop</span>
            <span className={s.wait}>No register yet</span>
          </div>
          <p className={s.emptyLead}>Nothing has been counted yet.</p>
          <p className={s.emptyBody}>
            Three photographs of the shelf, and the first register is built from them and from the shop&rsquo;s own
            payments. Nothing is typed in.
          </p>
          <Link href="/sweep" className={s.clay} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
            Sweep the shelf
          </Link>
        </section>

        <section className={s.panel} aria-label="What happens next">
          <p className={s.panelK}>What happens next</p>
          <ol className={s.steps}>
            <li className={s.step}><span className={s.tick} aria-hidden="true" />You photograph the storeroom, the counter and the back shelf.</li>
            <li className={s.step}><span className={s.tick} aria-hidden="true" />Every packet on them is read and priced at cost.</li>
            <li className={s.step}><span className={s.tick} aria-hidden="true" />The register opens here, with what the cover pays and what it does not.</li>
          </ol>
        </section>

        <p className={s.emptyFine}>
          Want to see a finished one first?{' '}
          <Link href="/demo" className={s.emptyLink}>The demo shop</Link> is a staged shelf with a full register.
        </p>

        <InstallHint />
      </main>
    </div>
  );
}
