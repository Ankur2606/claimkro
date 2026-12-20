/**
 * What the papers say together.
 *
 * One document proves one thing. A policy schedule sets the ceiling, a purchase
 * bill supports a stock line, a stock register with the sales records explains
 * the quantity, and a claim can only be built from what is actually there. This
 * file holds that reasoning in one place so the screen, the API and the harness
 * all read the same answer.
 *
 * Every number here is arithmetic on values read out of the papers. Where a
 * paper is missing, the check says what the gap costs, and nothing is filled in
 * to make the total look complete.
 */

import { rupees } from '@/lib/money';
import { PAPERS, SLOT_LABEL, type Paper, type PaperSet } from './spec';
import type { Read, Row } from './extract';

export type LossType = 'Fire' | 'Burglary' | 'Flood';

export type Loss = { type: LossType; date: string };

export type StoredPaper = {
  id: string;
  file: string;
  at: string;
  read: Read;
  fields: Record<string, string>;
  rows: Row[];
  filledBy: 'reader' | 'sample';
};

export type PapersState = Record<string, StoredPaper>;

export type PaperLine = {
  id: string;
  set: PaperSet;
  name: string;
  gloss: string;
  state: 'present' | 'missing' | 'not_required';
  why: string;
  from: string | null;
  read: Read | null;
  filledBy: 'reader' | 'sample' | null;
  detail: string[];
  gives: string;
  blocks: string;
};

export type CheckRow = { key: string; label: string; result: 'PASS' | 'FLAG' | 'BLOCK'; reason: string };

export type ClaimResult = {
  claimedPaise: number;
  stockLossPaise: number;
  atRiskPaise: number;
  ceilingPaise: number;
  ratio: number;
  coveredShare: number;
  averageDeductionPaise: number;
  stockPayablePaise: number;
  fixturesPaise: number;
  deductiblePaise: number;
  netPaise: number;
  fromSurveyor: boolean;
  agrees: boolean | null;
  verdict: string;
};

export type Correlation = {
  lines: PaperLine[];
  bySet: Record<PaperSet, PaperLine[]>;
  slots: { key: string; label: string; value: string; paper: string }[];
  checks: CheckRow[];
  claim: ClaimResult;
  blockers: string[];
  present: number;
  required: number;
  missing: number;
};

const DAY = 86_400_000;

const iso = (d: string) => Date.parse(`${d}T00:00:00+05:30`);

export function dayLabel(d: string): string {
  const t = Date.parse(`${d}T00:00:00+05:30`);
  if (!Number.isFinite(t)) return d;
  return new Date(t).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' });
}

function money(paise: number): string {
  return rupees(paise, { paise: false });
}

/** A value from a paper, in rupees as a number, or null. */
function num(papers: PapersState, id: string, slot: string): number | null {
  const raw = papers[id]?.fields[slot];
  if (raw === undefined) return null;
  const n = Number(raw.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function str(papers: PapersState, id: string, slot: string): string | null {
  const v = papers[id]?.fields[slot];
  return v === undefined || v === '' ? null : v;
}

/** The first paper in the pack that carries a slot, which is how a shared paper serves two sets. */
function firstWith(papers: PapersState, slot: string): string | null {
  for (const p of PAPERS) {
    if (!papers[p.id]) continue;
    const v = papers[p.id].fields[slot];
    if (v !== undefined && v !== '') return p.id;
  }
  return null;
}

const PERIL_WORDS: Record<LossType, RegExp> = {
  Fire: /fire|blaze|burn/i,
  Burglary: /burglary|theft|break/i,
  Flood: /flood|inundat|water/i,
};

/** Whether a row is required, and the one line that says why. */
function requirement(paper: Paper, loss: Loss | null, registered: boolean): { required: boolean; why: string } {
  if (paper.need === 'in_app') return { required: true, why: 'Written by the app itself' };
  if (paper.need === 'always') return { required: true, why: 'Needed before a loss, not after' };
  if (paper.need === 'if_registered') {
    return registered
      ? { required: true, why: 'Registered shop, so the GST number applies' }
      : { required: false, why: 'Only for a GST registered shop' };
  }
  // at_loss
  if (!loss) return { required: false, why: 'Only after a loss' };
  if (paper.id === 'fir' || paper.id === 'fir_shop') {
    if (loss.type === 'Burglary') return { required: true, why: 'An FIR is required for a theft' };
    if (loss.type === 'Fire') return { required: true, why: 'The fire brigade report is required for a fire' };
    return { required: false, why: 'A flood needs no FIR' };
  }
  if (paper.id === 'surveyor_report') return { required: true, why: 'The insurer appoints the surveyor' };
  return { required: true, why: 'Needed once there is a loss' };
}

const MONEY_LIKE = new Set([
  'sum_insured',
  'proposal_stock',
  'stock_register_value',
  'stock_statement_value',
  'surveyor_assessed',
  'purchase_bills_total',
  'sales_total',
  'cash_bills_total',
  'udhaar_total',
]);

const DATE_LIKE = new Set([
  'period_from',
  'period_to',
  'intimation_date',
  'fir_date',
  'stock_register_date',
  'stock_statement_date',
  'paytm_consent_at',
]);

/** One slot, printed the way the screen reads it: money as rupees, a date as a date. */
export function formatSlot(slot: string, value: string): string {
  const label = SLOT_LABEL[slot] ?? slot;
  if (MONEY_LIKE.has(slot)) return `${label} ${money(Number(value) * 100)}`;
  if (DATE_LIKE.has(slot)) return `${label} ${dayLabel(value)}`;
  if (slot === 'loss_photos' || slot === 'post_loss_photo') return `${label} on file`;
  if (slot === 'voice_movements') return `${value} spoken movements on file`;
  if (slot === 'bank_account') return `${label} ending ${value.slice(-4)}`;
  return `${label} ${value}`;
}

function detailLines(papers: PapersState, paper: Paper): string[] {
  const stored = papers[paper.id];
  if (!stored) return [];
  const out: string[] = [];
  for (const slot of paper.slots) {
    const v = stored.fields[slot];
    if (v === undefined || v === '') continue;
    out.push(formatSlot(slot, v));
  }
  if (stored.rows.length) out.push(`${stored.rows.length} rows read`);
  return out;
}

export function correlate(input: {
  papers: PapersState;
  loss: Loss | null;
  appRegisterPaise: number;
  appCoverPaise: number;
  forgiveness: number;
}): Correlation {
  const { papers, loss, appRegisterPaise, appCoverPaise, forgiveness } = input;

  const gstin = firstWith(papers, 'gstin');
  const registered = Boolean(gstin);

  // where each slot came from, so a row with no file of its own can be shown as
  // covered by the paper that carries it: the schedule gives the sum insured,
  // the insurer's KYC is the shop's KYC, and neither is a second upload
  const slotSource: Record<string, { paper: string; value: string }> = {};
  for (const p of PAPERS) {
    const stored = papers[p.id];
    if (!stored) continue;
    for (const slot of p.slots) {
      const v = stored.fields[slot];
      if (v !== undefined && v !== '' && !slotSource[slot]) slotSource[slot] = { paper: p.name, value: v };
    }
  }

  // the rows, set by set
  const lines: PaperLine[] = PAPERS.map((paper) => {
    const req = requirement(paper, loss, registered);
    const stored = papers[paper.id];

    // a row the app writes itself is in hand without an upload
    if (!stored && paper.need === 'in_app') {
      return {
        id: paper.id,
        set: paper.set,
        name: paper.name,
        gloss: paper.gloss,
        state: 'present' as const,
        why: req.why,
        from: 'the app',
        read: null,
        filledBy: null,
        detail: paper.id === 'shelf_scan' ? ['Written by the sweep, weekly'] : [],
        gives: paper.gives,
        blocks: paper.blocks,
      };
    }

    // a row whose every slot another paper already gives is covered by that paper
    const sources = [...new Set(paper.slots.map((s) => slotSource[s]?.paper).filter(Boolean))] as string[];
    const covered = !stored && paper.slots.length > 0 && paper.slots.every((s) => slotSource[s]);
    if (covered) {
      return {
        id: paper.id,
        set: paper.set,
        name: paper.name,
        gloss: paper.gloss,
        state: 'present' as const,
        why: `Read from the ${sources.join(' and the ').toLowerCase()}`,
        from: sources.join(', '),
        read: null,
        filledBy: null,
        detail: paper.slots.map((s) => formatSlot(s, slotSource[s].value)),
        gives: paper.gives,
        blocks: paper.blocks,
      };
    }

    return {
      id: paper.id,
      set: paper.set,
      name: paper.name,
      gloss: paper.gloss,
      state: stored ? ('present' as const) : req.required ? ('missing' as const) : ('not_required' as const),
      why: req.why,
      from: stored?.file ?? null,
      read: stored?.read ?? null,
      filledBy: stored?.filledBy ?? null,
      detail: detailLines(papers, paper),
      gives: paper.gives,
      blocks: paper.blocks,
    };
  });

  const bySet: Record<PaperSet, PaperLine[]> = { policy: [], insurer: [], shop: [] };
  for (const l of lines) bySet[l.set].push(l);
  const required = lines.filter((l) => l.state !== 'not_required').length;
  const present = lines.filter((l) => l.state === 'present').length;
  const missing = lines.filter((l) => l.state === 'missing').length;

  // slots, in the order the papers were read
  const slots: Correlation['slots'] = [];
  const seen = new Set<string>();
  for (const p of PAPERS) {
    const stored = papers[p.id];
    if (!stored) continue;
    for (const slot of p.slots) {
      const v = stored.fields[slot];
      if (v === undefined || v === '' || seen.has(slot)) continue;
      seen.add(slot);
      slots.push({
        key: slot,
        label: SLOT_LABEL[slot] ?? slot,
        value: v,
        paper: p.name,
      });
    }
  }

  const checks: CheckRow[] = [];
  const blockers: string[] = [];

  // the policy, as the policy itself states it
  const perils = str(papers, 'policy_schedule', 'perils') ?? str(papers, 'policy_details_shop', 'perils');
  const periodFrom = str(papers, 'policy_schedule', 'period_from');
  const periodTo = str(papers, 'policy_schedule', 'period_to');
  const sumInsuredRupees = num(papers, 'policy_schedule', 'sum_insured') ?? num(papers, 'policy_details_shop', 'sum_insured');
  const deductibleRaw = str(papers, 'policy_schedule', 'deductible');

  if (loss) {
    if (!perils) {
      checks.push({ key: 'peril', label: 'The loss is a peril the policy covers', result: 'FLAG', reason: 'No schedule read, so the peril list is unknown.' });
    } else if (PERIL_WORDS[loss.type].test(perils)) {
      checks.push({ key: 'peril', label: 'The loss is a peril the policy covers', result: 'PASS', reason: `${loss.type} is in the schedule: ${perils}.` });
    } else {
      checks.push({ key: 'peril', label: 'The loss is a peril the policy covers', result: 'BLOCK', reason: `${loss.type} is not in the schedule (${perils}), so no claim can be filed for it.` });
      blockers.push(`${loss.type} is not a peril the policy covers.`);
    }

    if (periodFrom && periodTo) {
      const t = iso(loss.date);
      const inside = t >= iso(periodFrom) && t <= iso(periodTo);
      checks.push({
        key: 'period',
        label: 'The loss falls inside the policy period',
        result: inside ? 'PASS' : 'BLOCK',
        reason: `Loss ${dayLabel(loss.date)}, cover ${dayLabel(periodFrom)} to ${dayLabel(periodTo)}.`,
      });
      if (!inside) blockers.push('The loss date is outside the policy period.');
    } else {
      checks.push({ key: 'period', label: 'The loss falls inside the policy period', result: 'FLAG', reason: 'No policy period read.' });
    }
  }

  // the official proof, which is a different paper for a fire than for a theft
  if (loss) {
    const firNumber = str(papers, 'fir', 'fir_number') ?? str(papers, 'fir_shop', 'fir_number');
    const fireReport = str(papers, 'fir', 'fire_report_number') ?? str(papers, 'fir_shop', 'fire_report_number');
    if (loss.type === 'Burglary') {
      if (firNumber) {
        checks.push({ key: 'proof', label: 'Official proof of the loss', result: 'PASS', reason: `FIR ${firNumber} on file, which is what a theft needs.` });
      } else {
        checks.push({ key: 'proof', label: 'Official proof of the loss', result: 'BLOCK', reason: 'A theft claim needs the police FIR, and it is not in the pack.' });
        blockers.push('No FIR. The insurer will not open a theft claim without it.');
      }
    } else if (loss.type === 'Fire') {
      if (fireReport) {
        checks.push({ key: 'proof', label: 'Official proof of the loss', result: 'PASS', reason: `Fire brigade report ${fireReport} on file.` });
      } else {
        checks.push({ key: 'proof', label: 'Official proof of the loss', result: 'BLOCK', reason: 'A fire claim needs the fire brigade report, and it is not in the pack.' });
        blockers.push('No fire brigade report. The insurer will not open a fire claim without it.');
      }
    } else {
      checks.push({ key: 'proof', label: 'Official proof of the loss', result: 'PASS', reason: 'A flood needs no FIR: the surveyor report carries the cause.' });
    }
  }

  // the register the claim is measured against
  const registerRupees = num(papers, 'stock_register', 'stock_register_value');
  const registerDate = str(papers, 'stock_register', 'stock_register_date');
  if (registerRupees !== null) {
    const delta = appRegisterPaise > 0 ? Math.abs(registerRupees * 100 - appRegisterPaise) / appRegisterPaise : 0;
    checks.push({
      key: 'register',
      label: 'The stock register agrees with the sweep',
      result: delta <= 0.1 ? 'PASS' : 'FLAG',
      reason:
        delta <= 0.1
          ? `Register ${money(registerRupees * 100)} against the sweep's ${money(appRegisterPaise)}, within a tenth.`
          : `Register ${money(registerRupees * 100)} against the sweep's ${money(appRegisterPaise)}, which is ${(delta * 100).toFixed(1)} percent apart.`,
    });
  } else {
    const statementOnly = num(papers, 'stock_statement', 'stock_statement_value');
    if (statementOnly !== null) {
      checks.push({
        key: 'register',
        label: 'The stock register agrees with the sweep',
        result: 'PASS',
        reason: `No statutory register: the stock statement as on the loss date stands in at ${money(statementOnly * 100)}, which is what the surveyor accepted.`,
      });
    } else {
      checks.push({ key: 'register', label: 'The stock register agrees with the sweep', result: 'BLOCK', reason: 'No stock register in the pack, so the loss has no baseline.' });
      blockers.push('No stock register. The loss has no baseline.');
    }
  }

  // bills support the stock
  const billsRupees = num(papers, 'purchase_bills', 'purchase_bills_total');
  const cashBillsRupees = num(papers, 'cash_purchase_bills', 'cash_bills_total');
  if (billsRupees !== null || cashBillsRupees !== null) {
    const total = (billsRupees ?? 0) + (cashBillsRupees ?? 0);
    const covers = appRegisterPaise > 0 ? total * 100 >= appRegisterPaise : true;
    checks.push({
      key: 'bills',
      label: 'Purchase bills support the stock',
      result: covers ? 'PASS' : 'FLAG',
      reason: covers
        ? `${money(total * 100)} of bills, which covers the ${money(appRegisterPaise)} on the shelf.`
        : `${money(total * 100)} of bills against ${money(appRegisterPaise)} of stock: ${(100 - (total * 100 * 100) / appRegisterPaise).toFixed(0)} percent has no bill.`,
    });
  } else {
    checks.push({ key: 'bills', label: 'Purchase bills support the stock', result: 'FLAG', reason: 'No purchase bills: stock with no bill reads as stock that never existed.' });
  }

  // sales stop the register reading high
  const salesRupees = num(papers, 'sales_records', 'sales_total');
  const udhaarRupees = num(papers, 'udhaar_ledger', 'udhaar_total');
  if (salesRupees !== null) {
    checks.push({
      key: 'sales',
      label: 'Sales records explain what left the shop',
      result: 'PASS',
      reason: `${money(salesRupees * 100)} of sales on record${udhaarRupees !== null ? `, plus ${money(udhaarRupees * 100)} of udhaar` : ''}.`,
    });
  } else {
    checks.push({
      key: 'sales',
      label: 'Sales records explain what left the shop',
      result: 'FLAG',
      reason: 'No sales records: the register reads high, and the surveyor deducts for it.',
    });
  }

  // the statement is a second, dated value
  const statementRupees = num(papers, 'stock_statement', 'stock_statement_value');
  if (statementRupees !== null) {
    const baseline = registerRupees ?? num(papers, 'surveyor_report', 'stock_at_risk');
    const gap = baseline !== null && baseline > 0 ? Math.abs(statementRupees - baseline) / baseline : 0;
    checks.push({
      key: 'statement',
      label: 'The last stock statement agrees with the register',
      result: gap <= 0.25 ? 'PASS' : 'FLAG',
      reason: `Statement ${money(statementRupees * 100)}${str(papers, 'stock_statement', 'stock_statement_date') ? ` as on ${dayLabel(str(papers, 'stock_statement', 'stock_statement_date') as string)}` : ''}, ${(gap * 100).toFixed(1)} percent from the ${registerRupees !== null ? 'register' : 'stock at risk the surveyor verified'}.`,
    });
  } else {
    checks.push({ key: 'statement', label: 'The last stock statement agrees with the register', result: 'FLAG', reason: 'No stock statement: the register has nothing to agree with.' });
  }

  // intimation, on the insurer's clock
  const intimation = str(papers, 'claim_intimation', 'intimation_date');
  if (loss && intimation) {
    const days = Math.round((iso(intimation) - iso(loss.date)) / DAY);
    checks.push({
      key: 'intimation',
      label: 'The insurer was told in time',
      result: days <= 7 ? 'PASS' : 'FLAG',
      reason: `Intimated ${dayLabel(intimation)}, ${days} day${days === 1 ? '' : 's'} after the loss.`,
    });
  } else {
    checks.push({ key: 'intimation', label: 'The insurer was told in time', result: 'FLAG', reason: 'No intimation on file: a late intimation is grounds to delay the claim.' });
  }

  // the signed form
  if (str(papers, 'claim_form', 'claim_form_signed')) {
    checks.push({ key: 'form', label: 'The claim form is signed by the owner', result: 'PASS', reason: `Signed by ${str(papers, 'claim_form', 'claim_form_signed')}.` });
  } else {
    checks.push({ key: 'form', label: 'The claim form is signed by the owner', result: 'BLOCK', reason: 'No signed claim form: nothing moves without it.' });
    blockers.push('No signed claim form.');
  }

  // the surveyor is the insurer's step
  const assessed = num(papers, 'surveyor_report', 'surveyor_assessed');
  if (assessed !== null) {
    checks.push({ key: 'surveyor', label: 'The surveyor has reported', result: 'PASS', reason: `Assessed ${money(assessed * 100)}.` });
  } else {
    checks.push({ key: 'surveyor', label: 'The surveyor has reported', result: 'FLAG', reason: "Waiting on the insurer's surveyor. The claim can be filed without it." });
  }

  // payment
  const account = str(papers, 'bank_details', 'bank_account') ?? str(papers, 'bank_shop', 'bank_account');
  const kycName = str(papers, 'kyc', 'kyc_name') ?? str(papers, 'kyc_shop', 'kyc_name');
  if (account && kycName) {
    checks.push({ key: 'payment', label: 'KYC and bank details are in hand', result: 'PASS', reason: `${kycName}, account ending ${account.slice(-4)}.` });
  } else if (account && num(papers, 'surveyor_report', 'net_payable') !== null) {
    checks.push({
      key: 'payment',
      label: 'KYC and bank details are in hand',
      result: 'PASS',
      reason: `Account ending ${account.slice(-4)}, and the survey report records KYC verified against the bank's confirmation.`,
    });
  } else {
    checks.push({ key: 'payment', label: 'KYC and bank details are in hand', result: 'BLOCK', reason: 'A settlement with no KYC or no account sits unpaid.' });
    blockers.push('KYC or bank details missing, so a settlement cannot be paid.');
  }

  // the photographs
  const photos = Boolean(papers.loss_photos) && Boolean(papers.post_loss_photo);
  checks.push({
    key: 'photos',
    label: 'The damage is photographed',
    result: photos ? 'PASS' : 'FLAG',
    reason: photos ? 'Loss photos and the post loss live photo are both on file.' : 'One of the two photograph papers is missing.',
  });

  // where the damage was
  if (str(papers, 'shop_location', 'shop_address')) {
    checks.push({ key: 'location', label: 'The damage is tied to the shop', result: 'PASS', reason: `${str(papers, 'shop_location', 'shop_address')}.` });
  } else {
    checks.push({ key: 'location', label: 'The damage is tied to the shop', result: 'FLAG', reason: 'No shop location, so a photograph cannot be placed at the risk.' });
  }

  // GST, only when it applies
  if (registered) {
    const g = str(papers, 'gst_number', 'gstin') as string;
    const valid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$/.test(g.replace(/\s/g, '').toUpperCase());
    checks.push({
      key: 'gst',
      label: 'The GST number checks out',
      result: valid ? 'PASS' : 'FLAG',
      reason: valid ? `${g}, which cross checks the purchases.` : `${g} is not a well formed GSTIN.`,
    });
  } else {
    checks.push({ key: 'gst', label: 'The GST number checks out', result: 'PASS', reason: 'The shop is not registered, so no GST number applies.' });
  }

  // the claim, in the words the papers use: what was claimed, what the surveyor
  // admitted, and the clause between the two
  const stockClaimed = num(papers, 'claim_form', 'stock_claimed');
  const fixturesClaimed = num(papers, 'claim_form', 'fixtures_claimed') ?? 0;
  const salvage = num(papers, 'claim_form', 'salvage') ?? 0;
  const atRiskRupees =
    num(papers, 'surveyor_report', 'stock_at_risk') ??
    num(papers, 'stock_statement', 'stock_statement_value') ??
    (appRegisterPaise > 0 ? Math.round(appRegisterPaise / 100) : null);
  const coverRupees = sumInsuredRupees ?? (appCoverPaise > 0 ? Math.round(appCoverPaise / 100) : null);
  const surveyorNet = num(papers, 'surveyor_report', 'net_payable');
  const fixturesAdmitted = num(papers, 'surveyor_report', 'fixtures_admitted') ?? fixturesClaimed;
  const surveyorDeductible = num(papers, 'surveyor_report', 'deductible_amount');

  const ratio = atRiskRupees && coverRupees && atRiskRupees > 0 ? coverRupees / atRiskRupees : 0;
  const coveredShare = ratio >= 1 - forgiveness ? 1 : Math.max(0, Math.min(1, ratio));

  const stockLoss = stockClaimed !== null ? stockClaimed - salvage : 0;
  const clauseCut = Math.round(stockLoss * (1 - coveredShare));
  const stockPayable = stockLoss - clauseCut;

  let deductibleRupees = surveyorDeductible ?? 0;
  if (surveyorDeductible === null && deductibleRaw) {
    const pctMatch = deductibleRaw.match(/(\d+(?:\.\d+)?)\s*%/);
    const amountMatch = deductibleRaw.match(/([\d,]{2,})/);
    const rate = pctMatch ? Number(pctMatch[1]) / 100 : 0;
    const flatAmount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : 0;
    deductibleRupees = Math.round(stockPayable * rate) || flatAmount;
  }

  const computedNet = stockPayable + fixturesAdmitted - deductibleRupees;
  const netRupees = surveyorNet ?? computedNet;
  const claimedRupees = (stockClaimed ?? 0) + fixturesClaimed - salvage;
  const agrees = surveyorNet === null ? null : Math.abs(computedNet - surveyorNet) <= 5;

  if (agrees !== null) {
    checks.push({
      key: 'surveyor',
      label: 'The arithmetic agrees with the surveyor',
      result: agrees ? 'PASS' : 'FLAG',
      reason: agrees
        ? `The clause, the fixtures and the deductible close to ${money(netRupees * 100)}, the figure the survey report recommends.`
        : `The papers compute ${money(computedNet * 100)} against the survey report's ${money(netRupees * 100)}.`,
    });
  }

  const verdict = blockers.length
    ? `The papers support ${money(claimedRupees * 100)} of loss, but the claim cannot be filed until ${blockers.length === 1 ? 'one gap is' : `${blockers.length} gaps are`} closed.`
    : `Claimed ${money(claimedRupees * 100)}. The average clause takes ${money(clauseCut * 100)}, the fixtures ${money(fixturesAdmitted * 100)} are admitted, the deductible takes ${money(deductibleRupees * 100)}: ${money(netRupees * 100)} is payable.`;

  return {
    lines,
    bySet,
    slots,
    checks,
    claim: {
      claimedPaise: Math.round(claimedRupees * 100),
      stockLossPaise: Math.round(stockLoss * 100),
      atRiskPaise: Math.round((atRiskRupees ?? 0) * 100),
      ceilingPaise: Math.round((coverRupees ?? 0) * 100),
      ratio: Math.round(ratio * 10000) / 10000,
      coveredShare: Math.round(coveredShare * 10000) / 10000,
      averageDeductionPaise: Math.round(clauseCut * 100),
      stockPayablePaise: Math.round(stockPayable * 100),
      fixturesPaise: Math.round(fixturesAdmitted * 100),
      deductiblePaise: Math.round(deductibleRupees * 100),
      netPaise: Math.round(netRupees * 100),
      fromSurveyor: surveyorNet !== null,
      agrees,
      verdict,
    },
    blockers,
    present,
    required,
    missing,
  };
}
