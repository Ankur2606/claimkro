import '@/app/cine.css';
import Link from 'next/link';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { packHash, hashShort as shortOf } from '@/lib/pack/hash';
import { FORGIVENESS } from '@/lib/domain/averageClause';
import { COPY } from '@/lib/copy';
import { rupees } from '@/lib/money';
import { Hero } from '@/components/landing/hero';
import { bandScale } from '@/components/landing/band';
import { BandSmall } from '@/components/landing/band-small';
import { RegisterSheet } from '@/components/landing/register-sheet';
import { DarkZone, PaperZone, Fold } from '@/components/landing/zones';
import { Sources, Clause, Measured, Refusals, Close, Footer } from '@/components/landing/sections';

export const dynamic = 'force-dynamic';

import { DOCUMENT_PAGES } from '@/lib/document';

/**
 * The page: the number, the band and the document on the ink ground; then the
 * fold; then the derivation, the clause, the measurement and the refusals on
 * paper. Every figure is read from the run, and the sheet's hash is taken from
 * the run itself so the caption and the document cannot drift apart.
 */
export default function LandingPage() {
  const run = buildDemoRun();
  const d = demoDetail();

  const preparedLabel = new Date(run.run_at).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).replace(',', '').toUpperCase() + ' IST';

  const hash = packHash(run);
  const hashShort = shortOf(hash);

  const cover = run.cover.stated_paise;
  const register = run.register.value_paise;
  const share = Math.round((cover / register) * 1000) / 10;
  const coveredShare = Math.min(1, Math.max(0, cover / register / (1 - FORGIVENESS)));

  const claimAt = (lossPaise: number) => {
    const paid = Math.min(cover, Math.round(lossPaise * coveredShare));
    return { paidPaise: paid, carriesPaise: lossPaise - paid };
  };
  // Two illustrative losses, then the run's own total loss.
  const clauseRows = [
    { label: 'partial', lossPaise: 400_000_00, total: false, ...claimAt(400_000_00) },
    { label: 'partial', lossPaise: 800_000_00, total: false, ...claimAt(800_000_00) },
    { label: 'total', lossPaise: register, total: true, ...claimAt(register) },
  ];

  const scale = bandScale(run.register.value_paise, run.register.band_low_paise, run.register.band_high_paise, run.cover.stated_paise);
  const policy = d.policy as { policy_no: string; cover: string };
  const [coverFrom, coverTo] = policy.cover.split(' to ');

  return (
    <div className="cine">
      <DarkZone>
        <header className="shell nav">
          <Link href="/" className="wordmark">ClaimKro</Link>
          <nav className="links" aria-label="Sections">
            {COPY.nav.links.map((l) => <a key={l.label} href={l.href}>{l.label}</a>)}
          </nav>
          <div className="right">
            <button className="menu-btn" type="button">{COPY.nav.menu}</button>
            <Link className="nav-link" href="/demo/pack">{COPY.nav.cta}</Link>
          </div>
        </header>

        <Hero
          shop={run.shop.name}
          city={run.shop.city}
          runAtLabel={preparedLabel}
          carriedPaise={run.cover.carried_paise}
          statedPaise={run.cover.stated_paise}
          valuePaise={run.register.value_paise}
          band={
            <BandSmall
              tone="ink"
              line={false}
              valuePaise={run.register.value_paise}
              lowPaise={run.register.band_low_paise}
              highPaise={run.register.band_high_paise}
              statedPaise={run.cover.stated_paise}
              carriedPaise={run.cover.carried_paise}
              deductionPaise={run.cover.average_clause_deduction_paise}
            />
          }
        />

        <section className="shell caveat-row">
          <p>{COPY.hero.caveat}</p>
        </section>

        <section className="shell" id="register">
          <p className="eyebrow">{COPY.register.eyebrow}</p>
          <div className="register-grid">
            <div>
              <RegisterSheet
                merchant={run.shop}
                policyNo={policy.policy_no}
                coverFrom={coverFrom}
                coverTo={coverTo}
                pages={DOCUMENT_PAGES}
                hash={hashShort}
                runId={hashShort.replace('…', '')}
                preparedLabel={preparedLabel}
                valuePaise={run.register.value_paise}
                lowPaise={run.register.band_low_paise}
                highPaise={run.register.band_high_paise}
                statedPaise={run.cover.stated_paise}
                carriedPaise={run.cover.carried_paise}
                deductionPaise={run.cover.average_clause_deduction_paise}
                sharePct={share}
              />
              <p className="register-caption">
                {COPY.register.caption.replace(/\{pages\}/g, String(DOCUMENT_PAGES)).replace('{hash}', hashShort)}
              </p>
            </div>
            <div className="register-copy">
              <h2>{COPY.register.h}</h2>
              <p>{COPY.register.p1}</p>
              <p>{COPY.register.p2}</p>
            </div>
          </div>
        </section>
      </DarkZone>

      <Fold
        hatchLeft={scale.cover}
        hatchWidth={scale.stock - scale.cover}
        nightLabel={COPY.fold.nightLabel}
        paperLabel={COPY.fold.paperLabel}
        line={COPY.fold.line}
        note={COPY.fold.hatchNote}
        carriedPaise={run.cover.carried_paise}
      />

      <PaperZone>
        <Sources
          paidPaise={Math.round(d.claim.ledger.purchase_value_rupees * 100)}
          bankedPaise={Math.round(d.claim.ledger.settlement_value_rupees * 100)}
          rows={d.reconciliation}
          lines={run.sweep.lines}
          held={run.sweep.held}
        />
        <Clause
          rows={clauseRows}
          sharePct={share}
          paidSharePct={Math.round(coveredShare * 1000) / 10}
          coverPaise={cover}
          figures={{
            raised: rupees(run.register.band_high_paise).replace('Rs ', ''),
            carried: rupees(run.cover.carried_paise).replace('Rs ', ''),
          }}
        />
        <Measured proof={run.proof} />
        <Refusals sampled={run.checks.sampled} total={run.checks.total} abstained={Math.round((run.proof.cases * run.proof.abstain_pct) / 100)} cases={run.proof.cases} />
        <Close />
        <Footer />
      </PaperZone>
    </div>
  );
}
