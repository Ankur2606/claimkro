import Link from 'next/link';
import { getAccount } from '@/lib/auth/account';
import { ClaimsClient } from './claims-client';
import styles from './claims.module.css';

export const dynamic = 'force-dynamic';

/**
 * The claim, gated on the session before anything is fetched.
 *
 * A claim hangs off the sweep a shop kept, so an anonymous visitor has nothing
 * here to read. The session is checked on the server, which means the page never
 * asks the API for a claim it has no right to and never logs a refusal in a
 * stranger's console.
 */
export default async function ClaimsPage() {
  const account = await getAccount();

  if (!account) {
    return (
      <main className={styles.wrap}>
        <p className={styles.eyebrow}>Claim</p>
        <h1 className={styles.title}>Sign in to file a claim.</h1>
        <p className={styles.lede}>
          A claim hangs off the sweep your shop kept, so it needs the shop. Sign in and the claim will be built on your
          latest sweep.
        </p>
        <Link className={styles.primary} href="/start">
          Sign in
        </Link>
      </main>
    );
  }

  return <ClaimsClient signedIn />;
}
