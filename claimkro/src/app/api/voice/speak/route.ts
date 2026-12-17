import { NextResponse } from 'next/server';
import { speechRouter } from '@/lib/voice/speech';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const router = () => speechRouter({ sarvam: process.env.SARVAM_API_KEY });

/**
 * Speak one line. Sarvam first with the shop's own key, and when no provider
 * returns audio the response says so plainly so the page can fall back to the
 * browser's own voice instead of going silent without explanation.
 */
export async function GET() {
  return NextResponse.json({ configured: Boolean(process.env.SARVAM_API_KEY) }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { text?: string } | null;
  const text = (body?.text ?? '').trim().slice(0, 300);
  if (!text) return NextResponse.json({ error: 'send { text }' }, { status: 400 });
  const out = await router().speak(text, 'hi-IN');
  if (!out.audio) return NextResponse.json({ provider: 'none', error: out.error, configured: Boolean(process.env.SARVAM_API_KEY) }, { headers: { 'cache-control': 'no-store' } });
  return new NextResponse(out.audio, {
    headers: { 'content-type': 'audio/wav', 'cache-control': 'no-store', 'x-speech-provider': out.provider },
  });
}
