import { redirect } from 'next/navigation';

/**
 * The first screen an installed app or an old link can land on.
 *
 * This used to be a static route whose redirect Netlify cached as a 307 with no
 * Location, so a phone that opened /welcome sat on /welcome for ever. It is
 * rendered per request now, which means a real Location header every time, and
 * a `next` in the query is honoured instead of being dropped.
 */
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default function Welcome({ searchParams }: { searchParams: { next?: string } }) {
  const next = typeof searchParams.next === 'string' ? searchParams.next : '';
  const safe = next.startsWith('/') && !next.startsWith('//') ? next : '/app';
  redirect(safe);
}
