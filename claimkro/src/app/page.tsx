import '@/app/cine.css';
import Link from 'next/link';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { COPY } from '@/lib/copy';
import { Hero } from '@/components/landing/hero';
import { DataStrip } from '@/components/landing/data-strip';
import { Arithmetic } from '@/components/landing/arithmetic';
import { Piece } from '@/components/landing/piece';
import { Refusals, Proof, Who, Close, Footer } from '@/components/landing/sections';

export const dynamic = 'force-dynamic';

export default function LandingPage() {
  const run = buildDemoRun();
  const d = demoDetail();
  const runAtLabel = new Date(run.run_at).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).replace(',', '').toUpperCase() + ' IST';

  return (
    <div className="cine" style={{ ['--ground' as string]: '#0C120E' }}>
      <header className="shell nav">
        <Link href="/" className="wordmark">ClaimKro</Link>
        <nav className="links" aria-label="Sections">
          {COPY.nav.links.map((l) => <a key={l.label} href={l.href}>{l.label}</a>)}
        </nav>
        <div className="right">
          <button className="menu-btn" type="button">{COPY.nav.menu}</button>
          <Link className="btn-cine" href="/demo">{COPY.nav.cta}</Link>
        </div>
      </header>

      <Hero
        valuePaise={run.register.value_paise}
        lowPaise={run.register.band_low_paise}
        highPaise={run.register.band_high_paise}
        statedPaise={run.cover.stated_paise}
        carriedPaise={run.cover.carried_paise}
        deductionPaise={run.cover.average_clause_deduction_paise}
        runAtLabel={runAtLabel}
        lineCount={run.sweep.lines}
        checks={{ total: run.checks.total, flagged: run.checks.flagged }}
      />

      <DataStrip initial={run} />

      <Arithmetic />

      <Piece
        lines={d.lines}
        reconciliation={d.reconciliation}
        valuePaise={run.register.value_paise}
        lowPaise={run.register.band_low_paise}
        highPaise={run.register.band_high_paise}
        statedPaise={run.cover.stated_paise}
        carriedPaise={run.cover.carried_paise}
        shortfallPct={run.cover.shortfall_pct}
        checks={d.claim.checks}
        proof={run.proof}
        trace={d.trace}
      />

      <Refusals sampled={run.checks.sampled} />
      <Proof proof={run.proof} latency={run.proof.latency_ms} tokens={run.proof.tokens} />
      <Who />
      <Close />
      <Footer />
    </div>
  );
}
