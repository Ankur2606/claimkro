import { productAccess, productError } from '@/lib/product/access';

export const dynamic = 'force-dynamic';

/**
 * The account's photo as an image, so the avatar on every screen can point at a
 * URL instead of carrying the whole data URL in each page. The URL carries the
 * photo's fingerprint, so a new photo is a new URL and the old one can be cached.
 */
export async function GET() {
  try {
    const { db, shop } = await productAccess();
    const merchant = await db.merchant.findUnique({ where: { id: shop.id }, select: { selfieImage: true } });
    const match = merchant?.selfieImage?.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match) return new Response('No photo', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    return new Response(Buffer.from(match[1], 'base64'), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } });
  } catch (e) {
    return productError(e);
  }
}
