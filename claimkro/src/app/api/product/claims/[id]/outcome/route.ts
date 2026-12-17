import { productAccess, productError, json } from '@/lib/product/access';
import { recordOutcome } from '@/lib/product/claims';

export const dynamic = 'force-dynamic';

/**
 * The owner records the insurer's outcome against a sealed claim. Nothing here
 * submits a claim or checks one; it stores what the owner says happened, and the
 * page says so in those words.
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json().catch(() => null) as { outcome?: unknown; amountPaise?: unknown; at?: unknown; note?: unknown } | null;
    if (!body) throw new Error('The request could not be read.');
    return json(await recordOutcome(await productAccess(), params.id, { outcome: body.outcome, amountPaise: body.amountPaise, at: body.at, note: body.note }));
  } catch (error) {
    return productError(error);
  }
}
