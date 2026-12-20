'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, FileUp, Mic, Play, Square, Sparkles } from 'lucide-react';
import { SweepRecorder } from '@/lib/voice/recorder';
import type { InventorySnapshot } from '@/lib/inventory/data';
import p from './product.module.css';
import t from './inventory.module.css';

const rupees = (paise: number) => `₹ ${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// The browser records webm, the provider is happiest with wav, so the clip is
// decoded and rewritten here on the phone before it is sent.
async function toWav(clip: Blob): Promise<Blob> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(await clip.arrayBuffer());
    const channels = decoded.numberOfChannels;
    const frames = decoded.length;
    const rate = decoded.sampleRate;
    const buffer = new ArrayBuffer(44 + frames * channels * 2);
    const view = new DataView(buffer);
    const text = (offset: number, value: string) => { for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i)); };
    text(0, 'RIFF'); view.setUint32(4, 36 + frames * channels * 2, true); text(8, 'WAVE'); text(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, channels, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * channels * 2, true);
    view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true);
    text(36, 'data'); view.setUint32(40, frames * channels * 2, true);
    const data = Array.from({ length: channels }, (_, i) => decoded.getChannelData(i));
    let offset = 44;
    for (let frame = 0; frame < frames; frame += 1) {
      for (let channel = 0; channel < channels; channel += 1) {
        const sample = Math.max(-1, Math.min(1, data[channel][frame]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([buffer], { type: 'audio/wav' });
  } finally {
    await ctx.close();
  }
}

type VoiceResult = {
  transcript: string;
  wrote: boolean;
  reason?: string;
  intent?: { direction: 'in' | 'out' | null; qty: number | null; itemId: string | null; candidates: { id: string; name: string }[] };
  movement?: { id: string; direction: string; qty: number };
  item?: { id: string; name: string; qtyBefore: number; qtyAfter: number };
  clip?: string | null;
  error?: string;
};

export function InventoryClient({ initial }: { initial: InventorySnapshot }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Record<string, string>>({});
  const [listening, setListening] = useState(false);
  const [voice, setVoice] = useState<VoiceResult | null>(null);
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  const [pick, setPick] = useState({ itemId: '', qty: '1', direction: 'in' as 'in' | 'out' });
  const [pay, setPay] = useState({ amount: '', payer: '', movementId: '' });
  const rec = useRef<SweepRecorder | null>(null);
  useEffect(() => () => { rec.current?.cancel(); rec.current = null; }, []);
  useEffect(() => () => { if (clipUrl) URL.revokeObjectURL(clipUrl); }, [clipUrl]);
  const say = (key: string, value: string) => setNote((n) => ({ ...n, [key]: value }));

  async function post(url: string, body: BodyInit, type: string, key: string, ok: (b: any) => string, headers: Record<string, string> = {}) {
    setBusy(true); say(key, '');
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'content-type': type, ...headers }, body });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? 'That did not go through.');
      say(key, ok(data));
      router.refresh();
    } catch (e) { say(key, e instanceof Error ? e.message : 'That did not go through.'); }
    finally { setBusy(false); }
  }

  async function sendClip(clip: Blob) {
    setBusy(true); say('voice', '');
    try {
      const wav = await toWav(clip);
      if (clipUrl) URL.revokeObjectURL(clipUrl);
      setClipUrl(URL.createObjectURL(wav));
      const form = new FormData();
      form.append('audio', wav, 'clip.wav');
      const res = await fetch('/api/inventory/voice', { method: 'POST', body: form });
      const body = (await res.json().catch(() => null)) as VoiceResult | null;
      if (!res.ok || !body) throw new Error('The clip did not go through.');
      setVoice(body);
      if (body.error) { say('voice', 'It did not catch that. Try again, or pick the product below.'); return; }
      if (body.wrote) { say('voice', 'Written against your stock.'); router.refresh(); return; }
      say('voice', body.reason === 'no_product' ? 'I heard you but no product matched. Pick the product below.' : body.reason === 'no_qty' ? 'I heard you but not how many. Type the number below.' : 'I heard you but not whether it came in or went out. Pick below.');
      setPick((v) => ({ ...v, qty: String(body.intent?.qty ?? 1), direction: body.intent?.direction ?? 'in', itemId: body.intent?.itemId ?? body.intent?.candidates[0]?.id ?? '' }));
    } catch (e) { say('voice', e instanceof Error ? e.message : 'The clip did not go through.'); }
    finally { setBusy(false); }
  }

  function toggleMic() {
    if (listening) { rec.current?.stop(); rec.current = null; setListening(false); return; }
    say('voice', ''); setVoice(null);
    const r = new SweepRecorder({ onClip: (clip) => { void sendClip(clip); } });
    r.start().then(() => { rec.current = r; setListening(true); }).catch(() => say('voice', 'The microphone did not open. Allow it for this site.'));
  }

  async function confirmMovement() {
    if (!voice) return;
    setBusy(true);
    try {
      const res = await fetch('/api/inventory/movement', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ itemId: pick.itemId, qty: Number(pick.qty), direction: pick.direction, transcript: voice.transcript, clip: voice.clip ?? null }) });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? 'That movement was not written.');
      say('voice', 'Written against your stock.'); setVoice(null); router.refresh();
    } catch (e) { say('voice', e instanceof Error ? e.message : 'That movement was not written.'); }
    finally { setBusy(false); }
  }

  const { items, movements, payments, docs, totals } = initial;
  // The shop stops being a sample shop the moment its owner brings their own
  // catalogue: the banner is about where the register came from, not about a
  // prefix left on an old line.
  const hasOwnCatalogue = docs.some((d) => d.kind === 'catalogue' && !/^sample/i.test(d.filename));
  const isSample = !hasOwnCatalogue && (movements.some((m) => m.transcript?.startsWith('sample:')) || items.some((i) => /^sample\s*[·.]/i.test(i.name)));
  const openMovements = movements.slice(0, 10);

  return <div className={t.page}>
    <div className={p.card}>
      <div className={p.cardHead}><h2 className={t.cardTitle}>For a demo</h2><span className={t.pill}>sample data</span></div>
      <p className={p.note}>One press fills the page with a sample catalogue, four movements and a payment already tied to one of them. Everything it writes is labelled sample.</p>
      <div className={t.actions}>
        <button type="button" className={p.primary} disabled={busy} onClick={() => void post('/api/inventory/sample', '{}', 'application/json', 'sample', (b) => `${b.items} sample products, ${b.movements} movements and ${b.payment} payment loaded.`)}>
          <Sparkles size={16} /> Load sample data
        </button>
        {note.sample && <span className={p.note}>{note.sample}</span>}
      </div>
      {isSample && <p className={p.note}>This shop holds sample data. Upload your own catalogue and these lines become yours.</p>}
    </div>

    <div className={p.card}>
      <div className={p.cardHead}><h2 className={t.cardTitle}>1 · Bring your catalogue</h2><span className={t.pill}>{totals.items} products</span></div>
      <p className={p.note}>One row per product: its name, how many packs you hold, and what you paid for a pack.</p>
      <div className={p.form}>
        <label className={p.askField ?? ''}>Catalogue file
          <input type="file" accept=".csv,text/csv,text/plain" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void post('/api/inventory/catalogue', f, 'text/csv', 'cat', (b) => `${b.rows} products read. ${b.created} added, ${b.updated} updated.`, { 'x-filename': f.name }); e.target.value = ''; }} />
        </label>
        {note.cat && <p className={p.note} role="status">{note.cat}</p>}
      </div>
    </div>

    <div className={p.card}>
      <div className={p.cardHead}><h2 className={t.cardTitle}>2 · Your register</h2><span className={t.pill}>{totals.items}</span></div>
      <div className={t.totals}>
        <div className={t.total}><b>{totals.packs}</b><span>packs on hand</span></div>
        <div className={t.total}><b>{rupees(totals.stockValue)}</b><span>stock at cost</span></div>
        <div className={t.total}><b>{rupees(items.reduce((n, i) => n + i.qty * (i.unitPrice ?? i.unitCost), 0))}</b><span>at selling price</span></div>
      </div>
      {items.length ? <table className={t.table}>
        <thead><tr><th>Product</th><th className={t.num}>Packs</th><th className={t.num}>Cost</th><th className={t.num}>Value</th></tr></thead>
        <tbody>{items.slice(0, 40).map((i) => <tr key={i.id}><td>{i.name}</td><td className={t.num}>{i.qty}</td><td className={t.num}>{rupees(i.unitCost)}</td><td className={t.num}>{rupees(i.value)}</td></tr>)}</tbody>
      </table> : <p className={p.note}>No stock yet. Bring your price list, or press Load sample data.</p>}
    </div>

    <div className={p.card}>
      <div className={p.cardHead}><h2 className={t.cardTitle}>Keep it current by speaking</h2><span className={t.pill}>voice</span></div>
      <p className={p.note}>Bought two packs of masoor dal. Sold one pack of toor dal. It records while you speak and only sends when you tap stop.</p>
      <div className={t.actions}>
        <button type="button" className={listening ? p.primary : p.outline} onClick={toggleMic} disabled={busy}>
          {listening ? <><Square size={16} /> Stop</> : <><Mic size={16} /> Speak the movement</>}
        </button>
        {clipUrl && <button type="button" className={p.outline} onClick={() => { const a = new Audio(clipUrl); void a.play().catch(() => {}); }}><Play size={15} /> Play what you said</button>}
      </div>
      {voice?.transcript && <p className={p.note}>You said: “{voice.transcript}”</p>}
      {voice?.wrote && voice.item && <p className={p.note}><b>Wrote {voice.movement?.direction} {voice.movement?.qty}</b> against {voice.item.name}. Now {voice.item.qtyAfter} packs.</p>}
      {voice && !voice.wrote && voice.transcript && <div className={p.form}>
        <label className={p.askField ?? ''}>Product
          <select value={pick.itemId} onChange={(e) => setPick({ ...pick, itemId: e.target.value })}>
            <option value="">Choose a product</option>
            {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </label>
        <label className={p.askField ?? ''}>How many packs
          <input type="number" min={1} value={pick.qty} onChange={(e) => setPick({ ...pick, qty: e.target.value })} />
        </label>
        <label className={p.askField ?? ''}>Came in or went out
          <select value={pick.direction} onChange={(e) => setPick({ ...pick, direction: e.target.value as 'in' | 'out' })}>
            <option value="in">Came in</option>
            <option value="out">Went out</option>
          </select>
        </label>
        <div className={t.actions}><button type="button" className={p.primary} disabled={busy || !pick.itemId} onClick={() => void confirmMovement()}>Write this movement</button></div>
      </div>}
      {note.voice && <p className={p.note} role="status">{note.voice}</p>}
      {movements.length ? <div className={t.list}>{movements.slice(0, 6).map((m) => <div key={m.id} className={t.row}>
        <span className={t.rowName}>{m.itemName}</span>
        <span className={t.pill + ' ' + (m.direction === 'in' ? t.pillIn : t.pillOut)}>{m.direction} {m.qty}</span>
        <span className={t.rowMeta}>{m.payment ? 'paid' : m.hasClip ? 'clip kept' : ''}</span>
      </div>)}</div> : null}
    </div>

    <div className={p.card}>
      <div className={p.cardHead}><h2 className={t.cardTitle}>3 · Payments</h2><span className={t.pill}>{payments.length}</span></div>
      <p className={p.note}>Import the payments file, or add one. Each payment is tied to the movement it pays for, so the trail reads catalogue, movement, payment, stock.</p>
      <div className={p.form}>
        <label className={p.askField ?? ''}>Payments file, with party, amount and product
          <input type="file" accept=".csv,text/csv,text/plain" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void post('/api/inventory/payments', f, 'text/csv', 'pay', (b) => `${b.saved} payments saved, ${b.tied} tied to a movement${b.untied ? `, ${b.untied} left untied: ${(b.why ?? []).join('; ')}` : ''}.`, { 'x-filename': f.name }); e.target.value = ''; }} />
        </label>
        <label className={p.askField ?? ''}>Amount in rupees
          <input inputMode="decimal" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} placeholder="1200" />
        </label>
        <label className={p.askField ?? ''}>From
          <input value={pay.payer} onChange={(e) => setPay({ ...pay, payer: e.target.value })} placeholder="Customer or shop name" />
        </label>
        <label className={p.askField ?? ''}>Tie it to a movement
          <select value={pay.movementId} onChange={(e) => setPay({ ...pay, movementId: e.target.value })}>
            <option value="">The latest movement without a payment</option>
            {openMovements.map((m) => <option key={m.id} value={m.id}>{m.itemName}, {m.direction} {m.qty}</option>)}
          </select>
        </label>
        <div className={t.actions}><button type="button" className={p.primary} disabled={busy || !pay.amount} onClick={() => void post('/api/inventory/payment', JSON.stringify({ amount: Number(pay.amount), payer: pay.payer, movementId: pay.movementId || undefined }), 'application/json', 'pay', (b) => b.movementId ? 'Saved, and tied to the movement.' : 'Saved.')}>Save the payment</button></div>
        {note.pay && <p className={p.note} role="status">{note.pay}</p>}
      </div>
      {payments.length ? <div className={t.list}>{payments.slice(0, 8).map((x) => <div key={x.id} className={t.row}>
        <span className={t.rowName}>{rupees(x.amount)}{x.payer ? ` from ${x.payer}` : ''}</span>
        <span className={t.rowMeta}>{x.movement ? `tied to ${x.movement.itemName} ${x.movement.direction} ${x.movement.qty}` : 'not tied'}</span>
      </div>)}</div> : null}
    </div>

    <div className={p.card}>
      <div className={p.cardHead}><h2 className={t.cardTitle}>4 · The claim</h2><span className={t.pill}>priced from this stock</span></div>
      <p className={p.note}>A shelf photo is read, and each line is priced at the cost in this register, so the cover on the claim is the cover on this stock.</p>
      <div className={t.actions}><Link href="/claims" className={p.primary}>Open the claim <ArrowRight size={16} /></Link></div>
    </div>

    <div className={p.card}>
      <div className={p.cardHead}><h2 className={t.cardTitle}>Your Khatabook</h2><span className={t.pill}>ledger</span></div>
      <p className={p.note}>Upload the udhaar export from Khatabook. It is kept as a source document, so credit sales are part of the picture.</p>
      <div className={p.form}>
        <label className={p.askField ?? ''}>Khatabook export
          <input type="file" accept=".csv,text/csv,text/plain" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void post('/api/inventory/khatabook', f, 'text/csv', 'kb', (b) => `${b.rows} entries from ${b.parties} parties, ${rupees(b.total)} on credit.`, { 'x-filename': f.name }); e.target.value = ''; }} />
        </label>
        {note.kb && <p className={p.note} role="status">{note.kb}</p>}
      </div>
      {docs.length ? <div className={t.list}>{docs.slice(0, 5).map((d) => <div key={d.id} className={t.row}><span className={t.rowName}>{d.filename}</span><span className={t.rowMeta}>{d.kind} · {d.rows} rows</span></div>)}</div> : null}
    </div>
  </div>;
}
