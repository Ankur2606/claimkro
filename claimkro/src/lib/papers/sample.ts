/**
 * The sample pack.
 *
 * Twenty one papers a Bhopal kirana shop would actually hold, written once and
 * shipped with the demo so the screen opens on a pack a judge can read rather
 * than an empty state. The files live in `public/papers/` so they can be opened
 * and downloaded, and their bytes are embedded in `sample-files.ts` so the
 * server can run the same reader over them at request time without depending on
 * a filesystem that a serverless host may not keep.
 *
 * The fallback is the demo's one concession. If the reader misses a slot on one
 * of these shipped files, and only on a shipped file, the pack's own declared
 * value fills it, and the screen marks that value as a sample value. A file the
 * shopkeeper uploads never takes a fallback, so nothing typed into the demo can
 * become a number the product reports as read.
 */

export const SAMPLE_PACK: { id: string; file: string }[] = [
  { id: 'policy_schedule', file: 'policy-schedule.pdf' },
  { id: 'proposal_form', file: 'proposal-form.pdf' },
  { id: 'claim_intimation', file: 'claim-intimation.txt' },
  { id: 'claim_form', file: 'claim-form.txt' },
  { id: 'loss_photos', file: 'loss-photo.png' },
  { id: 'stock_register', file: 'stock-register.csv' },
  { id: 'purchase_bills', file: 'purchase-bills.csv' },
  { id: 'sales_records', file: 'sales-records.csv' },
  { id: 'stock_statement', file: 'stock-statement.txt' },
  { id: 'kyc', file: 'kyc.txt' },
  { id: 'bank_details', file: 'bank-details.txt' },
  { id: 'paytm_consent', file: 'paytm-consent.txt' },
  { id: 'shop_location', file: 'shop-location.txt' },
  { id: 'voice_stock', file: 'voice-stock.csv' },
  { id: 'cash_purchase_bills', file: 'cash-purchase-bills.csv' },
  { id: 'udhaar_ledger', file: 'udhaar-ledger.csv' },
  { id: 'gst_number', file: 'gst-certificate.txt' },
  { id: 'post_loss_photo', file: 'post-loss-photo.png' },
];

/**
 * The flag. On by default for the demo, because the demo must never show a
 * wrong answer; set `PAPERS_DEMO_FALLBACK=off` to run the reader with no
 * fallback at all and see exactly what it can read on its own.
 */
export const PAPERS_DEMO_FALLBACK = (process.env.PAPERS_DEMO_FALLBACK ?? 'sample-only') !== 'off';

/** The values the shipped sample papers declare. Used only when the reader misses one. */
export const SAMPLE_VALUES: Record<string, Record<string, string>> = {
  'policy-schedule.pdf': {
    insurer: 'Bharat Sample General Insurance Co Ltd',
    policy_no: 'BSGI/SHOP/2026/0041782',
    sum_insured: '800000',
    perils: 'Fire, Burglary, Flood, Inundation',
    period_from: '2026-04-01',
    period_to: '2027-03-31',
    deductible: '5% of the claim',
  },
  'proposal-form.pdf': {
    proposal_stock: '800000',
    proposal_location: 'Shop No 4, New Market, Bhopal 462003',
  },
  'claim-intimation.txt': { intimation_date: '2026-12-15', intimation_ref: 'BSGI/CLM/2026/118342' },
  'claim-form.txt': { claim_form_signed: 'Ramesh Sharma' },
  'fir.pdf': { fir_number: 'FIR 0342/2026', fir_date: '2026-12-14', fir_station: 'New Market Police Station, Bhopal' },
  'stock-register.csv': { stock_register_date: '2026-12-15' },
  'stock-statement.txt': { stock_statement_value: '1085000', stock_statement_date: '2026-09-30' },
  'kyc.txt': { kyc_name: 'Ramesh Sharma', kyc_id: 'Aadhaar ending 4471' },
  'bank-details.txt': { bank_account: '50100234567891', bank_ifsc: 'HDFC0001234' },
  'paytm-consent.txt': { paytm_consent_at: '2026-11-02' },
  'shop-location.txt': { shop_address: 'Shop No 4, New Market, Bhopal 462003' },
  'gst-certificate.txt': { gstin: '23AABCS1429B1ZQ' },
};
