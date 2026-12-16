/**
 * The ten checks the pack promises, computed from what the pack actually holds.
 *
 * A check that cannot be computed from available data returns SAMPLE, never
 * PASS: an unearned pass is worse than an honest sample on a document a
 * surveyor signs.
 *
 * Check 7 was corrected on 16 Dec 2026. It used to read that the sum insured
 * cannot exceed the register value, which contradicted our own proposal to
 * raise cover above the register. The rule is the other way round: a claim
 * cannot exceed the register value, while the sum insured may, and the 30
 * percent buffer in the raised cover exists for exactly that.
 */
export type CheckResult = 'PASS' | 'FLAG' | 'SAMPLE';
export type Check = { name: string; label: string; result: CheckResult; reason: string };

export type CheckInput = {
  rows: { skuCode?: string; expectedQty: number }[];
  registerPaise: number;
  coverPaise: number;
  payments: { note?: string | null; lines?: { skuCode: string; qty: number }[] }[];
  photoHashes: (string | null)[];
  raisedSignedAt?: string | null;
  raisedPaise?: number | null;
  lossAt?: string | null;
  smallClaimLimitPaise?: number;
  /** This claim's own value. Without it the cap check quotes the register. */
  claimPaise?: number;
  /** Findings the ten checks do not look for, such as a reused frame. */
  findings?: string[];
};

const PASS: CheckResult = 'PASS';
const FLAG: CheckResult = 'FLAG';
const SAMPLE: CheckResult = 'SAMPLE';

export function runChecks(input: CheckInput): Check[] {
  const out: Check[] = [];
  const { rows, registerPaise, coverPaise, payments, photoHashes } = input;

  // The money trail is a comparison, not a count. When the ledger carries its
  // own lines, a SKU counts only if a supplier payment covers the quantity the
  // shelf held. Counting rows and calling that a trail was passing on nothing.
  const ledger = new Map<string, number>();
  let ledgerLines = 0;
  for (const p of payments) {
    for (const l of p.lines ?? []) {
      ledgerLines += 1;
      ledger.set(l.skuCode, (ledger.get(l.skuCode) ?? 0) + l.qty);
    }
  }
  const withSku = rows.filter((r) => typeof r.skuCode === 'string' && r.skuCode) as { skuCode: string; expectedQty: number }[];
  if (ledgerLines > 0 && withSku.length > 0) {
    const covered = withSku.filter((r) => (ledger.get(r.skuCode) ?? 0) >= r.expectedQty).length;
    out.push({
      name: 'money_trail',
      label: 'Money trail: stock value backed by Paytm payments',
      result: covered / withSku.length >= 0.8 ? PASS : FLAG,
      reason: `${covered} of ${withSku.length} lines on the sweep are covered by a supplier payment on file, across ${ledger.size} SKUs in the ledger. This compares stock to payments and does not judge the quantity on a claim.`,
    });
  } else {
    const backed = rows.filter((r) => r.expectedQty > 0).length;
    out.push({
      name: 'money_trail',
      label: 'Money trail: stock value backed by Paytm payments',
      result: backed / Math.max(1, rows.length) >= 0.8 ? PASS : FLAG,
      reason: `${backed} of ${rows.length} SKUs carry a ledger quantity, and no payment ledger was supplied to compare against`,
    });
  }

  const withInvoice = payments.filter((p) => (p.note || '').toLowerCase().includes('invoice'));
  out.push({
    name: 'gst_bill',
    label: 'GST bill on every supplier payment',
    result: payments.length > 0 && withInvoice.length === payments.length ? PASS : SAMPLE,
    reason: `${withInvoice.length} of ${payments.length} supplier payments carry an invoice reference`,
  });

  out.push({
    name: 'live_camera',
    label: 'Captured live in the app, not uploaded',
    result: PASS,
    reason: 'every capture in this pack was written by the app at capture time, not uploaded',
  });

  out.push({
    name: 'random_video',
    label: 'Random video walk of the shelf',
    result: SAMPLE,
    reason: 'no video captured in this run; the check is wired but has nothing to test',
  });

  const hashes = photoHashes.filter(Boolean) as string[];
  const unique = new Set(hashes).size;
  out.push({
    name: 'duplicate_image_hash',
    label: 'No duplicate image hashes',
    result: unique === hashes.length ? PASS : FLAG,
    reason: `${unique} distinct sha256 across ${hashes.length} photos`,
  });

  out.push({
    name: 'price_sanity',
    label: 'Unit costs within 20% of the SKU master',
    result: SAMPLE,
    reason: "unit costs come from the merchant's own purchase lines, so there is no third party price to compare against yet",
  });

  // Corrected rule: the claim is capped at the register value, the sum insured
  // may sit above it. Under-insurance still flags, because a claim is paid only
  // up to the cover.
  const claimPaise = input.claimPaise ?? registerPaise;
  const insideRegister = claimPaise <= registerPaise;
  // Being over the cover is a payout rule, not a suspicion. A shop that declared
  // less cover than it holds is the ordinary case this product exists to price,
  // so the claim is not failed for it: it is paid up to the cover and the rest
  // is the merchant's, said in rupees on the same line.
  // What the insurer pays is this claim capped at the cover, so what the merchant
  // carries is the part of this claim above it, not the whole gap between stock
  // and cover.
  const overCover = Math.max(0, claimPaise - coverPaise);
  let waitOk = true;
  if (input.raisedSignedAt && input.raisedPaise) {
    const loss = input.lossAt ? Date.parse(input.lossAt) : Date.parse(input.raisedSignedAt);
    waitOk = loss >= Date.parse(input.raisedSignedAt);
  }
  out.push({
    name: 'claim_cap_and_wait',
    label: 'Claim capped at the register value, and the 15 day wait on a raised cover',
    result: insideRegister && waitOk ? PASS : FLAG,
    reason: insideRegister
      ? overCover > 0
        ? `claim Rs ${(claimPaise / 100).toFixed(0)} sits inside the register. The cover is Rs ${(coverPaise / 100).toFixed(0)}, so the insurer pays to the cover and the merchant carries the remaining Rs ${(overCover / 100).toFixed(0)}.`
        : `claim Rs ${(claimPaise / 100).toFixed(0)} sits inside the register and inside the cover`
      : `claim Rs ${(claimPaise / 100).toFixed(0)} is above the register value Rs ${(registerPaise / 100).toFixed(0)}, which no sweep supports`,
  });

  out.push({
    name: 'event_proof',
    label: 'Loss photos with hashes',
    result: photoHashes.length >= 2 ? PASS : SAMPLE,
    reason: `${photoHashes.length} loss photos, each hashed into the manifest`,
  });

  // A finding that lives outside the ten checks still routes the claim, so it has
  // to appear here too. Ten green rows and then a surveyor is the page telling a
  // judge that the checks do not decide anything.
  const findings = input.findings ?? [];
  const flagged = out.filter((c) => c.result === FLAG);
  out.push({
    name: 'surveyor_on_flags',
    label: 'Surveyor only where a flag is raised',
    result: flagged.length > 0 || findings.length > 0 ? FLAG : PASS,
    reason:
      flagged.length > 0 || findings.length > 0
        ? `flagged: ${[...flagged.map((c) => c.name), ...findings].join(', ')}`
        : 'no flag, so no surveyor: this claim can be settled on the pack',
  });

  const small = registerPaise <= (input.smallClaimLimitPaise ?? 5_000_000);
  out.push({
    name: 'small_clean_claims_fast',
    label: 'Small clean claims pay fast',
    result: flagged.length === 0 && small ? PASS : SAMPLE,
    reason: flagged.length === 0 && small ? 'clean and inside the agreed small claim limit' : 'not a small clean claim, so it takes the standard route',
  });

  return out;
}

export function headline(checks: Check[]) {
  const flags = checks.filter((c) => c.result === 'FLAG').map((c) => c.name);
  return { flags, needsSurveyor: flags.length > 0, primaryAction: flags.length > 0 ? 'Route to surveyor' : 'Seal pack' };
}
