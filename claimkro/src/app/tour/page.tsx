import Link from 'next/link';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { TopBar } from '@/components/k/chrome';
import { Portal } from '@/components/auth/portal';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'See it work · ClaimKro' };

/**
 * The tour. One fixed example shop, walked in the order the product walks it,
 * read only: no account, no model call, no write.
 *
 * No rupee figure appears on any step. The photograph, the lines read off it and
 * the shape of the arithmetic are facts about a run; the register total is the
 * number we do not have a trustworthy version of yet, so the steps that carry
 * money say what they will say and leave the figure out until it is real.
 */
const STEPS = [
  { key: 'shelf', title: 'The shelf', lead: 'Three photographs, taken on the phone at the counter.' },
  { key: 'lines', title: 'What it read', lead: 'Every packet on them, read and named.' },
  { key: 'unsure', title: 'What it could not tell apart', lead: 'It does not guess. It says which line it is unsure of and stops.' },
  { key: 'question', title: 'The question', lead: 'One question, to the person who owns the shop.' },
  { key: 'register', title: 'The register', lead: 'After the answer, the stock at cost, from the lines and the shop own payments.' },
  { key: 'gap', title: 'The gap', lead: 'What the cover pays, and what the shop carries.' },
  { key: 'clause', title: 'The clause', lead: 'On a total loss, the arithmetic the policy actually runs.' },
] as const;

export default async function Tour({ searchParams }: { searchParams: { step?: string } }) {
  const run = buildDemoRun();
  const d = demoDetail();
  const index = Math.max(0, Math.min(STEPS.length - 1, Number(searchParams.step ?? 1) - 1));
  const step = STEPS[index];
  const lines = d.lines;
  const unsure = lines.filter((l) => l.review || !l.sku);
  const asked = (d.questions ?? []).map((q) => ({ question: q }));

  return (
    <div className="k-page">
      <TopBar link="Sign in" href="/signin" />

      <p className="k-note" style={{ marginTop: 18 }}>
        <b>A tour of one fixed example shop</b>
        Nothing here is your shop, nothing is saved, and no figure on this page comes from your account.
      </p>

      <p className="k-label" style={{ marginTop: 24 }}>
        Step {index + 1} of {STEPS.length}
        {index < STEPS.length - 1 && (
          <Link href="/portal" style={{ marginLeft: 12, letterSpacing: 0, textTransform: 'none', fontSize: 13, color: 'var(--ink2)', borderBottom: '1px solid var(--line-strong)', textDecoration: 'none' }}>
            Get a shop
          </Link>
        )}
      </p>
      <h1 className="k-d2" style={{ marginTop: 10 }}>{step.title}</h1>
      <p className="k-sec" style={{ marginTop: 10 }}>{step.lead}</p>

      <div style={{ marginTop: 22 }}>
        {step.key === 'shelf' && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/shelves-1600.webp" alt="A shop shelf, photographed on a phone" width={900} height={600} style={{ width: '100%', height: 'auto', borderRadius: 16, border: '1px solid var(--line)' }} />
            <p className="k-sec" style={{ marginTop: 14 }}>
              A real shelf, photographed on a phone. The photograph is the evidence: it is hashed on the phone before
              anything leaves it. This shelf is not the sample shop&rsquo;s, so the register in the app comes from a
              different sweep.
            </p>
          </>
        )}

        {step.key === 'lines' && (
          <ul className="k-rows">
            {lines.slice(0, 10).map((l) => (
              <li className="k-row small" key={l.raw}>
                <span className="k-rl">{l.raw}</span>
                <span className="k-rv">{l.qty}</span>
              </li>
            ))}
          </ul>
        )}

        {step.key === 'unsure' && (
          <>
            <ul className="k-rows">
              {unsure.length === 0 ? (
                <li className="k-row"><span className="k-rl">On this run it placed every line it read.</span></li>
              ) : (
                unsure.slice(0, 8).map((l) => (
                  <li className="k-row small" key={l.raw}>
                    <span className="k-rl">{l.raw}</span>
                    <span className="k-rv">{l.sku ? 'Check' : 'Asked'}</span>
                  </li>
                ))
              )}
            </ul>
            <p className="k-sec" style={{ marginTop: 14 }}>
              A line it cannot place is held for the owner rather than guessed, because a guessed SKU is a wrong
              price on a claim.
            </p>
          </>
        )}

        {step.key === 'question' && (
          <>
            {asked.length > 0 ? (
              <ul className="k-rows">
                {asked.slice(0, 4).map((q) => (
                  <li className="k-row" key={q.question}><span className="k-rl">{q.question}</span></li>
                ))}
              </ul>
            ) : (
              <p className="k-note"><b>Nothing to ask on this run</b>Every line it read was placed with enough evidence, so the run never stopped for an answer.</p>
            )}
            <p className="k-sec" style={{ marginTop: 14 }}>
              The question goes to the owner in the app, and the answer is recorded with the run.
            </p>
          </>
        )}

        {step.key === 'register' && (
          <>
            <ul className="k-rows">
              <li className="k-row"><span className="k-rl">Lines read</span><span className="k-rv">{lines.length}</span></li>
              <li className="k-row"><span className="k-rl">Packets on them</span><span className="k-rv">{run.sweep.lines}</span></li>
              <li className="k-row"><span className="k-rl">Placed without asking</span><span className="k-rv">{lines.length - unsure.length}</span></li>
            </ul>
            <p className="k-sec" style={{ marginTop: 14 }}>
              The register is quantity times the cost the shop actually paid, from its own supplier payments. The
              total is left off this page until the rebuilt run lands, because the only total in the tree right now
              is one we know is wrong.
            </p>
          </>
        )}

        {step.key === 'gap' && (
          <p className="k-sec">
            The cover on the policy pays part of the register and the shop carries the rest. The gap is the point of
            the product, and it is the one number we are not printing until the rebuilt run exists.
          </p>
        )}

        {step.key === 'clause' && (
          <>
            <p className="k-sec">
              On a total loss the policy runs an average clause: the claim is reduced in the same proportion that the
              sum insured falls short of the register. The full arithmetic, with the figures, is on the clause page
              once the rebuilt run lands.
            </p>
            <p className="k-sec" style={{ marginTop: 14 }}>
              <Link href="/demo/clause" style={{ borderBottom: '1px solid var(--ink)' }}>Read the clause arithmetic</Link>
            </p>
          </>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 26 }}>
        {index > 0 && (
          <Link className="k-btn ghost" href={`/tour?step=${index}`} style={{ flex: 1 }}>
            Back
          </Link>
        )}
        {index < STEPS.length - 1 ? (
          <Link className="k-btn" href={`/tour?step=${index + 2}`} style={{ flex: 1 }}>
            Next: {STEPS[index + 1].title}
          </Link>
        ) : (
          <Link className="k-btn" href="/start/merchant" style={{ flex: 1 }}>
            Get a shop
          </Link>
        )}
      </div>

      {index === STEPS.length - 1 && (
        <div style={{ marginTop: 30, paddingTop: 24, borderTop: '1px solid var(--line)' }}>
          <Portal heading="Get a shop" />
        </div>
      )}
    </div>
  );
}
