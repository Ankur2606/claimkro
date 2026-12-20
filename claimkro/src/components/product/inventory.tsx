'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mic, Play, Square, Wallet } from 'lucide-react';
import { SweepRecorder } from '@/lib/voice/recorder';
import type { InventorySnapshot } from '@/lib/inventory/data';
import s from './inventory.module.css';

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
  const [catalogueBusy, setCatalogueBusy] = useState(false);
  const [catalogueNote, setCatalogueNote] = useState('');
  const [khatabookNote, setKhatabookNote] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState<VoiceResult | null>(null);
  const [voiceNote, setVoiceNote] = useState('');
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  const [pick, setPick] = useState({ itemId: '', qty: '1', direction: 'in' as 'in' | 'out' });
  const [pay, setPay] = useState({ amount: '', payer: '', method: 'UPI', ref: '', movementId: '' });
  const [payNote, setPayNote] = useState('');
  const rec = useRef<SweepRecorder | null>(null);
  useEffect(() => () => { rec.current?.cancel(); rec.current = null; }, []);
  useEffect(() => () => { if (clipUrl) URL.revokeObjectURL(clipUrl); }, [clipUrl]);

  async function uploadCatalogue(file: File) {
    setCatalogueBusy(true); setCatalogueNote('');
    try {
      const res = await fetch('/api/inventory/catalogue', { method: 'POST', headers: { 'content-type': 'text/csv', 'x-filename': file.name }, body: file });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? 'The file could not be read.');
      setCatalogueNote(`${body.rows} products read. ${body.created} added, ${body.updated} updated${body.skipped ? `, ${body.skipped} lines skipped` : ''}.`);
      router.refresh();
    } catch (e) { setCatalogueNote(e instanceof Error ? e.message : 'The file could not be read.'); }
    finally { setCatalogueBusy(false); }
  }

  async function uploadKhatabook(file: File) {
    setKhatabookNote('Reading the ledger…');
    try {
      const res = await fetch('/api/inventory/khatabook', { method: 'POST', headers: { 'content-type': 'text/csv', 'x-filename': file.name }, body: file });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? 'The ledger could not be read.');
      setKhatabookNote(`${body.rows} entries from ${body.parties} parties, ${rupees(body.total)} on credit.`);
      router.refresh();
    } catch (e) { setKhatabookNote(e instanceof Error ? e.message : 'The ledger could not be read.'); }
  }

  async function sendClip(clip: Blob) {
    setBusy(true); setVoiceNote('');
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
      if (body.error) { setVoiceNote('It did not catch that. Try again, or pick the product below.'); return; }
      if (body.wrote) { setVoiceNote('Written against your stock.'); router.refresh(); return; }
      setVoiceNote(body.reason === 'no_product' ? 'I heard you but no product matched. Pick the product below.' : body.reason === 'no_qty' ? 'I heard you but not how many. Type the number below.' : 'I heard you but not whether it came in or went out. Pick below.');
      setPick((p) => ({ ...p, qty: String(body.intent?.qty ?? 1), direction: body.intent?.direction ?? 'in', itemId: body.intent?.itemId ?? body.intent?.candidates[0]?.id ?? '' }));
    } catch (e) {
      setVoiceNote(e instanceof Error ? e.message : 'The clip did not go through.');
    } finally { setBusy(false); }
  }

  function toggleMic() {
    if (listening) { rec.current?.stop(); rec.current = null; setListening(false); return; }
    setVoiceNote(''); setVoice(null);
    const r = new SweepRecorder({ onClip: (clip) => { void sendClip(clip); } });
    r.start().then(() => { rec.current = r; setListening(true); }).catch(() => setVoiceNote('The microphone did not open. Allow it for this site.'));
  }

  async function confirmMovement() {
    if (!voice) return;
    setBusy(true);
    try {
      const res = await fetch('/api/inventory/movement', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ itemId: pick.itemId, qty: Number(pick.qty), direction: pick.direction, transcript: voice.transcript, clip: voice.clip ?? null }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? 'That movement was not written.');
      setVoiceNote('Written against your stock.'); setVoice(null); router.refresh();
    } catch (e) { setVoiceNote(e instanceof Error ? e.message : 'That movement was not written.'); }
    finally { setBusy(false); }
  }

  async function sendPayment(e: React.FormEvent) {
    e.preventDefault();
    setPayNote('');
    try {
      const res = await fetch('/api/inventory/payment', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ amount: Number(pay.amount), payer: pay.payer, method: pay.method, ref: pay.ref, movementId: pay.movementId || undefined }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? 'The payment was not saved.');
      setPayNote(body.movementId ? 'Saved, and tied to the movement.' : 'Saved.');
      setPay({ amount: '', payer: '', method: 'UPI', ref: '', movementId: '' });
      router.refresh();
    } catch (err) { setPayNote(err instanceof Error ? err.message : 'The payment was not saved.'); }
  }

  const { items, movements, payments, docs, totals } = initial;

  return <div className={s.page}>
    <div className={s.card}>
      <div className={s.cardHead}><h2 className={s.cardTitle}>What you hold</h2><span className={s.pill}>{totals.items} products</span></div>
      <div className={s.totals}>
        <div className={s.total}><b>{totals.packs}</b><span>packs on hand</span></div>
        <div className={s.total}><b>{rupees(totals.stockValue)}</b><span>stock at cost</span></div>
        <div className={s.total}><b>{rupees(items.reduce((n, i) => n + i.qty * (i.unitPrice ?? i.unitCost), 0))}</b><span>at selling price</span></div>
      </div>
      <div className={s.form}>
        <label className={s.field}>Catalogue file, with product, quantity and cost
          <input type="file" accept=".csv,text/csv,text/plain" disabled={catalogueBusy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadCatalogue(f); e.target.value = ''; }} />
        </label>
        {catalogueNote && <p className={s.note} role="status">{catalogueNote}</p>}
      </div>
    </div>

    <div className={s.card}>
      <div className={s.cardHead}><h2 className={s.cardTitle}>Say what came in or went out</h2><span className={s.pill}>voice</span></div>
      <p className={s.note}>For example: bought two packs of masoor dal. Or: sold one pack of toor dal. It records while you speak and only sends when you tap stop.</p>
      <div className={s.voice}>
        <div className={s.voiceRow}>
          <button type="button" className={listening ? s.primary : s.outline} onClick={toggleMic} disabled={busy}>
            {listening ? <><Square size={16} /> Stop</> : <><Mic size={16} /> Speak the movement</>}
          </button>
          {busy && <span className={s.note}>Reading it…</span>}
          {clipUrl && <button type="button" className={s.outline} onClick={() => { const a = new Audio(clipUrl); void a.play().catch(() => {}); }}><Play size={15} /> Play what you said</button>}
        </div>
        {voice?.transcript && <p className={s.said}>You said: “{voice.transcript}”</p>}
        {voice?.wrote && voice.item && <p className={s.moved}>Wrote <b>{voice.movement?.direction === 'in' ? 'in' : 'out'} {voice.movement?.qty}</b> against <b>{voice.item.name}</b>. Now {voice.item.qtyAfter} packs.</p>}
        {voice && !voice.wrote && voice.transcript && <div className={s.form}>
          <label className={s.field}>Product
            <select value={pick.itemId} onChange={(e) => setPick({ ...pick, itemId: e.target.value })}>
              <option value="">Choose a product</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </label>
          <label className={s.field}>How many packs
            <input type="number" min={1} value={pick.qty} onChange={(e) => setPick({ ...pick, qty: e.target.value })} />
          </label>
          <label className={s.field}>Came in or went out
            <select value={pick.direction} onChange={(e) => setPick({ ...pick, direction: e.target.value as 'in' | 'out' })}>
              <option value="in">Came in</option>
              <option value="out">Went out</option>
            </select>
          </label>
          <div className={s.actions}><button type="button" className={s.primary} disabled={busy || !pick.itemId} onClick={() => void confirmMovement()}>Write this movement</button></div>
        </div>}
        {voiceNote && <p className={s.note} role="status">{voiceNote}</p>}
      </div>
    </div>

    <div className={s.grid}>
      <div className={s.card}>
        <div className={s.cardHead}><h2 className={s.cardTitle}>Your stock</h2><span className={s.pill}>{totals.items}</span></div>
        {items.length ? <table className={s.table}>
          <thead><tr><th>Product</th><th className={s.num}>Packs</th><th className={s.num}>Cost</th><th className={s.num}>Value</th></tr></thead>
          <tbody>{items.slice(0, 60).map((i) => <tr key={i.id}><td>{i.name}</td><td className={s.num}>{i.qty}</td><td className={s.num}>{rupees(i.unitCost)}</td><td className={s.num}>{rupees(i.value)}</td></tr>)}</tbody>
        </table> : <p className={s.note}>No stock yet. Bring your price list above and every product, quantity and cost lands here.</p>}
      </div>

      <div className={s.card}>
        <div className={s.cardHead}><h2 className={s.cardTitle}>What moved</h2><span className={s.pill}>{movements.length}</span></div>
        {movements.length ? <div className={s.list}>{movements.slice(0, 12).map((m) => <div key={m.id} className={s.row}>
          <span className={s.rowName}>{m.itemName}</span>
          <span className={s.pill + ' ' + (m.direction === 'in' ? s.pillIn : s.pillOut)}>{m.direction === 'in' ? 'in' : 'out'} {m.qty}</span>
          <span className={s.rowMeta}>{m.hasClip ? 'clip kept' : ''}{m.payment ? ' · paid' : ''}</span>
        </div>)}</div> : <p className={s.note}>Nothing has moved yet.</p>}
      </div>
    </div>

    <div className={s.card}>
      <div className={s.cardHead}><h2 className={s.cardTitle}>Money that came in</h2><Wallet size={16} /></div>
      <form className={s.form} onSubmit={(e) => void sendPayment(e)}>
        <label className={s.field}>Amount in rupees
          <input inputMode="decimal" required value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} placeholder="1200" />
        </label>
        <label className={s.field}>From
          <input value={pay.payer} onChange={(e) => setPay({ ...pay, payer: e.target.value })} placeholder="Customer or shop name" />
        </label>
        <label className={s.field}>Tie it to a movement
          <select value={pay.movementId} onChange={(e) => setPay({ ...pay, movementId: e.target.value })}>
            <option value="">The latest movement without a payment</option>
            {movements.slice(0, 10).map((m) => <option key={m.id} value={m.id}>{m.itemName}, {m.direction} {m.qty}</option>)}
          </select>
        </label>
        <div className={s.actions}><button className={s.primary} disabled={!pay.amount}>Save the payment</button></div>
        {payNote && <p className={s.note} role="status">{payNote}</p>}
      </form>
      {payments.length ? <div className={s.list}>{payments.slice(0, 8).map((p) => <div key={p.id} className={s.row}>
        <span className={s.rowName}>{rupees(p.amount)}{p.payer ? ` from ${p.payer}` : ''}</span>
        <span className={s.rowMeta}>{p.movement ? `tied to ${p.movement.itemName} ${p.movement.direction} ${p.movement.qty}` : 'not tied'}</span>
      </div>)}</div> : null}
    </div>

    <div className={s.card}>
      <div className={s.cardHead}><h2 className={s.cardTitle}>Your Khatabook</h2><span className={s.pill}>ledger</span></div>
      <p className={s.note}>Upload the udhaar export from Khatabook. It is kept as a source document, so credit sales are part of the picture and not invisible.</p>
      <div className={s.form}>
        <label className={s.field}>Khatabook export
          <input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadKhatabook(f); e.target.value = ''; }} />
        </label>
        {khatabookNote && <p className={s.note} role="status">{khatabookNote}</p>}
      </div>
      {docs.length ? <div className={s.list}>{docs.slice(0, 6).map((d) => <div key={d.id} className={s.row}>
        <span className={s.rowName}>{d.filename}</span>
        <span className={s.rowMeta}>{d.kind} · {d.rows} rows</span>
      </div>)}</div> : null}
    </div>
  </div>;
}
