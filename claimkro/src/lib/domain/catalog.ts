/** Kirana SKU master used by the demo, the seed ledger and the eval set. */
export type Sku = {
  code: string; name: string; brand: string; pack: string; unit: string;
  mrpPaise: number; costPaise: number; labelRgb: string; sizeClass: 'S' | 'M' | 'L';
  category: string; unitsPerCarton: number;
};

type Row = [string, string, string, string, string, number, number, string, 'S' | 'M' | 'L', string, number];

const ROWS: Row[] = [
  ['PARLEG-80', 'Parle-G Biscuit 80g', 'Parle', '80 g', 'pcs', 1000, 880, '#8C0707', 'S', 'biscuits', 24],
  ['BRIT-GD', 'Good Day Cashew 100g', 'Britannia', '100 g', 'pcs', 3000, 2620, '#F97070', 'S', 'biscuits', 24],
  ['LAYS-52', "Lay's Magic Masala 52g", "Lay's", '52 g', 'pcs', 2000, 1700, '#F28B24', 'S', 'snacks', 30],
  ['KURK-90', 'Kurkure Masala Munch', 'Kurkure', '90 g', 'pcs', 2000, 1720, '#F2F224', 'S', 'snacks', 30],
  ['MAGGI-70', 'Maggi 2-Min Noodles', 'Nestle', '70 g', 'pcs', 1400, 1200, '#8C8C07', 'S', 'instant', 48],
  ['COKE-750', 'Coca-Cola 750ml', 'Coca-Cola', '750 ml', 'pcs', 4000, 3450, '#D6001C', 'L', 'beverages', 12],
  ['THUMS-750', 'Thums Up 750ml', 'Thums Up', '750 ml', 'pcs', 4000, 3420, '#C8102E', 'L', 'beverages', 12],
  ['PEPSI-750', 'Pepsi 750ml', 'Pepsi', '750 ml', 'pcs', 4000, 3380, '#F9F970', 'L', 'beverages', 12],
  ['SPRITE-750', 'Sprite 750ml', 'Sprite', '750 ml', 'pcs', 4000, 3380, '#8BF224', 'L', 'beverages', 12],
  ['AMUL-BTR', 'Amul Butter 500g', 'Amul', '500 g', 'pcs', 28500, 26400, '#24F224', 'M', 'dairy', 24],
  ['TATA-SLT', 'Tata Salt 1kg', 'Tata', '1 kg', 'pcs', 2800, 2450, '#078C07', 'M', 'staples', 24],
  ['AASH-ATTA', 'Aashirvaad Atta 5kg', 'Aashirvaad', '5 kg', 'bag', 27500, 25100, '#70F970', 'L', 'staples', 4],
  ['FORT-OIL', 'Fortune Sunflower 1L', 'Fortune', '1 L', 'pcs', 16500, 15200, '#24F28B', 'M', 'staples', 12],
  ['TOOR-DAL', 'Toor Dal 1kg loose', 'Local', '1 kg', 'kg', 16000, 14200, '#24F2F2', 'M', 'staples', 20],
  ['SUGAR-1K', 'Sugar 1kg loose', 'Local', '1 kg', 'kg', 4800, 4300, '#078C8C', 'M', 'staples', 20],
  ['REDLBL-500', 'Red Label Tea 500g', 'Brooke Bond', '500 g', 'pcs', 27000, 24800, '#70F9F9', 'M', 'beverages', 24],
  ['COLG-200', 'Colgate Strong Teeth', 'Colgate', '200 g', 'pcs', 11500, 10200, '#248BF2', 'M', 'personal', 24],
  ['LIFE-125', 'Lifebuoy Soap 125g', 'Lifebuoy', '125 g', 'pcs', 4500, 3900, '#2424F2', 'S', 'personal', 48],
  ['SURF-1K', 'Surf Excel 1kg', 'Surf Excel', '1 kg', 'pcs', 22000, 20200, '#07078C', 'M', 'home', 12],
  ['VIM-BAR', 'Vim Dishwash Bar 300g', 'Vim', '300 g', 'pcs', 3000, 2650, '#7070F9', 'S', 'home', 30],
];

export const CATALOG: Sku[] = ROWS.map(([code, name, brand, pack, unit, mrp, cost, rgb, size, category, per]) => ({
  code, name, brand, pack, unit, mrpPaise: mrp, costPaise: cost, labelRgb: rgb,
  sizeClass: size, category, unitsPerCarton: per,
}));

export const BY_CODE: Record<string, Sku> = Object.fromEntries(CATALOG.map((s) => [s.code, s]));

/** Carton-level view: every quantity in the register is cartons, because that is what is stacked. */
export function cartonView(skus: Sku[] = CATALOG) {
  return Object.fromEntries(
    skus.map((s) => [s.code, {
      code: s.code,
      name: s.name,
      mrpPaise: s.mrpPaise * s.unitsPerCarton,
      costPaise: s.costPaise * s.unitsPerCarton,
      unitsPerCarton: s.unitsPerCarton,
    }]),
  );
}
