import { NextResponse } from 'next/server';
import { CATALOG } from '@/lib/domain/catalog';
import { ANSWER_BASIS, valueRegister } from '@/lib/harness/valuation';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type InLine = { lineId?: string; skuCode?: string; qty?: number; confidence?: number; decision?: string; question?: string };

const MAX_LINES = 60;

/**
 * Recompute the register after the owner answered a question.
 *
 * The answer is the only thing this route takes on trust, and even that is only
 * the quantity. Every rupee comes from the catalog here, keyed by the SKU code
 * the line resolved to, so a tampered or stale value on the phone cannot move
 * the register. A null answer means the line is not on the shelf and drops out.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    lines?: InLine[];
    answers?: Record<string, number | null>;
  };

  const rawLines = Array.isArray(body.lines) ? body.lines.slice(0, MAX_LINES) : [];
  if (!rawLines.length) {
    return NextResponse.json({ error: 'send the lines that were read' }, { status: 400 });
  }
  const answers = body.answers && typeof body.answers === 'object' ? body.answers : {};
  const byCode = new Map(CATALOG.map((s) => [s.code, s]));

  const lines = rawLines.map((raw, index) => {
    const lineId = typeof raw.lineId === 'string' ? raw.lineId : `L${index + 1}`;
    const answered = Object.prototype.hasOwnProperty.call(answers, lineId);
    const answer = answered ? answers[lineId] : undefined;
    const sku = typeof raw.skuCode === 'string' ? byCode.get(raw.skuCode) ?? null : null;
    const readQty = typeof raw.qty === 'number' && raw.qty > 0 && raw.qty < 100000 ? raw.qty : 0;
    const dropped = answered && answer === null;
    const qty = dropped ? 0 : typeof answer === 'number' && answer > 0 && answer < 100000 ? Math.round(answer * 1000) / 1000 : readQty;
    const decision = dropped ? 'reject' : answered && qty > 0 ? 'accept' : raw.decision === 'accept' || raw.decision === 'reject' || raw.decision === 'ask' ? raw.decision : 'ask';
    const accepted = decision === 'accept' && sku && qty > 0;
    const worth = sku && qty > 0 ? (sku as { costPaise: number }).costPaise * qty : 0;
    return {
      lineId,
      skuCode: sku?.code ?? (typeof raw.skuCode === 'string' ? raw.skuCode : ''),
      skuName: sku?.name ?? null,
      qty,
      unitCostPaise: sku?.costPaise ?? 0,
      valuePaise: worth,
      confidence: typeof raw.confidence === 'number' ? raw.confidence : 0,
      answered,
      counted: Boolean(accepted),
      decision,
      question: decision === 'ask' && typeof raw.question === 'string' ? raw.question : null,
    };
  });

  const accepted = lines.filter((l) => l.decision === 'accept');
  const registerPaise = accepted.reduce((sum, l) => sum + l.valuePaise, 0);

  const db = database();
  const account = db ? await getAccount() : null;
  const policy =
    db && account
      ? await db.policy.findFirst({
          where: { merchantId: account.merchantId },
          orderBy: { createdAt: 'desc' },
          select: { sumInsured: true, forgiveness: true },
        })
      : null;

  return NextResponse.json(
    {
      provider: 'baseline',
      judge: 'rules',
      note: 'The answer changed which lines count and what they are worth. The rupee value is recomputed here from the catalog at cost, not sent from the phone.',
      lines,
      accepted: accepted.length,
      asked: lines.filter((l) => l.decision === 'ask').length,
      answered: lines.filter((l) => l.answered).length,
      valuation: valueRegister(registerPaise, policy, ANSWER_BASIS),
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
