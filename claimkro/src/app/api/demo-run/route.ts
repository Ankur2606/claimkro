import { NextResponse } from 'next/server';
import { buildDemoRun } from '@/lib/demo/run';

export const dynamic = 'force-dynamic';

/**
 * The landing page's only source of numbers. It reads the same demo run the
 * app reads, so the page cannot drift from the product.
 */
export async function GET() {
  const run = buildDemoRun();
  return NextResponse.json(run, {
    headers: { 'cache-control': 'no-store' },
  });
}
