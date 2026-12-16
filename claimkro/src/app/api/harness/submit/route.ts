import { NextResponse } from 'next/server';
import { database } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SHELF_NAME: Record<string, string> = {
  storeroom: 'Storeroom',
  counter: 'Counter',
  back: 'Back shelf',
  'back shelf': 'Back shelf',
  backshelf: 'Back shelf',
};

/**
 * Take the frame and answer with a ticket, before anything reads it.
 *
 * A model read of a real shelf takes between nine and twelve seconds on a good
 * connection, and the platform's function limit is not something to bet a
 * shopkeeper's tap on. So the frame is stored here, the request returns in a
 * few hundred milliseconds, and the screen polls the job while the reader
 * works. A read that runs past the limit leaves the frame in the queue and the
 * next poll tries again, instead of the whole capture dying with the request.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { image?: string; shelf?: string; sample?: string };

  const dataUrl = typeof body.image === 'string' ? body.image : '';
  const comma = dataUrl.indexOf(',');
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  if (!base64 || !/^[A-Za-z0-9+/=\s]+$/.test(base64)) {
    return NextResponse.json({ error: 'send the frame as a PNG data URL' }, { status: 400 });
  }
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length < 1024 || bytes.length > 12 * 1024 * 1024) {
    return NextResponse.json({ error: 'that frame is not a usable size' }, { status: 400 });
  }

  const db = database();
  if (!db) {
    return NextResponse.json(
      { error: 'This deployment has no database, so a frame cannot be queued. Send it to /api/harness/read instead.' },
      { status: 503 },
    );
  }

  // A shelf the map does not know keeps the caller's own word rather than being
  // relabelled as the storeroom: a trace that names the wrong shelf is worse than
  // one that names an unfamiliar one.
  const said = (body.shelf ?? 'storeroom').trim();
  const shelf = SHELF_NAME[said.toLowerCase()] ?? (said ? said.charAt(0).toUpperCase() + said.slice(1) : 'Storeroom');
  const job = await db.readJob.create({
    data: { shelf, sample: typeof body.sample === 'string' ? body.sample : null, image: base64, state: 'queued', stage: 'frame stored' },
    select: { id: true, state: true, stage: true },
  });

  return NextResponse.json(
    { id: job.id, state: job.state, stage: job.stage, bytes: bytes.length, queuedInMs: 0 },
    { status: 202, headers: { 'cache-control': 'no-store' } },
  );
}
