/**
 * The claim file, built from one sweep and the photographs filed with it.
 *
 * Everything here comes from the sweep the merchant actually took: the lines,
 * the quantities, the register and the cover. The claim never quotes a number
 * from anywhere else, so the claim screen and the sweep screen cannot disagree.
 *
 * Two findings are the point of the file. The first is a frame that is the
 * shop's own earlier capture coming back as loss evidence, and the reason names
 * the sweep and the date it came from, because a flag that does not say what it
 * compared against is an assertion, not evidence. The second is a claimed
 * quantity that no purchase since the sweep explains.
 *
 * The ten checks are runChecks, unchanged, over the same data.
 */
import { headline, runChecks, type Check } from '@/lib/domain/checks';

export type SweepLine = { skuCode: string; skuName: string; qty: number; valuePaise: number; decision?: string };

export type SweepSummary = {
  id: string;
  capturedAt: string;
  registerPaise: number;
  coverPaise: number;
  lines: SweepLine[];
  photoHashes: string[];
};

export type ClaimPhoto = { name: string; file: string; sha256: string; bytes: number };

export type PaymentLine = { skuCode: string; qty: number };
export type Payment = { supplier: string; utr: string; paidAt: string; note?: string | null; lines: PaymentLine[] };

export type ClaimDraft = {
  sweep: SweepSummary;
  lossType: string;
  lossAt: string;
  photos: ClaimPhoto[];
  damaged: { skuCode: string; qty: number }[];
  payments: Payment[];
};

export type ClaimLine = {
  skuCode: string;
  skuName: string;
  qtyRead: number;
  qtyClaimed: number;
  unitCostPaise: number;
  valuePaise: number;
  boughtSinceSweep: number;
  supported: boolean;
};

export type ClaimFile = {
  claimNo: string;
  builtAt: string;
  lossType: string;
  lossAt: string;
  sweep: { id: string; capturedAt: string; registerPaise: number; coverPaise: number };
  claimPaise: number;
  lines: ClaimLine[];
  evidence: ClaimPhoto[];
  reuse: {
    found: boolean;
    reason: string;
    matched: { sweepId: string; capturedAt: string; photo: string; sha256: string } | null;
  };
  unexplained: {
    found: boolean;
    reason: string;
    lines: { skuCode: string; qtyClaimed: number; qtyRead: number; boughtSinceSweep: number }[];
  };
  checks: Check[];
  headline: { flags: string[]; needsSurveyor: boolean; primaryAction: string };
  route: 'surveyor' | 'seal';
  reasons: string[];
};

function day(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function buildClaim(draft: ClaimDraft): ClaimFile {
  const { sweep } = draft;
  const bySku = new Map(sweep.lines.map((l) => [l.skuCode, l]));

  const boughtSince = new Map<string, number>();
  for (const p of draft.payments) {
    if (Date.parse(p.paidAt) < Date.parse(sweep.capturedAt)) continue;
    for (const line of p.lines) boughtSince.set(line.skuCode, (boughtSince.get(line.skuCode) ?? 0) + line.qty);
  }

  const lines: ClaimLine[] = draft.damaged.map((d) => {
    const read = bySku.get(d.skuCode);
    const qtyRead = read?.qty ?? 0;
    const unit = read && qtyRead > 0 ? Math.round(read.valuePaise / qtyRead) : 0;
    const bought = boughtSince.get(d.skuCode) ?? 0;
    return {
      skuCode: d.skuCode,
      skuName: read?.skuName ?? d.skuCode,
      qtyRead,
      qtyClaimed: d.qty,
      unitCostPaise: unit,
      valuePaise: unit * d.qty,
      boughtSinceSweep: bought,
      supported: d.qty <= qtyRead + bought,
    };
  });

  const claimPaise = lines.reduce((sum, l) => sum + l.valuePaise, 0);

  const sweepHashes = new Set(sweep.photoHashes.filter(Boolean));
  const reused = draft.photos.find((p) => sweepHashes.has(p.sha256)) ?? null;
  const unsupported = lines.filter((l) => !l.supported);

  const reuseReason = reused
    ? `The frame filed as ${reused.name} is the same photograph as the one this shop captured in sweep ${sweep.id} on ${day(sweep.capturedAt)}, byte for byte (sha256 ${reused.sha256.slice(0, 12)}). Same aisle, same viewpoint, so it shows the shelf as it was before the loss, not as it is now.`
    : `No frame filed with this claim matches a photograph from an earlier capture on this shop. Compared against ${sweepHashes.size} photograph${sweepHashes.size === 1 ? '' : 's'} from sweep ${sweep.id} on ${day(sweep.capturedAt)}.`;

  const unexplainedReason = unsupported.length
    ? unsupported
        .map((l) => {
          const since =
            l.boughtSinceSweep > 0 ? ` and ${l.boughtSinceSweep} bought since` : ' and no purchase since the sweep';
          const gap = l.qtyClaimed - l.qtyRead - l.boughtSinceSweep;
          return `${l.skuName} is claimed at ${l.qtyClaimed} units. Sweep ${sweep.id} on ${day(sweep.capturedAt)} recorded ${l.qtyRead}${since}, so nothing on file explains the other ${gap}.`;
        })
        .join(' ')
    : `Every claimed quantity is covered by what sweep ${sweep.id} recorded, plus anything bought since.`;

  const checks = runChecks({
    claimPaise,
    findings: [...(reused ? ['reused_photo'] : []), ...(unsupported.length ? ['unexplained_line'] : [])],
    // Only the lines the shop stands behind. A line that went back as a question
    // is not stock the claim is asking to be paid for, and counting it made every
    // honest claim fail the trail on its own open questions.
    rows: sweep.lines.filter((l) => l.decision === 'accept').map((l) => ({ skuCode: l.skuCode, expectedQty: l.qty })),
    registerPaise: sweep.registerPaise,
    coverPaise: sweep.coverPaise,
    payments: draft.payments.map((p) => ({ note: p.note ?? null, lines: p.lines })),
    photoHashes: draft.photos.map((p) => p.sha256),
    lossAt: draft.lossAt,
  });

  const reasons: string[] = [];
  if (reused) reasons.push(reuseReason);
  if (unsupported.length) reasons.push(unexplainedReason);

  const head = headline(checks);
  // A reused frame or an unexplained line is a finding in its own right, and the
  // headline has to carry it: a claim that says "Seal pack" while the reason list
  // says the photograph was filed before the loss is the page disagreeing with
  // itself.
  const findings = [...(reused ? ['reused_photo'] : []), ...(unsupported.length ? ['unexplained_line'] : [])];
  const needsSurveyor = head.needsSurveyor || findings.length > 0;
  const headlineOut = findings.length
    ? {
        ...head,
        flags: [...new Set([...head.flags, ...findings])],
        needsSurveyor: true,
        primaryAction: 'Route to surveyor',
      }
    : head;

  return {
    claimNo: `CK-${sweep.id.replace(/^sweep-/, '').slice(0, 6).toUpperCase()}-${draft.lossType.slice(0, 3).toUpperCase()}`,
    builtAt: new Date().toISOString(),
    lossType: draft.lossType,
    lossAt: draft.lossAt,
    sweep: {
      id: sweep.id,
      capturedAt: sweep.capturedAt,
      registerPaise: sweep.registerPaise,
      coverPaise: sweep.coverPaise,
    },
    claimPaise,
    lines,
    evidence: draft.photos,
    reuse: {
      found: Boolean(reused),
      reason: reuseReason,
      matched: reused
        ? { sweepId: sweep.id, capturedAt: sweep.capturedAt, photo: reused.name, sha256: reused.sha256 }
        : null,
    },
    unexplained: {
      found: unsupported.length > 0,
      reason: unexplainedReason,
      lines: unsupported.map((l) => ({
        skuCode: l.skuCode,
        qtyClaimed: l.qtyClaimed,
        qtyRead: l.qtyRead,
        boughtSinceSweep: l.boughtSinceSweep,
      })),
    },
    checks,
    headline: headlineOut,
    route: needsSurveyor ? 'surveyor' : 'seal',
    reasons,
  };
}
