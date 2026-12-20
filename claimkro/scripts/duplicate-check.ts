import { mergeSameProduct, mergeAcrossFrames } from '@/lib/product/sweeps';

type Line = {
  id: string; name: string; skuCode: string; qty: number; unitCostPaise: number;
  decision: string; reason?: string; confidence?: number; options?: unknown[]; shelf?: string;
};

const line = (id: string, name: string, skuCode: string, qty: number, cost: number): Line => ({ id, name, skuCode, qty, unitCostPaise: cost, decision: 'accept' });

// The exact four confirmed lines QA saw on the merged build.
const frame: Line[] = [
  line('a', 'Brooke Bond 500g', 'BROOKE-500', 1, 23800),
  line('b', 'Brooke Bond 500g', 'BROOKE-500', 1, 23800),
  line('c', 'Good Day Cashew 120g', 'GOODDAY-120', 1, 8100),
  line('d', 'Good Day Cashew 120g', 'GOODDAY-120', 1, 8100),
  line('e', 'Dove Soap 100g', 'DOVE-100', 1, 12600),
  line('f', 'Dove Soap 100g', 'DOVE-100', 1, 8400),
  line('g', 'Everest Chhole Masala', 'EVEREST-CHOLE', 1, 14400),
  line('h', 'Everest Chhole Masala', 'EVEREST-CHOLE', 1, 7200),
];

const before = frame.filter((l) => l.decision === 'accept');
const beforeTotal = before.reduce((sum, l) => sum + l.qty * l.unitCostPaise, 0);
// The confirmation path merges into the line the reader produced, one at a time.
for (const l of frame) if (l.decision === 'accept') mergeSameProduct(frame as never, l as never);
const after = frame.filter((l) => l.decision === 'accept');
const afterTotal = after.reduce((sum, l) => sum + l.qty * l.unitCostPaise, 0);

// And across frames at save time.
const across: Line[] = [line('x', 'Brooke Bond 500g', 'BROOKE-500', 2, 23800), line('y', 'Brooke Bond 500g', 'BROOKE-500', 3, 23800)];
mergeAcrossFrames(across as never);
const acrossAccepted = across.filter((l) => l.decision === 'accept');

const say = (ok: boolean, text: string) => console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`);
say(before.length === 8, `the reader produced ${before.length} lines, stock at cost ${beforeTotal / 100}`);
say(after.length === 4, `after confirming, ${after.length} lines: ${after.map((l) => `${l.name} x${l.qty}`).join(', ')}`);
say(afterTotal === 23800 + 8100 + 12600 + 14400, `register at cost is ${afterTotal / 100}, not the doubled ${beforeTotal / 100}`);
say(acrossAccepted.length === 1 && acrossAccepted[0].qty === 5, `two frames holding the same product give one line of ${acrossAccepted[0]?.qty} packs`);
say(frame.filter((l) => l.decision !== 'accept').every((l) => /Merged into/.test(l.reason ?? '')), 'every merged line keeps a reason on the record');
