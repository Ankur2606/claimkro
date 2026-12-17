import { noStore, productAccess, productError } from '@/lib/product/access';
import { claimFile } from '@/lib/product/claims';
import { claimPdf } from '@/lib/product/claim-pdf';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 30;

/**
 * The same sealed claim, as a printed record.
 *
 * The json stays the machine copy and the one the fingerprint is checked
 * against. This is the copy a merchant hands to a surveyor: same data, same
 * seal, in the order a person reads it.
 */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  try {
    const access = await productAccess();
    const claim = await claimFile(access, params.id);
    const rows = await access.db.productClaimPhoto.findMany({ where: { claimId: params.id }, select: { id: true, image: true } });
    const bytes = claimPdf({
      claim,
      shop: { name: access.shop.name, city: access.shop.city, sample: access.sample },
      photos: claim.photos.map(photo => ({ name: photo.name, sha256: photo.sha256, image: rows.find(row => row.id === photo.id)?.image ?? null })),
    });
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...noStore,
        'content-type': 'application/pdf',
        'content-disposition': `attachment; filename="ClaimKro-${claim.id}.pdf"`,
        'content-length': String(bytes.length),
      },
    });
  } catch (error) {
    return productError(error);
  }
}
