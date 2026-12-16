# The shop's stock catalogue

The rule this file exists to keep, in one paragraph.

The photographs are the evidence, the catalogue is the prior, and the prior is
corrected by the evidence and never the other way round. A reader that may only
choose from this list cannot describe a shelf that holds something the list
forgot, and a shop holds three thousand lines, so the list will always be
incomplete. The reader therefore says what it sees in its own words, with the
pack and the colour it is looking at, and this file either prices that line or
says it cannot. A line this file cannot price is a question to the merchant,
with the photograph attached. Nothing is priced by guesswork at the moment of
reading, and no cost in this file is invented: a cost that is an estimate says
so in `cost_source`.

## Schema

One object per stocked line, in `claimkro/src/data/stock-catalogue.json`.

| field | type | meaning |
| --- | --- | --- |
| `code` | string | stable id, uppercase, no spaces. Never reused for a different item. |
| `name` | string | what a shopkeeper would call it, in English, plain. |
| `brand` | string | the brand on the pack, or `Local` for loose and unbranded goods. |
| `pack` | string | the size as sold, e.g. `500 g`, `1 L`, `1 kg loose`. |
| `unit` | string | `pcs`, `kg`, `bag`, `strip`, `bottle`. What one of them is. |
| `form` | string | one of `bag`, `bottle`, `pouch`, `carton`, `bar`, `jar`, `tin`, `sachet`, `strip`. What the reader sees. |
| `colour` | string | the dominant colour of the pack body as `#RRGGBB`. What the reader measures. |
| `colour_family` | string | the words for that colour, e.g. `deep red`, `off white`. What a person says. |
| `match_keys` | string[] | the words the reader's own name for the item is matched on, e.g. `["parle-g", "parle g", "glucose biscuit"]`. Lower case. |
| `cost_paise` | int | what the shop pays for one `unit`, in paise. The register is valued at this. |
| `mrp_paise` | int \| null | the printed MRP for one `unit`, or null when the pack carries none. |
| `cost_source` | string | `mrp_derived`, `supplier_invoice`, or `estimate`. An `estimate` is labelled as one wherever the cost is shown. |
| `units_per_carton` | int | how many `unit`s a carton holds, for the carton view. |

## How a line is priced

The reader reports a name, a form, a colour and a count. Pricing tries, in order:
`match_keys` against the reader's name; then the same `form` with the nearest
`colour`; then nothing. Nothing means a question to the merchant, never a price
and never a silent drop. A group of packs that lands on one catalogue line is
added up into one register line, and the same question asked down a shelf is
asked once.

## Why this is a data file and not code

The catalogue is the merchant's own record of what they stock, so it has to be
readable, correctable and reviewable by a shopkeeper's accountant, and it has to
survive a change of reader. The code that uses it lives in
`src/lib/harness/placements.ts` and `src/lib/harness/register.ts`.
