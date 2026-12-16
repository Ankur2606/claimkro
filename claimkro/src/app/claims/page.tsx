import Link from 'next/link';
import { demoDetail } from '@/lib/demo/run';
import { TopBar, TabBar } from '@/components/k/chrome';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your claim · ClaimKro' };

/**
 * The claim screen: the state of the file, the checks it carries, and the one
 * action left. No money on this screen. A claim is an argument, and the argument
 * is the evidence, so that is what is shown.
 */
export default function Claim() {
  const d = demoDetail();
  const pack = d.claim;
  const checks = pack.checks;
  const flagged = checks.filter((c) => c.result !== 'PASS').length;
  const surveyor = pack.headline.needs_surveyor;

  return (
    <div className="k-page has-tabs">
      <TopBar link="The register" href="/demo" />

      <p className="k-label" style={{ marginTop: 24 }}>Your claim</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>The file, ready to hand over</h1>
      <p className="k-sec" style={{ marginTop: 10 }}>
        Every photograph, every check and every line, sealed with one hash so a surveyor can prove the file did not
        change after it left the shop.
      </p>

      <ul className="k-rows" style={{ marginTop: 26 }}>
        <li className="k-row">
          <span className="k-rl">State</span>
          <span className="k-rv">Not filed</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Checks in the file</span>
          <span className="k-rv k-amount">{checks.length}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Checks that need a look</span>
          <span className="k-rv k-amount">{flagged}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">A surveyor is needed</span>
          <span className="k-rv">{surveyor ? 'Yes' : 'No'}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Photographs in the pack</span>
          <span className="k-rv k-amount">{pack.evidence.length}</span>
        </li>
      </ul>

      <Link className="k-btn" href="/demo/pack" style={{ marginTop: 22 }}>
        Open the pack
      </Link>
      <Link className="k-btn ghost" href="/demo" style={{ marginTop: 10 }}>
        Back to the register
      </Link>

      <p className="k-label" style={{ marginTop: 30 }}>What the file carries</p>
      <ul className="k-rows" style={{ marginTop: 10 }}>
        {checks.slice(0, 8).map((c) => (
          <li className="k-row small" key={c.name}>
            <span className="k-rl">{c.name}</span>
            <span className="k-rv">{c.result === 'PASS' ? 'Pass' : c.result === 'SAMPLE' ? 'Sample' : 'Look'}</span>
          </li>
        ))}
      </ul>

      <TabBar active="/claims" />
    </div>
  );
}
