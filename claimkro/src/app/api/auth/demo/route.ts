import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { database } from '@/lib/db';
import { openDemoShop } from '@/lib/auth/demo';
import { SESSION_COOKIE, SESSION_DAYS, signSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Open the demo shop and send the visitor back where they were going.
 *
 * One hop, no form, no mail. The session it sets is a real signed session on a
 * real shop in the database, so the sweep, the register and the claim all
 * behave exactly as they do for an account somebody made.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = url.searchParams.get('next') || '/app';
  const safe = next.startsWith('/') && !next.startsWith('//') ? next : '/app';

  const db = database();
  if (!db) {
    return NextResponse.json({ error: 'this deployment has no database, so the demo shop cannot open' }, { status: 503 });
  }

  const userId = await openDemoShop(db);
  const token = signSession(userId, Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  if (!token) {
    return NextResponse.json({ error: 'this deployment has no signing key, so no session can be set' }, { status: 503 });
  }

  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });

  // A clean address bar: the hop that opened the session is not something a
  // visitor should have to read.
  const target = new URL(safe, url.origin);
  target.search = '';
  return NextResponse.redirect(target, 303);
}
