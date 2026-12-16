import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { runSweep } from '@/lib/harness/run';
import { visionProvider } from '@/lib/harness/vision';
import { CATALOG } from '@/lib/domain/catalog';
import type { Photo } from '@/lib/harness/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SWEEP: Record<string, Photo> = {
  storeroom: { path: path.join(process.cwd(), 'harness/photos/shelf-11-1.png'), shelf: 'Storeroom' },
  counter: { path: path.join(process.cwd(), 'harness/photos/shelf-11-2.png'), shelf: 'Counter' },
  backshelf: { path: path.join(process.cwd(), 'harness/photos/shelf-11-3.png'), shelf: 'Back shelf' },
};

const SHELF_NAME: Record<string, string> = {
  storeroom: 'Storeroom',
  counter: 'Counter',
  'back shelf': 'Back shelf',
  backshelf: 'Back shelf',
};

/** The photograph the phone just took, written where the detector can read it. */
function writeUpload(dataUrl: string, runId: string): string | null {
  const comma = dataUrl.indexOf(',');
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  if (!/^[A-Za-z0-9+/=\s]+$/.test(base64)) return null;
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length < 1024 || bytes.length > 12 * 1024 * 1024) return null;
  const file = path.join('/tmp', `${runId}.png`);
  fs.writeFileSync(file, bytes);
  return file;
}

/**
 * Run the harness live on a photograph the phone just took.
 *
 * The body is either a bundled shelf key (the demo) or `image`, a PNG data URL
 * from the sweep screen, plus the shelf it belongs to. The detector reads the
 * uploaded pixels, so the lines below are the ones in the picture and not a
 * stored answer. With no vision model key the offline detector runs and the
 * response says so in `provider` rather than pretending a model saw it.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    photo?: string;
    image?: string;
    shelf?: string;
    provider?: string;
  };

  const hasKey = Boolean(process.env.GEMINI_API_KEY);
  const provider = body.provider === 'baseline' || !hasKey ? 'baseline' : 'model';

  const runId = `live-${Date.now()}`;
  let photo: Photo | null = null;
  let uploaded = false;

  if (typeof body.image === 'string' && body.image.length > 100) {
    const file = writeUpload(body.image, runId);
    if (!file) return NextResponse.json({ error: 'that image could not be read as a PNG' }, { status: 400 });
    const shelfKey = (body.shelf ?? 'storeroom').toLowerCase();
    photo = { path: file, shelf: SHELF_NAME[shelfKey] ?? 'Storeroom' };
    uploaded = true;
  } else {
    const key = body.photo && SWEEP[body.photo] ? body.photo : 'storeroom';
    photo = SWEEP[key];
  }

  const started = Date.now();
  try {
    const run = await runSweep({ runId, photos: [photo], vision: visionProvider(provider) });
    const byCode = new Map(CATALOG.map((s) => [s.code, s]));
    const lines = run.lines.map((l) => {
      const match = run.matches.find((m) => m.lineId === l.id);
      const code = match?.skuCode ?? l.rawText;
      const known = byCode.get(code) ?? null;
      const unitCostPaise = known ? known.costPaise : 0;
      return {
        lineId: l.id,
        shelf: l.shelf,
        skuCode: code,
        skuName: known ? known.name : null,
        qty: l.qty,
        unitCostPaise,
        valuePaise: unitCostPaise * l.qty,
        confidence: l.confidence,
        decision: run.judgments.find((j) => j.lineId === l.id)?.decision ?? null,
      };
    });
    if (uploaded) fs.unlink(photo.path, () => undefined);

    return NextResponse.json(
      {
        run_id: run.runId,
        ms: Date.now() - started,
        provider: run.provider,
        uploaded,
        shelf: photo.shelf,
        verdict: run.verdict,
        valuation: run.valuation,
        lines,
        questions: run.questions,
        interrupts: run.interrupts,
        trace: run.trace,
        usage: run.usage,
      },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (error) {
    if (uploaded && photo) fs.unlink(photo.path, () => undefined);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'the run failed' }, { status: 500 });
  }
}
