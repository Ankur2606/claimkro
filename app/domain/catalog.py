"""Kirana SKU master used by the demo, the seed ledger and the eval set.

One package drawn in a shelf photo is one carton, because that is what a
shopkeeper actually stacks and what a sum insured has to cover. Two SKUs share
a near-identical carton colour on purpose (COKE-750 and THUMS-750): a
colour-only detector cannot tell them apart, which is what the eval set
measures and what a text-reading model fixes.
"""

CATALOG = [
    # code,        name,                     brand,        pack,     unit,  mrp,   cost,   rgb,      size, category,   per carton
    ("PARLEG-80",  "Parle-G Biscuit 80g",    "Parle",      "80 g",   "pcs", 1000,  880,   "#8C0707", "S", "biscuits",  24),
    ("BRIT-GD",    "Good Day Cashew 100g",   "Britannia",  "100 g",  "pcs", 3000,  2620,  "#F97070", "S", "biscuits",  24),
    ("LAYS-52",    "Lay's Magic Masala 52g", "Lay's",      "52 g",   "pcs", 2000,  1700,  "#F28B24", "S", "snacks",    30),
    ("KURK-90",    "Kurkure Masala Munch",   "Kurkure",    "90 g",   "pcs", 2000,  1720,  "#F2F224", "S", "snacks",    30),
    ("MAGGI-70",   "Maggi 2-Min Noodles",    "Nestle",     "70 g",   "pcs", 1400,  1200,  "#8C8C07", "S", "instant",   48),
    ("COKE-750",   "Coca-Cola 750ml",        "Coca-Cola",  "750 ml", "pcs", 4000,  3450,  "#D6001C", "L", "beverages", 12),
    ("THUMS-750",  "Thums Up 750ml",         "Thums Up",   "750 ml", "pcs", 4000,  3420,  "#C8102E", "L", "beverages", 12),
    ("PEPSI-750",  "Pepsi 750ml",            "Pepsi",      "750 ml", "pcs", 4000,  3380,  "#F9F970", "L", "beverages", 12),
    ("SPRITE-750", "Sprite 750ml",           "Sprite",     "750 ml", "pcs", 4000,  3380,  "#8BF224", "L", "beverages", 12),
    ("AMUL-BTR",   "Amul Butter 500g",       "Amul",       "500 g",  "pcs", 28500, 26400, "#24F224", "M", "dairy",     24),
    ("TATA-SLT",   "Tata Salt 1kg",          "Tata",       "1 kg",   "pcs", 2800,  2450,  "#078C07", "M", "staples",   24),
    ("AASH-ATTA",  "Aashirvaad Atta 5kg",    "Aashirvaad", "5 kg",   "bag", 27500, 25100, "#70F970", "L", "staples",    4),
    ("FORT-OIL",   "Fortune Sunflower 1L",   "Fortune",    "1 L",    "pcs", 16500, 15200, "#24F28B", "M", "staples",   12),
    ("TOOR-DAL",   "Toor Dal 1kg loose",     "Local",      "1 kg",   "kg",  16000, 14200, "#24F2F2", "M", "staples",   20),
    ("SUGAR-1K",   "Sugar 1kg loose",        "Local",      "1 kg",   "kg",  4800,  4300,  "#078C8C", "M", "staples",   20),
    ("REDLBL-500", "Red Label Tea 500g",     "Brooke Bond", "500 g", "pcs", 27000, 24800, "#70F9F9", "M", "beverages", 24),
    ("COLG-200",   "Colgate Strong Teeth",   "Colgate",    "200 g",  "pcs", 11500, 10200, "#248BF2", "M", "personal",  24),
    ("LIFE-125",   "Lifebuoy Soap 125g",     "Lifebuoy",   "125 g",  "pcs", 4500,  3900,  "#2424F2", "S", "personal",  48),
    ("SURF-1K",    "Surf Excel 1kg",         "Surf Excel", "1 kg",   "pcs", 22000, 20200, "#07078C", "M", "home",      12),
    ("VIM-BAR",    "Vim Dishwash Bar 300g",  "Vim",        "300 g",  "pcs", 3000,  2650,  "#7070F9", "S", "home",      30),
]

SIZE_CLASSES = ("S", "M", "L")


def rows():
    out = []
    for code, name, brand, pack, unit, mrp, cost, rgb, size, cat, per_carton in CATALOG:
        out.append(dict(code=code, name=name, brand=brand, pack=pack, unit=unit,
                        mrp_paise=mrp, cost_paise=cost, label_rgb=rgb,
                        size_class=size, category=cat, units_per_carton=per_carton,
                        carton_cost_paise=cost * per_carton,
                        carton_mrp_paise=mrp * per_carton))
    return out
