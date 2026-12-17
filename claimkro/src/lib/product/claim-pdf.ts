import { Pdf, money, istDate, istDateTime } from './pdf';
import type { ProductClaimView } from './types';

/**
 * The sealed claim as a printed record.
 *
 * Same data as the json, in the order a merchant or a surveyor reads it: what
 * was damaged, what it cost, what the register and the cover say, the lines
 * behind the figure, the photograph, every check with its outcome, and the
 * fingerprint the file was sealed under. It makes no claim the json does not
 * make, and it carries no map: coordinates and distances are what a surveyor
 * can put in a phone.
 */
const OUTCOME: Record<string, { badge: string; tone: 'ink' | 'muted' | 'alert' }> = {
  pass: { badge: 'Passed', tone: 'ink' },
  review: { badge: 'Needs review', tone: 'alert' },
  'not-measured': { badge: 'Not measured', tone: 'muted' },
  'not-checked': { badge: 'Not a check', tone: 'muted' },
};

const STATE: Record<string, string> = { sealed: 'Sealed', draft: 'Draft', needs_review: 'Needs review' };

export function claimPdf(input: {
  claim: ProductClaimView;
  shop: { name: string; city: string; sample: boolean };
  photos: { name: string; sha256: string; image: Buffer | null }[];
}): Buffer {
  const { claim, shop, photos } = input;
  const doc = new Pdf();
  doc.footer(`Claim file ${claim.id} · ${shop.name}`);
  const ink: [number, number, number] = [0.09, 0.12, 0.19];
  const muted: [number, number, number] = [0.36, 0.42, 0.5];
  const alert: [number, number, number] = [0.62, 0.16, 0.14];

  // Header
  doc.text('ClaimKro', { size: 15, font: 'bold' });
  doc.aside(`${shop.name} · ${shop.city}${shop.sample ? ' · Sample workspace' : ''}`, { size: 9, color: muted });
  doc.gap(2);
  doc.rule();

  doc.text('Claim file', { size: 24, font: 'bold' });
  doc.aside(STATE[claim.state] ?? claim.state, { size: 10, font: 'bold', color: claim.state === 'sealed' ? ink : alert });
  doc.gap(4);
  doc.text(`${claim.lossType} · loss dated ${istDate(`${claim.lossDate}T00:00:00+05:30`)}`, { size: 10.5, color: muted });

  doc.gap(6);
  doc.row('Claim id', claim.id, { size: 9, valueShare: 0.62 });
  doc.row('Policy', claim.summary.policyNo ?? 'Not on file', { size: 9 });
  doc.row('Created', istDateTime(claim.createdAt), { size: 9 });
  doc.row('Sealed', claim.sealedAt ? istDateTime(claim.sealedAt) : 'Not sealed', { size: 9 });

  doc.gap(4);
  doc.rule();
  doc.text('Damaged stock at cost', { size: 9, font: 'bold', color: muted });
  doc.gap(2);
  doc.text(money(claim.estimatePaise), { size: 22, font: 'bold' });
  doc.gap(2);
  doc.row('Saved register', money(claim.summary.registerPaise), { size: 10 });
  doc.row('Sum insured on the loss date', claim.summary.coverPaise === null ? 'Not on file' : money(claim.summary.coverPaise), { size: 10 });
  doc.row('Upper limit before policy terms', claim.coverCeiling === null ? 'Not calculated' : money(claim.coverCeiling), { size: 10, bold: true });
  doc.gap(4);
  doc.text('The upper limit is the lower of damaged stock at cost and the stated sum insured. It is not a payout or eligibility decision.', { size: 8.5, color: muted });

  // The lines behind the figure
  doc.gap(8);
  doc.rule();
  doc.text('Items and costs', { size: 9, font: 'bold', color: muted });
  doc.gap(2);
  doc.row('Product · count × unit cost', 'Amount', { size: 8.5, bold: true, color: muted });
  for (const line of claim.lines) {
    doc.row(`${line.name} · ${line.qty} × ${money(line.unitCostPaise)}${line.claimedQty&&line.claimedQty>line.qty?` (${line.claimedQty} claimed, ${line.claimedQty-line.qty} not on the record)`:''}${typeof line.photoDamaged==='number'?` · photo shows ${line.photoDamaged} damaged`:''}`, money(line.amountPaise), { size: 10 });
  }
  doc.rule([0.62, 0.66, 0.72], 0.8, 4);
  doc.row(`${claim.lines.length} ${claim.lines.length === 1 ? 'product' : 'products'} at supplier cost`, money(claim.estimatePaise), { size: 10, bold: true });

  // The photograph the claim rests on
  doc.gap(6);
  doc.rule();
  doc.text('Loss photo', { size: 9, font: 'bold', color: muted });
  doc.gap(2);
  for (const photo of photos) {
    if (!photo.image) {
      doc.text(`${photo.name}: the photograph could not be embedded in this copy. Fingerprint ${photo.sha256.slice(0, 16)}…`, { size: 8.5, color: muted });
      continue;
    }
    const placed = doc.image(photo.image, { maxWidth: 250, maxHeight: 200, caption: `${photo.name} · fingerprint ${photo.sha256.slice(0, 16)}…` });
    if (!placed) doc.text(`${photo.name}: the photograph could not be embedded in this copy. Fingerprint ${photo.sha256.slice(0, 16)}…`, { size: 8.5, color: muted });
  }

  // Every check, in the same words the screen uses
  doc.gap(6);
  doc.rule();
  doc.text('Checks', { size: 9, font: 'bold', color: muted });
  doc.gap(2);
  for (const check of claim.checks) {
    const outcome = OUTCOME[check.outcome] ?? { badge: check.outcome, tone: 'muted' as const };
    doc.need(46);
    doc.text(check.label, { size: 10.5, font: 'bold' });
    doc.aside(outcome.badge, { size: 8.5, font: 'bold', color: outcome.tone === 'alert' ? alert : outcome.tone === 'muted' ? muted : ink });
    doc.gap(2);
    doc.text(check.detail, { size: 9, color: muted });
    if (check.limit) doc.text(check.limit, { size: 8.5, color: muted });
    doc.gap(5);
  }

  // The seal
  doc.gap(2);
  doc.rule();
  doc.text('Sealed fingerprint', { size: 9, font: 'bold', color: muted });
  doc.gap(2);
  doc.text(claim.digest ?? 'Not sealed. A draft carries no fingerprint.', { size: 8.5 });
  doc.gap(4);
  doc.text('This file has not been sent to an insurer. ClaimKro does not check exclusions, deductibles, policy wording or payout eligibility.', { size: 8.5, color: muted });
  doc.gap(2);
  doc.text(`Printed ${istDateTime(new Date().toISOString())} from the sealed record held in this workspace.`, { size: 8.5, color: muted });

  return doc.finish();
}
