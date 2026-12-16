import '@/app/cine.css';
import Link from 'next/link';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { packHash, packId as packIdOf, hashShort as shortOf } from '@/lib/pack/hash';
import { rupees } from '@/lib/money';
import { DOCUMENT_PAGES } from '@/lib/document';
import { TIMELINES } from '@/lib/domain/timelines';
import { Onboarding } from '@/components/onboarding/onboarding';
import { getAccount } from '@/lib/auth/account';

export const dynamic = 'force-dynamic';

const CAPTURES = [
  { src: '/sweep-storeroom.jpg', label: 'Storeroom' },
  { src: '/sweep-counter.jpg', label: 'Counter' },
  { src: '/sweep-backshelf.jpg', label: 'Back shelf' },
].map((c) => ({
  ...c,
  hash: createHash('sha256').update(readFileSync(path.join(process.cwd(), 'public', c.src))).digest('hex').slice(0, 8),
}));

/** The first run through the product: the demo shop first, the account second. */
export default async function StartPage({ searchParams }: { searchParams: { in?: string } }) {
  const account = await getAccount();
  const run = buildDemoRun();
  const policy = demoDetail().policy as { insurer: string; policy_no: string; cover: string };
  const [coverFrom, coverTo] = policy.cover.split(' to ');
  const hash = packHash(run);
  const clocks = TIMELINES.filter((t) => ['surveyor_allocation', 'survey_report', 'insurer_decision'].includes(t.key));

  return (
    <div className="cine onboard">
      <header className="shell nav">
        <Link href="/" className="wordmark">ClaimKro</Link>
        <nav className="links" aria-label="Sections">
          <Link href="/demo#number">The number</Link>
          <Link href="/demo#clause">The clause</Link>
          <Link href="/demo/pack">The demo shop</Link>
        </nav>
        <div className="right">
          <Link className="nav-link" href="/demo">Back to the product</Link>
        </div>
      </header>

      <div className="shell">
        <Onboarding
          startAt={searchParams.in === '1' ? 8 : 0}
          knownEmail={account?.email ?? ''}
          facts={{
            carried: rupees(run.cover.carried_paise),
            cover: rupees(run.cover.stated_paise),
            register: rupees(run.register.value_paise),
            bandLow: rupees(run.register.band_low_paise),
            bandHigh: rupees(run.register.band_high_paise),
            packId: packIdOf(hash),
            hash: shortOf(hash),
            pages: DOCUMENT_PAGES,
            checks: run.checks.total,
            sampled: run.checks.sampled,
            captures: CAPTURES,
            clocks: clocks.map((t) => ({ label: t.label, detail: t.detail })),
            insurer: policy.insurer,
            policyNo: policy.policy_no,
            coverFrom,
            coverTo,
            registerRupees: Math.round(run.register.value_paise / 100),
            coverRupees: Math.round(run.cover.stated_paise / 100),
          }}
        />
      </div>
    </div>
  );
}
