import { buildDemoRun } from '@/lib/demo/run';
import { FORGIVENESS } from '@/lib/domain/averageClause';
import { readSamplePack } from '@/lib/papers/sample-pack';
import { PapersBoard } from '@/components/k/papers';
import '@/app/papers.css';

export const dynamic = 'force-dynamic';

/**
 * The papers.
 *
 * Opens on the sample pack, read at request time by the same reader an upload
 * goes through, so nothing on this screen is typed into markup. The one paper
 * the pack ships but does not load is the FIR: a theft claim cannot open
 * without it, and the gap stays visible until someone adds it.
 */
export default function Papers() {
  const run = buildDemoRun();
  const at = new Date().toISOString();
  const papers = readSamplePack(at);

  return (
    <PapersBoard
      initial={papers}
      registerPaise={run.register.value_paise}
      coverPaise={run.cover.stated_paise}
      forgiveness={FORGIVENESS}
      shop={run.shop.name}
      loadedAt={at}
    />
  );
}
