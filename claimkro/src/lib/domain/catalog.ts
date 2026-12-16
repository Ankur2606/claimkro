/**
 * The shop's own stock list: what Sharma Kirana actually sells, at what pack,
 * in what colour, at what cost.
 *
 * This is a loose goods shop. Most of what stands on those shelves is grain and
 * pulse tied up in a polythene bag, or an unbranded soap, and there is no brand
 * name to read off it at the size a phone frame arrives in. So the colour family
 * and the pack shape are not a proxy for a name, they are the identity of the
 * item: a deep red bag next to a cream one is rajma next to chitra rajma.
 *
 * The colours below were set from the five sample photographs, so the shelf in
 * the picture and the catalogue describe the same shop. Unit cost is what the
 * shop pays, per selling unit, and the register is valued at that, never at
 * retail.
 */
export type PackForm = 'bag' | 'bottle' | 'pouch' | 'carton' | 'bar' | 'jar' | 'tin';

export type Sku = {
  code: string;
  name: string;
  brand: string;
  pack: string;
  unit: string;
  mrpPaise: number;
  costPaise: number;
  labelRgb: string;
  sizeClass: 'S' | 'M' | 'L';
  category: string;
  unitsPerCarton: number;
  form: PackForm;
};

type Row = {
  code: string;
  name: string;
  pack: string;
  unit: string;
  mrp: number;
  cost: number;
  rgb: string;
  size: 'S' | 'M' | 'L';
  category: string;
  perCarton: number;
  form: PackForm;
  brand?: string;
};

const ROWS: Row[] = [
  // Grain and pulse, sold loose in a tied bag
  { code: 'RICE-SELA', name: 'Sela Rice 1kg loose', pack: '1 kg', unit: 'kg', mrp: 5600, cost: 5200, rgb: '#F2F0E4', size: 'M', category: 'grain', perCarton: 20, form: 'bag' },
  { code: 'RICE-BAS', name: 'Basmati Rice 1kg loose', pack: '1 kg', unit: 'kg', mrp: 11000, cost: 9500, rgb: '#EDE6D2', size: 'M', category: 'grain', perCarton: 20, form: 'bag' },
  { code: 'WHEAT-1K', name: 'Gehu 1kg loose', pack: '1 kg', unit: 'kg', mrp: 3600, cost: 3200, rgb: '#C9A96A', size: 'M', category: 'grain', perCarton: 20, form: 'bag' },
  { code: 'TOOR-DAL', name: 'Toor Dal 1kg loose', pack: '1 kg', unit: 'kg', mrp: 16000, cost: 14200, rgb: '#D9A93A', size: 'M', category: 'pulse', perCarton: 20, form: 'bag' },
  { code: 'MASOOR-DAL', name: 'Masoor Dal 1kg loose', pack: '1 kg', unit: 'kg', mrp: 11000, cost: 9800, rgb: '#D05C2E', size: 'M', category: 'pulse', perCarton: 20, form: 'bag' },
  { code: 'CHANA-DAL', name: 'Chana Dal 1kg loose', pack: '1 kg', unit: 'kg', mrp: 10000, cost: 8800, rgb: '#E0B84A', size: 'M', category: 'pulse', perCarton: 20, form: 'bag' },
  { code: 'KABULI-CHANA', name: 'Kabuli Chana 1kg loose', pack: '1 kg', unit: 'kg', mrp: 12000, cost: 10500, rgb: '#E3D6B4', size: 'M', category: 'pulse', perCarton: 20, form: 'bag' },
  { code: 'MOONG-DAL', name: 'Moong Dal 1kg loose', pack: '1 kg', unit: 'kg', mrp: 13200, cost: 11800, rgb: '#D6D890', size: 'M', category: 'pulse', perCarton: 20, form: 'bag' },
  { code: 'MOONG-WHOLE', name: 'Sabut Moong 1kg loose', pack: '1 kg', unit: 'kg', mrp: 12600, cost: 11200, rgb: '#B0AB56', size: 'M', category: 'pulse', perCarton: 20, form: 'bag' },
  { code: 'RAJMA-RED', name: 'Rajma 1kg loose', pack: '1 kg', unit: 'kg', mrp: 16000, cost: 14500, rgb: '#6A2A33', size: 'M', category: 'pulse', perCarton: 20, form: 'bag' },
  { code: 'RAJMA-CHITRA', name: 'Chitra Rajma 1kg loose', pack: '1 kg', unit: 'kg', mrp: 15200, cost: 13800, rgb: '#EDE8DC', size: 'M', category: 'pulse', perCarton: 20, form: 'bag' },

  // Flour, sugar and the things that go with them
  { code: 'SUGAR-1K', name: 'Sugar 1kg loose', pack: '1 kg', unit: 'kg', mrp: 4800, cost: 4300, rgb: '#F5F3EC', size: 'M', category: 'grain', perCarton: 20, form: 'bag' },
  { code: 'ATTA-5K', name: 'Atta 5kg', pack: '5 kg', unit: 'bag', mrp: 22500, cost: 21000, rgb: '#DEDACE', size: 'L', category: 'grain', perCarton: 4, form: 'bag' },
  { code: 'SOOJI-1K', name: 'Sooji 1kg loose', pack: '1 kg', unit: 'kg', mrp: 5200, cost: 4800, rgb: '#EAD9A6', size: 'M', category: 'grain', perCarton: 20, form: 'bag' },
  { code: 'POHA-1K', name: 'Poha 1kg loose', pack: '1 kg', unit: 'kg', mrp: 6000, cost: 5500, rgb: '#EFE7D2', size: 'M', category: 'grain', perCarton: 20, form: 'bag' },
  { code: 'BESAN-1K', name: 'Besan 1kg loose', pack: '1 kg', unit: 'kg', mrp: 10400, cost: 9200, rgb: '#E3C24E', size: 'M', category: 'grain', perCarton: 20, form: 'bag' },
  { code: 'JAGGERY-1K', name: 'Gud 1kg', pack: '1 kg', unit: 'kg', mrp: 6600, cost: 5800, rgb: '#8A5A2B', size: 'M', category: 'grain', perCarton: 20, form: 'bag' },
  { code: 'MISHRI-500', name: 'Mishri 500g', pack: '500 g', unit: 'pcs', mrp: 5200, cost: 4500, rgb: '#C6B77C', size: 'S', category: 'grain', perCarton: 24, form: 'bag' },
  { code: 'PEANUT-1K', name: 'Moongphali 1kg loose', pack: '1 kg', unit: 'kg', mrp: 12200, cost: 11000, rgb: '#B47A52', size: 'M', category: 'pulse', perCarton: 20, form: 'bag' },

  // Oil in bottles, pickle in jars
  { code: 'OIL-SUN-1L', name: 'Sunflower Oil 1L', pack: '1 L', unit: 'pcs', mrp: 16500, cost: 15200, rgb: '#E6D26A', size: 'M', category: 'oil', perCarton: 12, form: 'bottle' },
  { code: 'OIL-MUST-1L', name: 'Mustard Oil 1L', pack: '1 L', unit: 'pcs', mrp: 18200, cost: 16800, rgb: '#D9A32B', size: 'M', category: 'oil', perCarton: 12, form: 'bottle' },
  { code: 'PICKLE-MIX-500', name: 'Mixed Pickle 500g', pack: '500 g', unit: 'pcs', mrp: 9500, cost: 8500, rgb: '#A6402A', size: 'M', category: 'pickle', perCarton: 12, form: 'jar' },
  { code: 'PICKLE-LEMON-500', name: 'Lemon Pickle 500g', pack: '500 g', unit: 'pcs', mrp: 9200, cost: 8200, rgb: '#D8A93A', size: 'M', category: 'pickle', perCarton: 12, form: 'jar' },

  // Unbranded soap, sold in stacks
  { code: 'SOAP-WASH', name: 'Washing Soap 250g', pack: '250 g', unit: 'pcs', mrp: 3000, cost: 2500, rgb: '#ECEBE9', size: 'S', category: 'home', perCarton: 48, form: 'bar' },
  { code: 'SOAP-DET', name: 'Detergent Bar 250g', pack: '250 g', unit: 'pcs', mrp: 3400, cost: 2800, rgb: '#C56D61', size: 'S', category: 'home', perCarton: 48, form: 'bar' },
  { code: 'SOAP-BATH', name: 'Bath Soap 100g', pack: '100 g', unit: 'pcs', mrp: 3800, cost: 3200, rgb: '#DFBC5B', size: 'S', category: 'personal', perCarton: 48, form: 'bar' },

  // The small packaged things on the counter shelf
  { code: 'SALT-1K', name: 'Iodised Salt 1kg', pack: '1 kg', unit: 'pcs', mrp: 2600, cost: 2200, rgb: '#EDEDED', size: 'M', category: 'grain', perCarton: 24, form: 'pouch' },
  { code: 'BISCUIT-GLUCOSE', name: 'Glucose Biscuit 100g', pack: '100 g', unit: 'pcs', mrp: 1200, cost: 1000, rgb: '#C2A987', size: 'S', category: 'snacks', perCarton: 24, form: 'carton' },
  { code: 'BISCUIT-CREAM', name: 'Cream Biscuit 100g', pack: '100 g', unit: 'pcs', mrp: 1400, cost: 1200, rgb: '#ECCB97', size: 'S', category: 'snacks', perCarton: 24, form: 'carton' },
  { code: 'COOKIE-CHOC', name: 'Chocolate Cookie 100g', pack: '100 g', unit: 'pcs', mrp: 2800, cost: 2500, rgb: '#5D443B', size: 'S', category: 'snacks', perCarton: 24, form: 'carton' },
  { code: 'NAMKEEN-40', name: 'Namkeen Mixture 40g', pack: '40 g', unit: 'pcs', mrp: 1200, cost: 1000, rgb: '#F1A340', size: 'S', category: 'snacks', perCarton: 30, form: 'pouch' },
  { code: 'TEA-LOOSE-250', name: 'Loose Tea 250g', pack: '250 g', unit: 'pcs', mrp: 10000, cost: 9000, rgb: '#B17A47', size: 'S', category: 'beverages', perCarton: 24, form: 'pouch' },
];

export const CATALOG: Sku[] = ROWS.map((r) => ({
  code: r.code,
  name: r.name,
  brand: r.brand ?? 'Local',
  pack: r.pack,
  unit: r.unit,
  mrpPaise: r.mrp,
  costPaise: r.cost,
  labelRgb: r.rgb,
  sizeClass: r.size,
  category: r.category,
  unitsPerCarton: r.perCarton,
  form: r.form,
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
