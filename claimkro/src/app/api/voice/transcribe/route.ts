import { NextResponse } from 'next/server';
import { speechRouter } from '@/lib/voice/speech';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const router = () => speechRouter({ sarvam: process.env.SARVAM_API_KEY });

/**
 * The speech path, and the honest state of it.
 *
 * GET answers what the deployment can actually do, so the phone can pick a path
 * instead of promising a microphone it cannot read. POST takes the recorded
 * clip and runs the provider router: Sarvam with the shop's own keyterms when
 * the key is set, and otherwise nothing, with the reason. No transcript is
 * invented when no provider ran.
 */
export async function GET() {
  const r = router();
  return NextResponse.json(
    { providers: r.providers, configured: Boolean(process.env.SARVAM_API_KEY), keyChars: (process.env.SARVAM_API_KEY ?? '').length, keyHadSpace: (process.env.SARVAM_API_KEY ?? '') !== (process.env.SARVAM_API_KEY ?? '').trim() },
    { headers: { 'cache-control': 'no-store' } },
  );
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const file = form?.get('audio');
  if (!file || typeof (file as Blob).arrayBuffer !== 'function') {
    return NextResponse.json({ error: 'send the clip as the audio field of a form' }, { status: 400 });
  }
  const bytes = await (file as Blob).arrayBuffer();
  if (bytes.byteLength < 512 || bytes.byteLength > 8 * 1024 * 1024) {
    return NextResponse.json({ error: 'that clip is not a usable size' }, { status: 400 });
  }
  // Sarvam rejects a keyterm list that repeats a term, and the register repeats
  // product names across lines, so the list is made unique here as well as on
  // the phone. Case is ignored because the API compares the strings.
  const seenKeyterms = new Set<string>();
  const keyterms = String(form?.get('keyterms') ?? '')
    .split(',')
    .map((k) => k.replace(/\s+/g, ' ').trim())
    .filter((k) => {
      if (!k) return false;
      const key = k.toLowerCase();
      if (seenKeyterms.has(key)) return false;
      seenKeyterms.add(key);
      return true;
    })
    .slice(0, 50);

  const out = await router().transcribe(new Blob([bytes], { type: (file as Blob).type || 'audio/webm' }), {
    keyterms,
    language: 'hi-IN',
  });

  return NextResponse.json(
    { ...out, configured: Boolean(process.env.SARVAM_API_KEY), bytes: bytes.byteLength, keyterms: keyterms.length },
    { headers: { 'cache-control': 'no-store' } },
  );
}
