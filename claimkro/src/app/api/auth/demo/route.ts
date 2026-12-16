import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import type { PrismaClient } from '@prisma/client';
import { database } from '@/lib/db';
import { openDemoShop, DEMO_EMAIL } from '@/lib/auth/demo';
import { DEMO_COOKIE, SESSION_DAYS, signSession } from '@/lib/auth/session';

/**
 * Is the sample shop already on file, in one question.
 *
 * Opening the shop used to run the whole seed on every press, which is ten
 * queries one after another against a pooled database and came to eleven
 * seconds. Once the shop has its policy and its sweep there is nothing to seed,
 * so one statement answers the only thing that matters and the rest is skipped.
 */
async function readyUserId(db: PrismaClient): Promise<string | null> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT u.id AS id
    FROM "User" u
    JOIN "Merchant" m ON m."ownerId" = u.id
    WHERE u.email = ${DEMO_EMAIL}
      AND EXISTS (SELECT 1 FROM "Policy" p WHERE p."merchantId" = m.id)
      AND EXISTS (SELECT 1 FROM "Scan" s WHERE s."merchantId" = m.id)
    LIMIT 1`;
  return rows[0]?.id ?? null;
}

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

  const userId = (await readyUserId(db)) ?? (await openDemoShop(db));
  const token = signSession(userId, Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  if (!token) {
    return NextResponse.json({ error: 'this deployment has no signing key, so no session can be set' }, { status: 503 });
  }

  cookies().set(DEMO_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });

  // The button asks for the answer as JSON so it can keep its own screen until
  // the session is set, then move to the dashboard itself. A plain visit still
  // gets the redirect.
  if (url.searchParams.get('format') === 'json') {
    return NextResponse.json({ ok: true, next: safe });
  }

  // A clean address bar: the hop that opened the session is not something a
  // visitor should have to read.
  return NextResponse.redirect(`${url.origin}${safe}`, 303);
}
