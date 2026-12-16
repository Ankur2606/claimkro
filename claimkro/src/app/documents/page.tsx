import Link from 'next/link';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { TopBar, TabBar } from '@/components/k/chrome';
import { GroupLabel, ICON, Rows } from '@/components/k/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Documents · ClaimKro' };

const DAY = (d: Date) => d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

/**
 * The library: every file the product holds about this shop, what it is, and
 * when it was made. A pack nobody can date is a pack a surveyor cannot rely on.
 */
export default async function Documents() {
  const account = await getAccount();
  const db = database();

  const [sweep, claim, policy] = account && db
    ? await Promise.all([
        db.scan.findFirst({
          where: { merchantId: account.merchantId },
          orderBy: { capturedAt: 'desc' },
          select: { capturedAt: true, photos: true, _count: { select: { lines: true } } },
        }),
        db.claim.findFirst({
          where: { merchantId: account.merchantId },
          orderBy: { lossAt: 'desc' },
          select: { id: true, status: true, sealedAt: true, evidence: { select: { id: true, kind: true, file: true, addedAt: true } } },
        }),
        db.policy.findFirst({
          where: { merchantId: account.merchantId },
          orderBy: { createdAt: 'desc' },
          select: { policyNo: true, createdAt: true },
        }),
      ])
    : [null, null, null];

  const items = [
    {
      icon: ICON.file,
      label: 'The evidence pack',
      sub: sweep ? `Every row about this shop · made ${DAY(sweep.capturedAt)}` : 'Made when the shelf is first swept',
      value: 'JSON',
      href: '/api/shop/export',
    },
    ...(policy
      ? [
          {
            icon: ICON.shield,
            label: 'The policy read',
            sub: `Policy ${policy.policyNo} · read ${DAY(policy.createdAt)}`,
            value: 'Screen',
            href: '/policy',
          },
        ]
      : []),
    ...(claim
      ? [
          {
            icon: ICON.pack,
            label: 'The claim file',
            sub: `Status ${claim.status}${claim.sealedAt ? ` · sealed ${DAY(claim.sealedAt)}` : ''}`,
            value: 'Screen',
            href: '/claims',
          },
          ...claim.evidence.map((item) => ({
            icon: ICON.camera,
            label: item.file,
            sub: `${item.kind} · added ${DAY(item.addedAt)}`,
            value: 'Frame',
            href: '/claims',
          })),
        ]
      : []),
  ];

  return (
    <div className="k-page has-tabs">
      <TopBar link="Your account" href="/start" />

      <p className="k-label" style={{ marginTop: 24 }}>Documents</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>Everything held about this shop</h1>
      <p className="k-sec" style={{ marginTop: 10 }}>
        {sweep
          ? `The last sweep kept ${sweep.photos} photographs and ${sweep._count.lines} priced lines.`
          : 'Nothing is held yet. The first sweep makes the first file.'}
      </p>

      <GroupLabel>The library</GroupLabel>
      <Rows label="Documents" items={items} />

      <p className="k-sec" style={{ marginTop: 22 }}>
        <Link href="/api/shop/export" style={{ borderBottom: '1px solid var(--ink)' }}>Download the evidence pack</Link>
      </p>

      <TabBar active="/start" />
    </div>
  );
}
