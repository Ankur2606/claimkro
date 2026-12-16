"""Kirana SKU master used by the demo, the seed ledger and the eval set.

One package drawn in a shelf photo is one carton, because that is what a
shopkeeper actually stacks and what a sum insured has to cover. Two SKUs share
a near-identical carton colour on purpose (COKE-750 and THUMS-750): a
colour-only detector cannot tell them apart, which is what the eval set
measures and what a text-reading model fixes.
"""

CATALOG = [
    # code, name, brand, pack, unit, mrp, cost, rgb, size, category, per carton
    # A loose goods shop: the pack shape and the colour family are the identity
    # of the item, because there is no brand name to read at this size.
    ("RICE-SELA", "Sela Rice 1kg loose", "Local", "1 kg", "kg", 5600, 5200, "#F2F0E4", "M", "grain", 20),
    ("RICE-BAS", "Basmati Rice 1kg loose", "Local", "1 kg", "kg", 11000, 9500, "#EDE6D2", "M", "grain", 20),
    ("WHEAT-1K", "Gehu 1kg loose", "Local", "1 kg", "kg", 3600, 3200, "#C9A96A", "M", "grain", 20),
    ("TOOR-DAL", "Toor Dal 1kg loose", "Local", "1 kg", "kg", 16000, 14200, "#D9A93A", "M", "pulse", 20),
    ("MASOOR-DAL", "Masoor Dal 1kg loose", "Local", "1 kg", "kg", 11000, 9800, "#D05C2E", "M", "pulse", 20),
    ("CHANA-DAL", "Chana Dal 1kg loose", "Local", "1 kg", "kg", 10000, 8800, "#E0B84A", "M", "pulse", 20),
    ("KABULI-CHANA", "Kabuli Chana 1kg loose", "Local", "1 kg", "kg", 12000, 10500, "#E3D6B4", "M", "pulse", 20),
    ("MOONG-DAL", "Moong Dal 1kg loose", "Local", "1 kg", "kg", 13200, 11800, "#D6D890", "M", "pulse", 20),
    ("MOONG-WHOLE", "Sabut Moong 1kg loose", "Local", "1 kg", "kg", 12600, 11200, "#B0AB56", "M", "pulse", 20),
    ("RAJMA-RED", "Rajma 1kg loose", "Local", "1 kg", "kg", 16000, 14500, "#6A2A33", "M", "pulse", 20),
    ("RAJMA-CHITRA", "Chitra Rajma 1kg loose", "Local", "1 kg", "kg", 15200, 13800, "#EDE8DC", "M", "pulse", 20),
    ("SUGAR-1K", "Sugar 1kg loose", "Local", "1 kg", "kg", 4800, 4300, "#F5F3EC", "M", "grain", 20),
    ("ATTA-5K", "Atta 5kg", "Local", "5 kg", "bag", 22500, 21000, "#DEDACE", "L", "grain", 4),
    ("SOOJI-1K", "Sooji 1kg loose", "Local", "1 kg", "kg", 5200, 4800, "#EAD9A6", "M", "grain", 20),
    ("POHA-1K", "Poha 1kg loose", "Local", "1 kg", "kg", 6000, 5500, "#EFE7D2", "M", "grain", 20),
    ("BESAN-1K", "Besan 1kg loose", "Local", "1 kg", "kg", 10400, 9200, "#E3C24E", "M", "grain", 20),
    ("JAGGERY-1K", "Gud 1kg", "Local", "1 kg", "kg", 6600, 5800, "#8A5A2B", "M", "grain", 20),
    ("MISHRI-500", "Mishri 500g", "Local", "500 g", "pcs", 5200, 4500, "#C6B77C", "S", "grain", 24),
    ("PEANUT-1K", "Moongphali 1kg loose", "Local", "1 kg", "kg", 12200, 11000, "#B47A52", "M", "pulse", 20),
    ("OIL-SUN-1L", "Sunflower Oil 1L", "Local", "1 L", "pcs", 16500, 15200, "#E6D26A", "M", "oil", 12),
    ("OIL-MUST-1L", "Mustard Oil 1L", "Local", "1 L", "pcs", 18200, 16800, "#D9A32B", "M", "oil", 12),
    ("PICKLE-MIX-500", "Mixed Pickle 500g", "Local", "500 g", "pcs", 9500, 8500, "#A6402A", "M", "pickle", 12),
    ("PICKLE-LEMON-500", "Lemon Pickle 500g", "Local", "500 g", "pcs", 9200, 8200, "#D8A93A", "M", "pickle", 12),
    ("SOAP-WASH", "Washing Soap 250g", "Local", "250 g", "pcs", 3000, 2500, "#ECEBE9", "S", "home", 48),
    ("SOAP-DET", "Detergent Bar 250g", "Local", "250 g", "pcs", 3400, 2800, "#C56D61", "S", "home", 48),
    ("SOAP-BATH", "Bath Soap 100g", "Local", "100 g", "pcs", 3800, 3200, "#DFBC5B", "S", "personal", 48),
    ("SALT-1K", "Iodised Salt 1kg", "Local", "1 kg", "pcs", 2600, 2200, "#EDEDED", "M", "grain", 24),
    ("BISCUIT-GLUCOSE", "Glucose Biscuit 100g", "Local", "100 g", "pcs", 1200, 1000, "#C2A987", "S", "snacks", 24),
    ("BISCUIT-CREAM", "Cream Biscuit 100g", "Local", "100 g", "pcs", 1400, 1200, "#ECCB97", "S", "snacks", 24),
    ("COOKIE-CHOC", "Chocolate Cookie 100g", "Local", "100 g", "pcs", 2800, 2500, "#5D443B", "S", "snacks", 24),
    ("NAMKEEN-40", "Namkeen Mixture 40g", "Local", "40 g", "pcs", 1200, 1000, "#F1A340", "S", "snacks", 30),
    ("TEA-LOOSE-250", "Loose Tea 250g", "Local", "250 g", "pcs", 10000, 9000, "#B17A47", "S", "beverages", 24),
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
