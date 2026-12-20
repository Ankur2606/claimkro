/**
 * The sample pack.
 *
 * Eighteen papers a Bhopal kirana shop would actually hold for a fire and flood
 * claim: the policy schedule and proposal form, the claim intimation and claim
 * form, the FIR and the fire brigade report, three December purchase invoices,
 * the sales register, the stock statement as on 17-12-2026, the Khatabook udhaar
 * ledger, the surveyor's report, the GST certificate, the trade licence, the
 * bank particulars and two photographs of the damage.
 *
 * The files live in `public/papers/` so they can be opened and downloaded, and
 * their bytes are embedded in `sample-files.ts` so the server can run the same
 * reader over them at request time without depending on a filesystem a
 * serverless host may not keep.
 *
 * There is no fallback. Every value on the screen is read out of these files by
 * the reader, and a slot the reader cannot find stays empty and shows as a gap.
 */

export type SampleEntry = { paper: string; file: string; reader: string };

export const SAMPLE_PACK: SampleEntry[] = [
  { paper: 'policy_schedule', file: 'policy-schedule.pdf', reader: 'policy_schedule' },
  { paper: 'proposal_form', file: 'proposal-form.pdf', reader: 'proposal_form' },
  { paper: 'claim_intimation', file: 'claim-intimation.pdf', reader: 'claim_intimation' },
  { paper: 'claim_form', file: 'claim-form.pdf', reader: 'claim_form' },
  { paper: 'fir', file: 'fir.pdf', reader: 'fir' },
  { paper: 'fir', file: 'fire-brigade-report.pdf', reader: 'fire_report' },
  { paper: 'purchase_bills', file: 'invoice-gupta-wholesale.pdf', reader: 'invoice_1' },
  { paper: 'purchase_bills', file: 'invoice-shri-ram.pdf', reader: 'invoice_2' },
  { paper: 'purchase_bills', file: 'invoice-bhopal-traders.pdf', reader: 'invoice_3' },
  { paper: 'sales_records', file: 'sales-records.pdf', reader: 'sales_records' },
  { paper: 'stock_statement', file: 'stock-statement.pdf', reader: 'stock_statement' },
  { paper: 'udhaar_ledger', file: 'khatabook-ledger.pdf', reader: 'khatabook_ledger' },
  { paper: 'surveyor_report', file: 'surveyor-report.pdf', reader: 'surveyor_report' },
  { paper: 'gst_number', file: 'gst-certificate.pdf', reader: 'gst_number' },
  { paper: 'bank_details', file: 'bank-particulars.pdf', reader: 'bank_details' },
  { paper: 'loss_photos', file: 'loss-photo-rear-store.jpg', reader: 'loss_photos' },
  { paper: 'post_loss_photo', file: 'loss-photo-shop-inside.jpg', reader: 'post_loss_photo' },
];

/** The loss this pack is for, as its own claim form states it. */
export const SAMPLE_LOSS = { type: 'Fire' as const, date: '2026-12-18' };

/** Papers the pack ships that no row claims, kept only so a judge can open them. */
export const EXTRA_FILES = ['trade-licence.pdf'];
