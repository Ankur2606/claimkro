import { NextResponse } from 'next/server';
import { extractPaper } from '@/lib/papers/extract';
import { BY_ID } from '@/lib/papers/spec';
import { withSampleFallback } from '@/lib/papers/sample-pack';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Read one uploaded paper into the slot it belongs to.
 *
 * No database, no queue: the file is read in the request and the fields come
 * back with the reader that produced them, so the screen can say which paper a
 * value came from and a judge can watch a gap close.
 */
export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Send the paper as a form file.' }, { status: 400 });
  }

  const paperId = String(form.get('paper') ?? '');
  const paper = BY_ID[paperId];
  if (!paper) return NextResponse.json({ error: 'That slot is not one of the papers.' }, { status: 400 });

  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'No file in the request.' }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: 'That file is empty.' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'That file is over 8 MB.' }, { status: 413 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const read = extractPaper(paperId, file.name, bytes);
  const fallback = withSampleFallback(paperId, file.name, read.fields);

  return NextResponse.json({
    paper: paperId,
    file: file.name,
    at: new Date().toISOString(),
    read: read.read,
    fields: fallback.fields,
    rows: read.rows,
    note: read.note,
    filledBy: fallback.filled > 0 ? 'sample' : 'reader',
  });
}
