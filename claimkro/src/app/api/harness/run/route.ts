import { NextResponse } from 'next/server';
import path from 'node:path';
import { runSweep } from '@/lib/harness/run';
import { visionProvider } from '@/lib/harness/vision';
import type { Photo } from '@/lib/harness/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SWEEP: Record<string, Photo> = {
  storeroom: { path: path.join(process.cwd(), 'harness/photos/shelf-11-1.png'), shelf: 'Storeroom' },
  counter: { path: path.join(process.cwd(), 'harness/photos/shelf-11-2.png'), shelf: 'Counter' },
  backshelf: { path: path.join(process.cwd(), 'harness/photos/shelf-11-3.png'), shelf: 'Back shelf' },
};

/**
 * Run the harness live.
 *
 * POST reads one photograph with the vision model and runs the whole graph on
 * it: extract, guardrail, judge with tools, owner questions, value, clause,
 * seal. The response is the run's own trace, in order, so the page can show
 * what it decided and why. Without a model key this says so rather than falling
 * back to the offline detector and pretending it was the same thing.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { photo?: string; provider?: string };
  const key = body.photo && SWEEP[body.photo] ? body.photo : 'storeroom';
  const provider = body.provider === 'baseline' ? 'baseline' : 'model';
  if (provider === 'model' && !process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: 'No vision model key is configured on this deployment, so the live run cannot call a model. The stored sweep on this page is a real run of the same graph with the offline detector.' },
      { status: 503 },
    );
  }

  const runId = `live-${Date.now()}`;
  const started = Date.now();
  try {
    const run = await runSweep({
      runId,
      photos: [SWEEP[key]],
      vision: visionProvider(provider),
    });
    return NextResponse.json(
      {
        run_id: run.runId,
        ms: Date.now() - started,
        provider: run.provider,
        verdict: run.verdict,
        valuation: run.valuation,
        lines: run.lines,
        matches: run.matches,
        judgments: run.judgments,
        questions: run.questions,
        trace: run.trace,
        usage: run.usage,
        checkpoints: run.checkpoints.length,
      },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    photos: Object.keys(SWEEP),
    note: 'POST {"photo":"storeroom","provider":"model"} to run the graph on one capture.',
  });
}
