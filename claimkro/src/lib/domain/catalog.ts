/**
 * The shop's stock catalogue, loaded from the data file.
 *
 * The data lives in src/data/stock-catalogue.json so a shopkeeper's accountant
 * can read it and correct it, and so a change of reader does not mean a change
 * of stock list. The rule it keeps is written in docs/stock-catalogue.md: the
 * photographs are the evidence, this file is the prior, and the prior is
 * corrected by the evidence and never the other way round.
 *
 * This file only gives the data a type and the helpers the rest of the app uses.
 * Nothing here decides a price.
 */
import raw from '@/data/stock-catalogue.json';

export type PackForm = 'bag' | 'bottle' | 'pouch' | 'carton' | 'bar' | 'jar' | 'tin' | 'strip';

export type Sku = {
  code: string;
  name: string;
  brand: string;
  pack: string;
  unit: string;
  mrpPaise: number;
  costPaise: number;
  labelRgb: string;
  /** The colour family the data file names, as a word a model can read. */
  colourFamily: string;
  sizeClass: 'S' | 'M' | 'L';
  category: string;
  unitsPerCarton: number;
  form: PackForm;
  /** The words the reader's own name for the item is matched on. */
  matchKeys: string[];
  /** How the cost was arrived at, so an estimate can say it is one. */
  costSource: string;
  /**
   * A sack, a bora or a tin: one bulk unit of grain or oil, not a retail pack.
   * Bulk is never matched on shape and colour, because shape and colour are
   * exactly what let a one kilo bag pass as a twenty five kilo sack.
   */
  bulk: boolean;
};

type Row = {
  code: string;
  name: string;
  brand: string;
  pack: string;
  unit: string;
  form: PackForm;
  colour: string;
  colour_family: string;
  match_keys: string[];
  cost_paise: number;
  mrp_paise: number;
  cost_source: string;
  units_per_carton: number;
  bulk?: boolean;
};

const CATEGORY: Record<PackForm, string> = {
  bag: 'staples', bottle: 'beverages', pouch: 'snacks', carton: 'snacks',
  bar: 'home', jar: 'pickle', tin: 'dairy', strip: 'personal',
};

function sizeOf(pack: string, form: PackForm): 'S' | 'M' | 'L' {
  if (form === 'strip' || form === 'bar' || form === 'pouch' || form === 'carton') return 'S';
  const kg = Number((pack.match(/([\d.]+)\s*kg/i) ?? [])[1] ?? 0);
  const ml = Number((pack.match(/([\d.]+)\s*(ml|l)/i) ?? [])[1] ?? 0);
  if (kg >= 5 || ml >= 700) return 'L';
  return 'M';
}

export const CATALOG: Sku[] = (raw as Row[]).map((r) => ({
  code: r.code,
  name: r.name,
  brand: r.brand,
  pack: r.pack,
  unit: r.unit,
  mrpPaise: r.mrp_paise,
  costPaise: r.cost_paise,
  labelRgb: r.colour,
  colourFamily: r.colour_family,
  sizeClass: sizeOf(r.pack, r.form),
  category: CATEGORY[r.form] ?? 'staples',
  unitsPerCarton: r.units_per_carton,
  form: r.form,
  matchKeys: r.match_keys.map((k) => k.toLowerCase()),
  costSource: r.cost_source,
  bulk: r.bulk === true,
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
