/**
 * The register, broken down by what the stock is.
 *
 * This is the same arithmetic the register itself uses: a line is priced at the
 * catalogue cost of the item it was matched to, and only the lines the reader
 * accepted are counted. The slices therefore add up to the register figure the
 * card prints, and a chart can never disagree with the number beside it.
 */
import storedRun from '@/data/run-five-bays.json';
import { BY_CODE } from '@/lib/domain/catalog';

export type CategorySlice = { category: string; valuePaise: number; lines: number };

export type StockBreakdown = {
  totalPaise: number;
  slices: CategorySlice[];
};

export function stockByCategory(): StockBreakdown {
  const codeByLine = new Map<string, string>();
  for (const match of storedRun.matches) {
    if (match.skuCode) codeByLine.set(match.lineId, match.skuCode);
  }
  const accepted = new Set(
    storedRun.judgments.filter((j) => j.decision === 'accept').map((j) => j.lineId),
  );

  const byCategory = new Map<string, CategorySlice>();
  let totalPaise = 0;

  for (const line of storedRun.lines) {
    if (!accepted.has(line.id)) continue;
    const code = codeByLine.get(line.id);
    const sku = code ? BY_CODE[code] : undefined;
    if (!sku) continue;
    const valuePaise = sku.costPaise * line.qty;
    totalPaise += valuePaise;
    const slice = byCategory.get(sku.category) ?? { category: sku.category, valuePaise: 0, lines: 0 };
    slice.valuePaise += valuePaise;
    slice.lines += 1;
    byCategory.set(sku.category, slice);
  }

  return {
    totalPaise,
    slices: [...byCategory.values()].sort((a, b) => b.valuePaise - a.valuePaise),
  };
}
