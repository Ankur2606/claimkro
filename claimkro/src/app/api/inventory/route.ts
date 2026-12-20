import { productAccess, productError, json } from '@/lib/product/access';
import { loadInventory } from '@/lib/inventory/data';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const access = await productAccess();
    return json(await loadInventory(access));
  } catch (e) {
    return productError(e);
  }
}
