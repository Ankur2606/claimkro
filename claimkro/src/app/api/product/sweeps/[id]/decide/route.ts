import { productAccess, productError, json } from '@/lib/product/access';
import { ProductError } from '@/lib/product/access';
import { recordDecision } from '@/lib/product/sweeps';

export const dynamic = 'force-dynamic';

/**
 * The owner's answer to a disagreement the loop could not settle. It is written
 * to the trace as a decision with the item and which reading was kept, so the
 * record shows a person choosing rather than a machine guessing.
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const access = await productAccess();
    const body = (await request.json().catch(() => null)) as { frameId?: unknown; item?: unknown; choice?: unknown; note?: unknown } | null;
    const item = typeof body?.item === 'string' ? body.item.trim().slice(0, 120) : '';
    const choice = body?.choice === 'critic' ? 'critic' : body?.choice === 'reader' ? 'reader' : null;
    if (!item || !choice) throw new ProductError('Choose an item and one of the two readings.', 400);
    await recordDecision(access, params.id, typeof body?.frameId === 'string' ? body.frameId : null, item, choice);
    return json({ recorded: true });
  } catch (e) {
    return productError(e);
  }
}
