import type { Metadata } from 'next';
import Link from 'next/link';
import { demoDetail } from '@/lib/demo/run';
import { LiveRunButton } from './live';
import { RUN_TRUSTWORTHY } from '@/lib/demo/trust';
import { redirect } from 'next/navigation';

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
  /* Every figure on this page is the stored run's. Until the rebuilt run lands
     the page has nothing honest to print, so it sends the reader to the tour,
     where the method is shown without the money. */
  if (!RUN_TRUSTWORTHY) redirect('/tour?step=5');
  const d = demoDetail();
  const run = d.harness;
  const questions = run.questions as unknown as { lineId: string; question: string; answer: string | null }[];
  const accepted = run.judgments.filter((j) => j.decision === 'accept').length;
  const asked = run.judgments.filter((j) => j.decision === 'ask').length;
  const rejected = run.judgments.filter((j) => j.decision === 'reject').length;

  /* the first question the run asked and the owner settled, with the reason the
     graph recorded for the line it could not place */
  const answered = (() => {
    const q = questions.find((item) => item.answer && item.answer.trim().length > 0);
    if (!q) return null;
    const judged = run.judgments.find((j) => j.lineId === q.lineId);
    return { question: q.question, answer: String(q.answer), reason: judged ? String(judged.reason) : '' };
  })();

  return (
    <main className="proof">
      <div className="shell">
        <p className="eyebrow">
          <Link href="/app">← the register</Link>
        </p>
        <h1>The harness, step by step</h1>
        <p className="lede">
          The sweep is a graph, not a script. It reads the photographs, holds anything that reads like an instruction,
          places each line on a SKU with tools, sends what it cannot place to the owner as a question it stops on, and
          prices the register in arithmetic that no model touches. Below is the stored run the rest of the site reads,
          in the order it happened.
        </p>
        <p className="lede" style={{ marginTop: 14 }}>
          <Link href="/demo/clause" style={{ borderBottom: '1px solid var(--rule-strong)', color: 'var(--ink-0)', textDecoration: 'none' }}>
            The clause arithmetic, step by step
          </Link>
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
            <dd>{RUN_TRUSTWORTHY && run.valuation ? rupees(run.valuation.registerValuePaise) : 'Being rebuilt'}</dd>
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

        {/* A count of questions is a statistic. One question, with what it could
            not choose between and what the owner answered, is the product. It
            renders only when the stored run carries an answered question. */}
        {answered && (
          <section className="asked">
            <h2>One question it stopped on</h2>
            <p className="asked-q">{answered.question}</p>
            {answered.reason && <p className="asked-why">{answered.reason}</p>}
            <p className="asked-a">
              The owner answered: <b>{answered.answer}</b>
            </p>
          </section>
        )}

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
          The run above is stored so the whole chain can be read without a model on your device. The
          live run calls the same reader that produced it.
        </p>
      </div>


    </main>
  );
}
