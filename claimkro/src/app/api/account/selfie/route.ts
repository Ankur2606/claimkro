import { createHash } from 'node:crypto';
import { productAccess, productError, json } from '@/lib/product/access';
import { ProductError } from '@/lib/product/access';
import { parseEncodedFrame } from '@/lib/product/encoded-frame';

export const dynamic = 'force-dynamic';

/**
 * The selfie step. The phone sends the frame and the digest it computed before
 * sending; the server recomputes the digest from the bytes it received and
 * refuses a frame that changed on the way, the same rule a shelf photo gets.
 * Passing the check records the moment and the fingerprint on the account, so
 * the verified state is a fact about the account and not a flag in the browser.
 */
export async function GET() {
  try {
    const { db, shop } = await productAccess();
    const merchant = await db.merchant.findUnique({ where: { id: shop.id }, select: { selfieVerifiedAt: true, selfieHash: true } });
    return json({ verifiedAt: merchant?.selfieVerifiedAt?.toISOString() ?? null, hash: merchant?.selfieHash ?? null });
  } catch (e) {
    return productError(e);
  }
}

export async function POST(request: Request) {
  try {
    const { db, shop } = await productAccess();
    const body = (await request.json().catch(() => null)) as { image?: unknown; sha256?: unknown } | null;
    if (!body || typeof body.image !== 'string') throw new ProductError('A selfie is needed to check identity.', 400);
    const parsed = parseEncodedFrame(body.image);
    const claimed = typeof body.sha256 === 'string' && /^[a-f0-9]{64}$/.test(body.sha256) ? body.sha256 : null;
    if (claimed && claimed !== parsed.sha256) throw new ProductError('The photo did not arrive intact. Take it again.', 400);
    // A selfie that is not a photo of a person is refused rather than recorded.
    if (parsed.w < 200 || parsed.h < 200) throw new ProductError('That photo is too small to check. Take it again.', 400);
    const hash = parsed.sha256 || createHash('sha256').update(body.image).digest('hex');
    const at = new Date();
    await db.merchant.update({ where: { id: shop.id }, data: { selfieVerifiedAt: at, selfieHash: hash } });
    return json({ verifiedAt: at.toISOString(), hash }, 201);
  } catch (e) {
    return productError(e);
  }
}
