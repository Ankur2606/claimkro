import { createHash } from 'node:crypto';
import { productAccess, productError, json, ProductError } from '@/lib/product/access';
import { speechRouter } from '@/lib/voice/speech';
import { readIntent } from '@/lib/inventory/intent';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * A spoken movement. The clip is transcribed, read as an in or an out of one
 * product, and written against that product in the same call. When the words do
 * not name a product the movement is not written: the transcript and the clip
 * come back with the candidates and the person picks, because a movement on the
 * wrong product is worse than no movement at all.
 */
export async function POST(request: Request) {
  try {
    const { db, shop } = await productAccess();
    const form = await request.formData().catch(() => null);
    const file = form?.get('audio');
    if (!file || typeof (file as Blob).arrayBuffer !== 'function') throw new ProductError('Send the clip as the audio field of a form.', 400);
    const bytes = await (file as Blob).arrayBuffer();
    if (bytes.byteLength < 512 || bytes.byteLength > 8 * 1024 * 1024) throw new ProductError('That clip is not a usable size.', 400);

    const items = await db.stockItem.findMany({ where: { merchantId: shop.id }, select: { id: true, name: true }, take: 400 });
    const seen = new Set<string>();
    const keyterms = items
      .map((i) => i.name.replace(/\s+/g, ' ').trim())
      .filter((n) => { const k = n.toLowerCase(); if (!n || seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, 50);

    const audio = new Blob([bytes], { type: (file as Blob).type || 'audio/webm' });
    const out = await speechRouter({ sarvam: process.env.SARVAM_API_KEY }).transcribe(audio, { keyterms, language: 'hi-IN' });
    if ('error' in out) {
      console.warn('inventory voice failed', out.error);
      return json({ transcript: '', error: out.error === 'no_api_key' ? 'no_api_key' : 'not_caught' }, 200);
    }
    const transcript = out.text.trim();
    const intent = readIntent(transcript, items);
    const clip = bytes.byteLength <= 400_000 ? `data:${(file as Blob).type || 'audio/webm'};base64,${Buffer.from(bytes).toString('base64')}` : null;
    const clipSha256 = createHash('sha256').update(Buffer.from(bytes)).digest('hex');

    if (!intent.itemId || !intent.direction || !intent.qty) {
      return json({ transcript, intent, clip, clipSha256, wrote: false, reason: !intent.itemId ? 'no_product' : !intent.direction ? 'no_direction' : 'no_qty' });
    }

    const item = await db.stockItem.findUnique({ where: { id: intent.itemId }, select: { id: true, name: true, qty: true, unitCost: true } });
    if (!item) throw new ProductError('That product is not on this shop.', 404);
    const nextQty = intent.direction === 'in' ? item.qty + intent.qty : Math.max(0, item.qty - intent.qty);
    const [movement] = await db.$transaction([
      db.stockMovement.create({
        data: { merchantId: shop.id, itemId: item.id, direction: intent.direction, qty: intent.qty, source: 'voice', transcript, clip, clipSha256 },
        select: { id: true, direction: true, qty: true, saidAt: true },
      }),
      db.stockItem.update({ where: { id: item.id }, data: { qty: nextQty }, select: { id: true } }),
    ]);
    return json({
      transcript,
      intent,
      wrote: true,
      movement: { id: movement.id, direction: movement.direction, qty: movement.qty, saidAt: movement.saidAt.toISOString() },
      item: { id: item.id, name: item.name, qtyBefore: item.qty, qtyAfter: nextQty },
      clip,
      clipSha256,
    }, 201);
  } catch (e) {
    return productError(e);
  }
}
