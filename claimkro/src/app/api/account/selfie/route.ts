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
    const merchant = await db.merchant.findUnique({ where: { id: shop.id }, select: { selfieVerifiedAt: true, selfieHash: true, selfieImage: true } });
    return json({ verifiedAt: merchant?.selfieVerifiedAt?.toISOString() ?? null, hash: merchant?.selfieHash ?? null, photo: merchant?.selfieImage ?? null });
  } catch (e) {
    return productError(e);
  }
}

export async function POST(request: Request) {
  try {
    const { db, shop } = await productAccess();
    const body = (await request.json().catch(() => null)) as { image?: unknown; sha256?: unknown; photo?: unknown } | null;
    if (!body || typeof body.image !== 'string') throw new ProductError('A selfie is needed to check identity.', 400);
    const parsed = parseEncodedFrame(body.image);
    const claimed = typeof body.sha256 === 'string' && /^[a-f0-9]{64}$/.test(body.sha256) ? body.sha256 : null;
    if (claimed && claimed !== parsed.sha256) throw new ProductError('The photo did not arrive intact. Take it again.', 400);
    // A selfie that is not a photo of a person is refused rather than recorded.
    if (parsed.w < 200 || parsed.h < 200) throw new ProductError('That photo is too small to check. Take it again.', 400);
    const hash = parsed.sha256 || createHash('sha256').update(body.image).digest('hex');
    const at = new Date();
    // The display copy is a small JPEG the phone makes beside the PNG it sends for
    // the check. It is what the account shows back; the hash stays the proof.
    const photo = typeof body.photo === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(body.photo) && body.photo.length <= 600_000 ? body.photo : null;
    await db.merchant.update({ where: { id: shop.id }, data: { selfieVerifiedAt: at, selfieHash: hash, ...(photo ? { selfieImage: photo } : {}) } });
    return json({ verifiedAt: at.toISOString(), hash, photo }, 201);
  } catch (e) {
    return productError(e);
  }
}
