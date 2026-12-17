import { NextResponse } from 'next/server';
import { warmSemantic } from '@/lib/harness/semantic';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Load the semantic matcher before a frame needs it.
 *
 * The sweep screen asks for this when it opens and does not wait for the answer.
 * A model that has scaled to zero takes seconds to come back, and those seconds
 * belong beside the person choosing a photo, not inside the match step of a sweep
 * that is meant to finish in seconds. With no key this answers ok:false and the
 * sweep runs on names and colour exactly as it did before.
 */
async function warm() {
  const warmed = await warmSemantic();
  return NextResponse.json(warmed, { headers: { 'cache-control': 'no-store' } });
}

export const GET = warm;
export const POST = warm;
