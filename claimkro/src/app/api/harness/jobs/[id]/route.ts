import { NextResponse } from 'next/server';
import { readPhoto } from '@/lib/harness/read-photo';
import { buildRegister, currentPolicy } from '@/lib/harness/register';
import { FLOOR } from '@/lib/harness/valuation';
import { database } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Attempts a frame gets before the job is called failed. */
const MAX_ATTEMPTS = 4;

/**
 * One poll, one bounded attempt.
 *
 * Each poll advances the job by a single read attempt: read the frame, place the
 * packs, name them from the catalogue, store the register, answer. There is no
 * lock and no background thread to lose, so a poll that gets killed at the
 * platform limit costs one attempt and the next poll picks the frame up again.
 */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const db = database();
  if (!db) {
    return NextResponse.json({ error: 'This deployment has no database, so there is no job to poll.' }, { status: 503 });
  }

  const job = await db.readJob.findUnique({ where: { id: params.id } });
  if (!job) return NextResponse.json({ error: 'no such read job' }, { status: 404 });

  if (job.state === 'done' && job.result) {
    return NextResponse.json(JSON.parse(job.result), { headers: { 'cache-control': 'no-store' } });
  }
  if (job.state === 'failed') {
    return NextResponse.json({ state: 'failed', attempts: job.attempts, error: job.error }, { headers: { 'cache-control': 'no-store' } });
  }

  const attempts = job.attempts + 1;
  // The stage is written before the work it names begins, so a screen that reads
  // it is showing what is happening now and not what has already finished.
  // `reached` tracks what this attempt actually got to, so a failure names the
  // stage it died in rather than the one it started from.
  let reached = job.stage ?? 'queued';
  const stage = async (name: string) => {
    reached = name;
    await db.readJob.update({ where: { id: job.id }, data: { stage: name, stageAt: new Date() } });
  };

  await db.readJob.update({ where: { id: job.id }, data: { attempts, state: 'reading' } });
  await stage('model reading');

  try {
    const read = await readPhoto(Buffer.from(job.image, 'base64'), job.shelf);
    await stage('packs placed');
    if (read.groups.length > 0) await stage('priced and matched');
    const policy = await currentPolicy();
    const register = buildRegister({ groups: read.groups, shelf: job.shelf, reader: read.reader, policy, readMs: read.ms });

    const payload = read.groups.length === 0
      ? {
          state: 'done',
          attempts,
          refused: true,
          step: 'detect',
          sample: job.sample,
          provider: read.reader,
          reason:
            'The reader refused this frame at the detect step: it found no packs on a shelf, no repeated package shapes and no rows. Nothing was counted and no register was produced.',
          steps: register.steps,
          note: read.note || 'The refusal is the reader own, not a staged failure.',
        }
      : {
          state: 'done',
          attempts,
          stage: 'register ready',
          provider: read.reader,
          judge: read.reader === 'model' ? 'model' : 'rules',
          readerNote: read.note,
          sample: job.sample,
          steps: register.steps,
          note: read.reader === 'model'
            ? 'The vision model placed the packs. The catalogue named them, and the confidence on each line is that match.'
            : 'No vision model ran on this frame. The offline detector read the pixels and the catalogue named what it could.',
          shelf: job.shelf,
          ms: read.ms,
          floor: FLOOR,
          lines: register.lines,
          accepted: register.accepted,
          asked: register.asked,
          valuation: register.valuation,
          frame: { bytes: Buffer.byteLength(job.image, 'base64') },
        };

    await stage('register ready');
    await db.readJob.update({
      where: { id: job.id },
      data: { state: 'done', reader: read.reader, note: read.note, result: JSON.stringify(payload), error: null },
    });
    return NextResponse.json(payload, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    const message = (error as Error).message.slice(0, 200);
    const failed = attempts >= MAX_ATTEMPTS;
    // A failed attempt says which stage it failed at rather than going quiet.
    const at = `failed at ${reached}`;
    await db.readJob.update({
      where: { id: job.id },
      data: { state: failed ? 'failed' : 'queued', stage: at, stageAt: new Date(), error: message },
    });
    return NextResponse.json(
      { state: failed ? 'failed' : 'queued', attempts, error: message },
      { headers: { 'cache-control': 'no-store' } },
    );
  }
}
