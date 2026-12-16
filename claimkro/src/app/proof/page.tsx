import type { Metadata } from 'next';
import Link from 'next/link';
import { demoDetail } from '@/lib/demo/run';
import { runChecks } from '@/lib/domain/checks';
import ledger from '@/data/ledger.json';
import { LiveRunButton } from './live';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'ClaimKro: the harness, step by step',
  description:
    'Every step of the sweep: what the harness read, which tool it called, what came back, what it decided and why.',
};

const rupees = (paise: number) => `Rs ${(paise / 100).toLocaleString('en-IN')}`;

/**
 * The proof layer.
 *
 * A harness nobody can read is a harness nobody believes, so this page prints the
 * stored sweep run the way the graph took it: node by node, with the tool that
 * ran, what came back, what it decided and the reason it recorded. The live
 * button above re-runs the same graph on a real photograph with the vision model.
 */
export default function ProofPage() {
  const d = demoDetail();
  const run = d.harness;
  const questions = run.questions as unknown as { lineId: string; question: string; answer: string | null }[];
  const accepted = run.judgments.filter((j) => j.decision === 'accept').length;
  const asked = run.judgments.filter((j) => j.decision === 'ask').length;
  const rejected = run.judgments.filter((j) => j.decision === 'reject').length;

  // The ten checks, computed from the run's own lines against the ledger's
  // purchase quantities. Nothing here is a stored verdict: a check that cannot
  // be computed from what the pack holds returns SAMPLE rather than passing.
  const ledgerQty = new Map((ledger.purchaseLines as { skuCode: string; qty: number }[]).map((l) => [l.skuCode, l.qty]));
  const checkRows = (run.lines as { id: string }[]).map((line) => {
    const match = (run.matches as { lineId: string; skuCode: string | null }[]).find((m) => m.lineId === line.id);
    return { expectedQty: match?.skuCode ? ledgerQty.get(match.skuCode) ?? 0 : 0 };
  });
  const valuation = run.valuation as { registerValuePaise: number; statedSumInsuredPaise: number } | null;
  const checks = runChecks({
    rows: checkRows,
    registerPaise: valuation?.registerValuePaise ?? 0,
    coverPaise: valuation?.statedSumInsuredPaise ?? 0,
    payments: (ledger.payments as { supplier: string; amountPaise: number }[]).map((p) => ({ note: null })),
    photoHashes: (run.photos as { shelf: string }[]).map(() => null),
  });

  return (
    <main className="proof">
      <div className="shell">
        <p className="eyebrow">
          <Link href="/demo">← the register</Link>
        </p>
        <h1>The harness, step by step</h1>
        <p className="lede">
          The sweep is a graph, not a script. It reads the photographs, holds anything that reads like an instruction,
          places each line on a SKU with tools, sends what it cannot place to the owner as a question it stops on, and
          prices the register in arithmetic that no model touches. Below is the stored run the rest of the site reads,
          in the order it happened.
        </p>

        <dl className="facts">
          <div>
            <dt>verdict</dt>
            <dd>{run.verdict}</dd>
          </div>
          <div>
            <dt>read by</dt>
            <dd>{run.provider}</dd>
          </div>
          <div>
            <dt>judged by</dt>
            <dd>{run.model}</dd>
          </div>
          <div>
            <dt>steps</dt>
            <dd>{run.trace.length}</dd>
          </div>
          <div>
            <dt>checkpoints</dt>
            <dd>{run.checkpoints.length}</dd>
          </div>
          <div>
            <dt>register</dt>
            <dd>{run.valuation ? rupees(run.valuation.registerValuePaise) : '—'}</dd>
          </div>
          <div>
            <dt>lines</dt>
            <dd>
              {accepted} accepted, {asked} asked, {rejected} rejected
            </dd>
          </div>
          <div>
            <dt>tokens</dt>
            <dd>{run.usage.inputTokens + run.usage.outputTokens}</dd>
          </div>
        </dl>

        <h2>The run</h2>
        <ol className="trace">
          {run.trace.map((row) => (
            <li key={row.step} className={row.blocked ? 'blocked' : ''}>
              <div className="t-head">
                <span className="t-step">{String(row.step).padStart(2, '0')}</span>
                <span className="t-node">{row.node}</span>
                <span className="t-actor">{row.actor}</span>
                {row.tool && <span className="t-tool">{row.tool}</span>}
                {row.tokens > 0 && <span className="t-tokens">{row.tokens} tokens</span>}
              </div>
              <p className="t-decision">{row.decision}</p>
              {row.reason && <p className="t-reason">{row.reason}</p>}
              {row.output && <p className="t-output">{row.output}</p>}
            </li>
          ))}
        </ol>

        <h2>What the owner was asked</h2>
        <ul className="questions">
          {questions.length === 0 && <li>No line needed the owner on this sweep: every line could be placed from what was printed on it.</li>}
          {questions.map((q) => (
            <li key={q.lineId}>
              {q.question}
              <span className="q-state">{q.answer === null ? 'held: not answered' : q.answer}</span>
            </li>
          ))}
        </ul>

        <LiveRunButton enabled={Boolean(process.env.GEMINI_API_KEY)} />

        <p className="foot-note">
          The stored run is produced by <code>npx tsx scripts/harness-sweep.ts --provider model</code> and written to{' '}
          <code>src/data/harness-run.json</code>. The live button posts to <code>/api/harness/run</code>, which runs the
          same graph with the vision model on the same photograph, and needs a model key on the deployment.
        </p>
      </div>

      <style>{`
        .proof { padding: 40px 0 96px; background: #fff; color: #111; }
        .proof .shell { max-width: 860px; margin: 0 auto; padding: 0 24px; }
        .proof .eyebrow { font-size: 13px; color: #666; margin: 0 0 24px; }
        .proof .eyebrow a { color: #666; text-decoration: none; }
        .proof h1 { font-size: 40px; line-height: 1.1; margin: 0 0 16px; letter-spacing: -0.02em; }
        .proof .lede { font-size: 17px; line-height: 1.6; color: #333; margin: 0 0 32px; max-width: 62ch; }
        .proof h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #666; margin: 48px 0 16px; }
        .facts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin: 0; border-top: 1px solid #e6e6e6; border-bottom: 1px solid #e6e6e6; padding: 16px 0; }
        .facts dt { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #888; }
        .facts dd { margin: 4px 0 0; font-size: 15px; font-variant-numeric: tabular-nums; }
        .trace { list-style: none; margin: 0; padding: 0; border-top: 1px solid #e6e6e6; }
        .trace li { padding: 14px 0; border-bottom: 1px solid #e6e6e6; }
        .trace li.blocked { background: #fff7f5; }
        .t-head { display: flex; gap: 10px; align-items: baseline; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #888; }
        .t-step { font-variant-numeric: tabular-nums; color: #bbb; }
        .t-node { color: #111; font-weight: 600; }
        .t-tool { color: #b3402f; }
        .t-tokens { margin-left: auto; }
        .t-decision { margin: 6px 0 2px; font-size: 15px; line-height: 1.45; }
        .t-reason { margin: 0; font-size: 13px; color: #555; line-height: 1.5; }
        .t-output { margin: 6px 0 0; font-size: 12px; color: #777; line-height: 1.5; word-break: break-word; }
        .questions { margin: 0; padding: 0; list-style: none; }
        .questions li { padding: 10px 0; border-bottom: 1px solid #e6e6e6; font-size: 14px; line-height: 1.5; }
        .q-state { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #b3402f; margin-top: 4px; }
        .checks { list-style: none; margin: 0; padding: 0; border-top: 1px solid #e6e6e6; }
        .checks li { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 4px 16px; padding: 12px 0; border-bottom: 1px solid #e6e6e6; }
        .c-result { font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; font-weight: 600; padding-top: 3px; }
        .checks li[data-result='PASS'] .c-result { color: #1F5340; }
        .checks li[data-result='FLAG'] .c-result { color: #A32A18; }
        .checks li[data-result='SAMPLE'] .c-result { color: #8C5800; }
        .c-label { font-size: 14px; line-height: 1.45; color: #111; }
        .c-reason { grid-column: 2; font-size: 12px; line-height: 1.5; color: #666; }
        .live { margin-top: 48px; border: 1px solid #e6e6e6; border-radius: 4px; padding: 24px; }
        .live-head { display: flex; gap: 24px; align-items: flex-start; justify-content: space-between; }
        .live h2 { margin: 0 0 8px; }
        .live p { font-size: 14px; line-height: 1.55; color: #444; margin: 0; max-width: 54ch; }
        .live button { background: #111; color: #fff; border: 0; border-radius: 3px; padding: 10px 16px; font-size: 13px; cursor: pointer; white-space: nowrap; }
        .live button:disabled { opacity: 0.5; cursor: default; }
        .live-error { color: #b3402f; margin-top: 16px; font-size: 13px; }
        .live-out { margin-top: 20px; border-top: 1px solid #e6e6e6; padding-top: 16px; }
        .live-summary { font-size: 13px; color: #111; margin-bottom: 12px; }
        .live-trace { list-style: none; margin: 0; padding: 0; font-size: 13px; }
        .live-trace li { padding: 8px 0; border-bottom: 1px solid #f0f0f0; display: grid; gap: 2px; }
        .live-trace .t-node { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #888; }
        .live-questions { margin-top: 12px; font-size: 13px; color: #b3402f; }
        .foot-note { margin-top: 40px; font-size: 12px; color: #777; line-height: 1.6; }
        .foot-note code { background: #f4f4f4; padding: 1px 4px; border-radius: 2px; }
        @media (max-width: 640px) {
          .proof h1 { font-size: 30px; }
          .facts { grid-template-columns: repeat(2, 1fr); }
          .live-head { flex-direction: column; }
        }
      `}</style>
    </main>
  );
}
