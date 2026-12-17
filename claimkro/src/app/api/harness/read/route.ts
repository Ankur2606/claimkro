import { NextResponse } from 'next/server';
import { readPhoto } from '@/lib/harness/read-photo';
import { buildRegister, currentPolicy } from '@/lib/harness/register';
import { rankGroups } from '@/lib/harness/semantic';
import { FLOOR } from '@/lib/harness/valuation';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SHELF_NAME: Record<string, string> = {
  storeroom: 'Storeroom',
  counter: 'Counter',
  'back shelf': 'Back shelf',
  backshelf: 'Back shelf',
};

/**
 * Read one photograph in the request that brought it.
 *
 * This is the short path, kept for a deployment with no database and for the
 * eval harness. The screen does not use it any more: a model read of a real
 * frame takes long enough that a synchronous tap can die at the platform's
 * limit, so the app queues the frame at /api/harness/submit and polls the job.
 *
 * What comes back here is the same register either way: groups of packs placed
 * on the catalogue, questions where two items fit, valued at cost.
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

  const shelf = SHELF_NAME[(body.shelf ?? 'storeroom').toLowerCase()] ?? 'Storeroom';
  const started = Date.now();

  let read;
  try {
    read = await readPhoto(bytes, shelf);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 503 });
  }

  if (read.groups.length === 0) {
    return NextResponse.json(
      {
        refused: true,
        step: 'detect',
        sample: typeof body.sample === 'string' ? body.sample : null,
        reason:
          'The reader refused this frame at the detect step: it found no packs on a shelf, no repeated package shapes and no rows. Nothing was counted and no register was produced.',
        steps: buildRegister({ groups: [], shelf, reader: read.reader, policy: null, readMs: read.ms }).steps,
        provider: read.reader,
        note: read.note || 'The refusal is the reader own, not a staged failure.',
      },
      { status: 422, headers: { 'cache-control': 'no-store' } },
    );
  }

  const policy = await currentPolicy();
  const semantic = await rankGroups(read.groups);
  const register = buildRegister({ groups: read.groups, shelf, reader: read.reader, policy, readMs: read.ms, semantic });

  return NextResponse.json(
    {
      provider: read.reader,
      judge: read.reader === 'model' ? 'model' : 'rules',
      readerNote: read.note,
      sample: typeof body.sample === 'string' ? body.sample : null,
      steps: register.steps,
      semantic: { ok: semantic.ok, model: semantic.model, groups: semantic.groups, candidates: semantic.candidates, ms: semantic.ms, reason: semantic.reason },
      note: read.reader === 'model'
        ? 'The vision model placed the packs. The catalogue named them, and the confidence on each line is that match.'
        : 'No vision model ran on this frame. The offline detector read the pixels and the catalogue named what it could.',
      shelf,
      ms: Date.now() - started,
      floor: FLOOR,
      semanticTrace: register.semanticTrace,
      lines: register.lines,
      accepted: register.accepted,
      asked: register.asked,
      valuation: register.valuation,
      frame: { bytes: bytes.length },
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
