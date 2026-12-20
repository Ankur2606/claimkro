import type { PrismaClient } from '@prisma/client';
import { BY_CODE } from '@/lib/domain/catalog';

/**
 * Costs from the shop's own catalogue.
 *
 * The purchase trail only knows what a supplier payment recorded, and a shop
 * that has not filed one yet had no cost for anything, so every line in a claim
 * came back as a question. The catalogue the owner uploads is the same number
 * from the same shop, so it fills the gaps the purchase trail leaves, and the
 * trace says how many costs came from there rather than from a payment.
 */
export async function inventoryCosts(db: PrismaClient, merchantId: string, codes: string[]) {
  const wanted = [...new Set(codes.filter(Boolean))];
  const found = new Map<string, { unitCost: number; name: string }>();
  if (!wanted.length) return found;
  const items = await db.stockItem.findMany({ where: { merchantId, unitCost: { gt: 0 } }, select: { name: true, unitCost: true } });
  if (!items.length) return found;
  // A cost on the wrong product is money on the wrong line, so the match is on
  // one shared word of at least four letters. "1kg" and "dal" are not words to
  // match on: every second product carries them, and neither names a product.
  const words = (text: string) => text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 4);
  for (const code of wanted) {
    const sku = BY_CODE[code];
    if (!sku) continue;
    const keys = [sku.name, ...(sku.matchKeys ?? [])];
    const wanted_words = new Set(keys.flatMap(words));
    if (!wanted_words.size) continue;
    let best: { unitCost: number; name: string } | null = null;
    let bestScore = 0;
    for (const item of items) {
      const score = words(item.name).filter((w) => wanted_words.has(w)).length;
      if (score > bestScore) { bestScore = score; best = { unitCost: item.unitCost, name: item.name }; }
    }
    if (best && bestScore > 0) found.set(code, best);
  }
  return found;
}
