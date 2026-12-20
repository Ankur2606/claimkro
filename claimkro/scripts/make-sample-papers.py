#!/usr/bin/env python3
"""
Writes the sample papers the demo ships, and embeds their bytes for the server.

Run from the claimkro app directory:  python3 scripts/make-sample-papers.py

Every paper is a real file: the PDFs are PDFs with a text layer, the CSVs are
CSVs, the photographs are PNGs. The reader in src/lib/papers/extract.ts reads
them the same way it reads an upload, so the demo's first paint is the harness
running, not a set of typed in values.
"""

import base64
import json
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "public", "papers")
OUT = os.path.join(ROOT, "src", "lib", "papers", "sample-files.ts")

SHOP = "Sharma Kirana Store"
ADDRESS = "Shop No 4, New Market, Bhopal 462003"
INSURER = "Bharat Sample General Insurance Co Ltd"
POLICY = "BSGI/SHOP/2026/0041782"
# the run the demo is serving today, so the papers and the register agree
with open(os.path.join(ROOT, "src", "data", "run-five-bays.json"), encoding="utf-8") as fh:
    RUN = json.load(fh)
SUM_INSURED = int(RUN["valuation"]["statedSumInsuredPaise"] / 100)
REGISTER_TOTAL = int(RUN["valuation"]["registerValuePaise"] / 100)
PURCHASE_TOTAL = int(round(REGISTER_TOTAL * 3.1))
SALES_TOTAL = int(round(REGISTER_TOTAL * 1.5))
CASH_TOTAL = int(round(REGISTER_TOTAL * 0.26))
UDHAAR_TOTAL = int(round(REGISTER_TOTAL * 0.22))
STATEMENT_TOTAL = int(round(REGISTER_TOTAL * 0.95))


def scaled(items, total):
    """Keep the shape of a table and make its amounts add up to the total exactly."""
    weights = sum(w for _, _, w in items)
    out = [(name, qty, int(round(w * total / weights))) for name, qty, w in items]
    name, qty, amount = out[-1]
    out[-1] = (name, qty, amount + (total - sum(a for _, _, a in out)))
    return out


def pdf_bytes(lines, title):
    """A minimal PDF with a real text layer, one page."""
    def esc(s):
        return s.replace("\\", r"\\").replace("(", r"\(").replace(")", r"\)")

    content = ["BT", "/F1 11 Tf", "50 800 Td", "15 TL"]
    for line in lines:
        content.append("(%s) Tj T*" % esc(line))
    content.append("ET")
    stream = "\n".join(content).encode("latin-1")

    objs = []
    objs.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    objs.append(b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>")
    objs.append(
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
        b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>"
    )
    objs.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
    objs.append(b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream")

    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for i, body in enumerate(objs, start=1):
        offsets.append(len(out))
        out += ("%d 0 obj\n" % i).encode() + body + b"\nendobj\n"
    xref_at = len(out)
    out += ("xref\n0 %d\n" % (len(objs) + 1)).encode()
    out += b"0000000000 65535 f \n"
    for off in offsets:
        out += ("%010d 00000 n \n" % off).encode()
    out += ("trailer\n<< /Size %d /Root 1 0 R /Info << /Title (%s) >> >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, esc(title), xref_at)).encode()
    return bytes(out)


def png_bytes(width, height, painter):
    """A PNG written straight from stdlib: painter(x, y) returns (r, g, b)."""
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        for x in range(width):
            r, g, b = painter(x, y)
            raw += bytes((r, g, b))

    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )


def loss_photo():
    """A dark storeroom frame with a scorched band: stands in for a damage photo."""
    w, h = 360, 480

    def paint(x, y):
        base = 26 + (y * 30) // h
        r, g, b = base, base - 4, base - 8
        if 120 < y < 300 and 40 < x < 320:
            # the damaged shelf: charred, uneven
            n = ((x * 7 + y * 13) % 23) - 11
            r, g, b = 58 + n, 40 + n, 32 + n
        if 300 <= y < 320:
            r, g, b = 12, 10, 9
        if 380 < y < 400:
            r, g, b = 40, 34, 28
        return (max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b)))

    return png_bytes(w, h, paint)


def shelf_scan():
    """Three shelf rows of coloured packs, which is what a sweep photograph looks like."""
    w, h = 360, 480
    packs = [(220, 60, 60), (60, 140, 200), (230, 190, 70), (90, 170, 110), (200, 110, 190)]

    def paint(x, y):
        for row, top in enumerate((90, 210, 330)):
            if top <= y < top + 70:
                band = (x // 34) % len(packs)
                if 14 < x % 34 < 30:
                    r, g, b = packs[(band + row) % len(packs)]
                    shade = 1.0 - (y - top) / 160.0
                    return (int(r * shade), int(g * shade), int(b * shade))
                return (44, 40, 36)
            if top + 70 <= y < top + 78:
                return (120, 110, 98)
        base = 34 + (y * 20) // h
        return (base, base - 3, base - 6)

    return png_bytes(w, h, paint)


def write(name, data):
    path = os.path.join(PUB, name)
    with open(path, "wb") as fh:
        fh.write(data if isinstance(data, bytes) else data.encode("utf-8"))
    print("wrote", name, len(data), "bytes")


def main():
    os.makedirs(PUB, exist_ok=True)

    write(
        "policy-schedule.pdf",
        pdf_bytes(
            [
                INSURER,
                "Shopkeepers Standard Fire and Burglary Policy",
                "",
                "Policy number: %s" % POLICY,
                "Policy holder: %s" % SHOP,
                "Insurer: %s" % INSURER,
                "Risk location: %s" % ADDRESS,
                "Sum insured: Rs %s" % format(SUM_INSURED, ","),
                "Perils covered: Fire, Burglary, Flood, Inundation",
                "Policy period: 2026-04-01 to 2027-03-31",
                "Deductible: 5% of the claim",
                "Basis of valuation: market value of stock at the time of loss",
                "",
                "Cover note",
                "The sum insured stated above is the most this policy will pay for",
                "any one loss. Where the value at risk at the time of loss is more",
                "than the sum insured, the average clause applies and the loss is",
                "paid in the same proportion.",
                "",
                "Issued at Bhopal on 28 March 2026.",
                "Authorised signatory, %s" % INSURER,
            ],
            "Policy schedule",
        ),
    )

    write(
        "proposal-form.pdf",
        pdf_bytes(
            [
                "PROPOSAL FORM, SHOPKEEPERS STANDARD POLICY",
                "Insurer: %s" % INSURER,
                "",
                "Name of proposer: %s" % SHOP,
                "Risk location: %s" % ADDRESS,
                "Declared stock value: Rs %s" % format(SUM_INSURED, ","),
                "Declared turnover, last 12 months: Rs 52,40,000",
                "Business: kirana and general provisions",
                "GSTIN: 23AABCS1429B1ZQ",
                "Policy period sought: 2026-04-01 to 2027-03-31",
                "Sum insured sought: Rs %s" % format(SUM_INSURED, ","),
                "",
                "Declaration",
                "The stock value declared above is the value of stock held at the",
                "risk location as on the date of this proposal. The proposer agrees",
                "to declare any material change in the risk.",
                "",
                "Signed by the proposer on 26 March 2026.",
            ],
            "Proposal form",
        ),
    )

    write(
        "claim-intimation.txt",
        "\n".join(
            [
                "CLAIM INTIMATION, %s" % INSURER,
                "Policy number: %s" % POLICY,
                "Claimant: %s" % SHOP,
                "Intimation date: 2026-12-15",
                "Intimation reference: BSGI/CLM/2026/118342",
                "Date of loss: 2026-12-14",
                "Loss type: Burglary",
                "Loss at: %s" % ADDRESS,
                "Reported by: Ramesh Sharma, proprietor",
                "",
                "The shop was broken into on the night of 14 December 2026 and stock",
                "was taken from the storeroom. The FIR is enclosed with the claim form.",
            ]
        )
        + "\n",
    )

    write(
        "claim-form.txt",
        "\n".join(
            [
                "CLAIM FORM, STOCK LOSS",
                "Insurer: %s" % INSURER,
                "Policy number: %s" % POLICY,
                "Claimant: %s" % SHOP,
                "Date of loss: 2026-12-14",
                "Loss type: Burglary",
                "Signed by: Ramesh Sharma",
                "Designation: Proprietor",
                "Signed on: 2026-12-16",
                "",
                "I declare that the particulars given above are true to the best of my",
                "knowledge and that the loss is not covered by any other policy.",
            ]
        )
        + "\n",
    )

    write(
        "fir.pdf",
        pdf_bytes(
            [
                "MADHYA PRADESH POLICE",
                "New Market Police Station, Bhopal, District Bhopal",
                "",
                "FIR number: FIR 0342/2026",
                "FIR date: 2026-12-14",
                "Police station: New Market Police Station, Bhopal",
                "Sections: 305, 331 of the Bharatiya Nyaya Sanhita",
                "Complainant: Ramesh Sharma, %s" % ADDRESS,
                "",
                "Complaint",
                "The complainant states that on the night of 14 December 2026 his shop",
                "was broken open and stock from the storeroom was removed. The lock of",
                "the shutter was found broken at 7:10 hours on 15 December 2026.",
                "Stock of grocery, packaged food and household goods was found missing",
                "from the shelves and the storeroom.",
                "",
                "Investigation handed to Sub Inspector, New Market Police Station.",
                "Copy issued to the complainant on 15 December 2026.",
            ],
            "FIR 0342/2026",
        ),
    )

    # the stock register, at cost, the way the sweep values it
    rows = [
        ("Parle G Biscuit 250g", 84, 2100),
        ("Tata Salt 1kg", 60, 1680),
        ("Aashirvaad Atta 5kg", 22, 4950),
        ("Fortune Sunflower Oil 1L", 34, 4760),
        ("Dairy Milk 50g", 120, 4800),
        ("Colgate Strong Teeth 200g", 45, 4275),
        ("Surf Excel 1kg", 26, 5720),
        ("Maggi Noodles 12 pack", 30, 4200),
        ("Amul Butter 500g", 18, 5940),
        ("Red Label Tea 500g", 24, 6240),
        ("Basmati Rice 10kg", 15, 13500),
        ("Toor Dal 5kg", 12, 8400),
    ]
    rows = scaled(rows, REGISTER_TOTAL)
    register_csv = "Item,Qty,Amount\n" + "\n".join("%s,%d,%d" % r for r in rows) + "\n"
    write("stock-register.csv", register_csv)

    bills = [
        ("Sri Balaji Distributors", 12, 186400),
        ("Bhopal Grocery Wholesale", 14, 342800),
        ("MP FMCG Supply", 11, 268500),
        ("New Market Cash and Carry", 15, 412300),
        ("Sharma Traders", 10, 154200),
        ("Bharat Snacks Agency", 12, 198700),
        ("Sagar Dairy Depot", 11, 176500),
        ("Vindhya Home Care", 9, 142900),
        ("Narmada Foods", 13, 238400),
        ("Central India Distributors", 10, 219600),
    ]
    bills = scaled(bills, PURCHASE_TOTAL)
    write(
        "purchase-bills.csv",
        "Item,Qty,Amount\n" + "\n".join("%s,%d,%d" % b for b in bills) + "\n",
    )

    sales = [
        ("Counter sales week 1", 0, 162400),
        ("Counter sales week 2", 0, 171800),
        ("Counter sales week 3", 0, 158900),
        ("Counter sales week 4", 0, 164300),
        ("UPI and Soundbox week 1", 0, 128700),
        ("UPI and Soundbox week 2", 0, 134500),
        ("UPI and Soundbox week 3", 0, 121600),
        ("UPI and Soundbox week 4", 0, 139900),
    ]
    sales = scaled(sales, SALES_TOTAL)
    write("sales-records.csv", "Item,Qty,Amount\n" + "\n".join("%s,%d,%d" % s for s in sales) + "\n")

    cash = scaled(
        [
            ("Cash bill mandi vegetables 03 Nov 2026", 0, 8400),
            ("Cash bill local snacks supplier 18 Nov 2026", 0, 12600),
            ("Cash bill stationery and wrap 27 Nov 2026", 0, 6300),
            ("Cash bill mandi vegetables 06 Dec 2026", 0, 9100),
            ("Cash bill loose pulses 11 Dec 2026", 0, 15400),
        ],
        CASH_TOTAL,
    )
    write("cash-purchase-bills.csv", "Item,Qty,Amount\n" + "\n".join("%s,%d,%d" % r for r in cash) + "\n")

    udhaar = scaled(
        [
            ("Ramesh Yadav khata 02 Nov 2026", 0, 4200),
            ("Sunita Devi khata 09 Nov 2026", 0, 3800),
            ("Imran Khan khata 16 Nov 2026", 0, 6100),
            ("Mohan Lal khata 23 Nov 2026", 0, 2900),
            ("Ramesh Yadav khata 30 Nov 2026", 0, 5400),
            ("Sunita Devi khata 07 Dec 2026", 0, 4600),
        ],
        UDHAAR_TOTAL,
    )
    write("udhaar-ledger.csv", "Item,Qty,Amount\n" + "\n".join("%s,%d,%d" % r for r in udhaar) + "\n")

    write(
        "voice-stock.csv",
        "Item,Qty,Amount\n"
        "Parle G biscuit, bought two packs,0,52\n"
        "Dairy Milk, sold three,0,60\n"
        "Tata Salt, bought five,0,140\n"
        "Amul Butter, sold one,0,330\n"
        "Maggi noodles, bought three packs,0,420\n"
        "Toor dal, sold two kilos,0,340\n"
        "Colgate, sold one,0,95\n"
        "Red Label tea, bought two,0,520\n"
        "Basmati rice, sold one bag,0,900\n",
    )

    write(
        "stock-statement.txt",
        "\n".join(
            [
                "STOCK STATEMENT, %s" % SHOP,
                "Statement value: %d" % STATEMENT_TOTAL,
                "Statement date: 2026-09-30",
                "Prepared for: State Bank of India, New Market branch, working capital review",
                "Basis: cost price of stock held at the shop on 30 September 2026",
                "",
                "This statement was filed with the bank and with the GST return for the",
                "quarter ended 30 September 2026.",
            ]
        )
        + "\n",
    )

    write(
        "kyc.txt",
        "\n".join(
            [
                "KYC, PROPRIETOR",
                "Name: Ramesh Sharma",
                "ID: Aadhaar ending 4471",
                "Address: %s" % ADDRESS,
                "Verified on: 2026-11-02",
            ]
        )
        + "\n",
    )

    write(
        "bank-details.txt",
        "\n".join(
            [
                "BANK DETAILS, SETTLEMENT ACCOUNT",
                "Name: Ramesh Sharma",
                "Bank: State Bank of India, New Market branch, Bhopal",
                "Account number: 50100234567891",
                "IFSC: HDFC0001234",
                "Account type: current",
            ]
        )
        + "\n",
    )

    write(
        "paytm-consent.txt",
        "\n".join(
            [
                "PAYTM CONSENT, MERCHANT DATA",
                "Merchant: %s" % SHOP,
                "Paytm MID: PAYTM-MID-8842119",
                "Consent given: 2026-11-02",
                "Scope: supplier UPI payments, settlement credits, Soundbox sales summary",
                "",
                "The merchant has consented to ClaimKro reading supplier UPI payments as",
                "stock in and UPI or Soundbox sales as stock out, for the purpose of",
                "building the stock register and the claim evidence pack.",
            ]
        )
        + "\n",
    )

    write(
        "shop-location.txt",
        "\n".join(
            [
                "SHOP LOCATION",
                "Shop address: %s" % ADDRESS,
                "Coordinates: 23.2335, 77.4010",
                "Geofence radius: 60 metres",
                "Set on: 2026-11-02",
            ]
        )
        + "\n",
    )

    write(
        "gst-certificate.txt",
        "\n".join(
            [
                "GST REGISTRATION CERTIFICATE",
                "GSTIN: 23AABCS1429B1ZQ",
                "Legal name: Ramesh Sharma",
                "Trade name: %s" % SHOP,
                "Registration date: 2021-07-14",
                "Principal place of business: %s" % ADDRESS,
            ]
        )
        + "\n",
    )

    write("loss-photo.png", loss_photo())
    write("post-loss-photo.png", shelf_scan())

    files = sorted(os.listdir(PUB))
    lines = [
        "/**",
        " * Generated by scripts/make-sample-papers.py. Do not edit by hand.",
        " *",
        " * The sample papers, base64, so the server can run the reader over the same",
        " * bytes a judge can open from /papers/<file>.",
        " */",
        "",
        "export const SAMPLE_FILES: Record<string, string> = {",
    ]
    for name in files:
        with open(os.path.join(PUB, name), "rb") as fh:
            b64 = base64.b64encode(fh.read()).decode("ascii")
        lines.append('  %s: %s,' % (json.dumps(name), json.dumps(b64)))
    lines.append("};")
    lines.append("")
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines))
    print("wrote sample-files.ts", sum(len(l) for l in lines), "chars")


if __name__ == "__main__":
    main()
