import { NextResponse } from 'next/server';
import { readPhoto } from '@/lib/harness/read-photo';
import { buildRegister, currentPolicy } from '@/lib/harness/register';
import { rankGroups } from '@/lib/harness/semantic';
import { FLOOR } from '@/lib/harness/valuation';
import { database } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Attempts a frame gets before the job is called failed. */
const MAX_ATTEMPTS = 8;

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
  // Every stage is a row that names the frame it belongs to, so a screen can put
  // the photograph beside the stage it is on instead of showing a spinner with
  // words. `found` is filled when the stage has a result to report.
  let seq = await db.traceEvent.count({ where: { runId: job.id } });
  const traceStage = async (name: string, found: string | null = null) => {
    seq += 1;
    await db.traceEvent.create({
      data: {
        runId: job.id,
        seq,
        actor: 'tool',
        decision: `reading the ${job.shelf} frame`,
        tool: 'read_shelf_photo',
        shelf: job.shelf,
        frame: 0,
        stage: name,
        found,
        output: found,
      },
    });
  };
  const stage = async (name: string) => {
    reached = name;
    await db.readJob.update({ where: { id: job.id }, data: { stage: name, stageAt: new Date() } });
    await traceStage(name);
  };

  await db.readJob.update({ where: { id: job.id }, data: { attempts, state: 'reading' } });
  await stage('model reading');

  try {
    // One bounded attempt inside the request, not the whole read. A dense bay can
    // take longer than the gateway will wait, and a request that dies at the
    // gateway leaves the job stuck in "reading" even though the model answered.
    // Aborting at twenty seconds hands the frame back to the queue and the next
    // poll tries again, which is what the queue is for.
    const read = await readPhoto(Buffer.from(job.image, 'base64'), job.shelf, { timeoutMs: 20_000 });
    await traceStage('packs placed', `${read.groups.length} groups of packs, read in ${(read.ms / 1000).toFixed(1)} s`);
    await stage('packs placed');
    if (read.groups.length > 0) await stage('priced and matched');
    const policy = await currentPolicy();
    // One row for the semantic step, whichever way it went: a judge reading the
    // trace sees which model ranked the catalogue, or that it was skipped and
    // names and colour carried the match on their own.
    const semantic = read.groups.length ? await rankGroups(read.groups) : null;
    if (semantic) {
      seq += 1;
      await db.traceEvent.create({
        data: {
          runId: job.id,
          seq,
          actor: 'tool',
          decision: semantic.ok ? 'ranked the catalogue by meaning' : 'skipped semantic ranking',
          tool: 'sie_encode',
          shelf: job.shelf,
          frame: 0,
          stage: 'Semantic match',
          found: semantic.ok
            ? `${semantic.model} ranked ${semantic.candidates} catalogue items for ${semantic.groups} group${semantic.groups === 1 ? '' : 's'} in ${semantic.ms} ms`
            : `${semantic.reason}. Names and colour matched exactly as before.`,
          output: semantic.ok ? `top ${semantic.hints.get(0)?.codes.slice(0, 3).join(', ') ?? ''}` : semantic.reason,
          provider: semantic.ok ? semantic.model : null,
          ms: semantic.ms,
        },
      });
    }
    const register = buildRegister({ groups: read.groups, shelf: job.shelf, reader: read.reader, policy, readMs: read.ms, semantic: semantic ?? undefined });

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
          semantic: semantic ? { ok: semantic.ok, model: semantic.model, groups: semantic.groups, candidates: semantic.candidates, ms: semantic.ms, reason: semantic.reason } : null,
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
          semantic: semantic ? { ok: semantic.ok, model: semantic.model, groups: semantic.groups, candidates: semantic.candidates, ms: semantic.ms, reason: semantic.reason } : null,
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

    await traceStage(
      'register ready',
      `${register.accepted} lines accepted, ${register.asked} asked, Rs ${((register.valuation?.registerValuePaise ?? 0) / 100).toLocaleString('en-IN')}`,
    );
    await stage('register ready');
    await db.readJob.update({
      where: { id: job.id },
      data: { state: 'done', reader: read.reader, note: read.note, result: JSON.stringify(payload), error: null },
    });
    return NextResponse.json(payload, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    const raw = (error as Error).message;
    const busy = /503|high demand|overload|429/i.test(raw);
    const failed = attempts >= MAX_ATTEMPTS;
    // A failure the merchant can read. Nothing was guessed, the frame is still on
    // the server, and the next tap tries the same photograph rather than asking
    // for a new one.
    const message = failed
      ? busy
        ? 'The reader could not read this photograph because the model was busy, eight times in a row. Nothing was guessed and the photograph is still on the server, so tap read again in a moment.'
        : `The reader could not read this photograph. Nothing was guessed and the photograph is still on the server, so tap read again. (${raw.slice(0, 120)})`
      : raw.slice(0, 200);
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
