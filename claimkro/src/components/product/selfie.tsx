'use client';
import { useRef, useState } from 'react';
import { Camera, Check, ShieldCheck } from 'lucide-react';
import s from './product.module.css';

/**
 * The identity step. The camera opens, the frame is captured, its fingerprint is
 * computed on the phone before it leaves, and the server checks the same digest
 * on arrival. Passing records the moment on the account, so "verified" is a fact
 * about the shop rather than a flag in this browser.
 */
async function digest(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function toDataUrl(buffer: ArrayBuffer, type: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('The photo could not be read.'));
    reader.readAsDataURL(new Blob([buffer], { type }));
  });
}

export function SelfieStep({ sample, onDone }: { sample: boolean; onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [shot, setShot] = useState<{ image: string; sha256: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [verified, setVerified] = useState<string | null>(null);

  async function take(file: Blob) {
    setError('');
    const buffer = await file.arrayBuffer();
    setShot({ image: await toDataUrl(buffer, file.type || 'image/jpeg'), sha256: await digest(buffer) });
  }

  async function useSample() {
    setBusy(true);
    try {
      const res = await fetch('/people/kyc-selfie.png');
      if (!res.ok) throw new Error('The sample photo is not available.');
      await take(await res.blob());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    if (!shot) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/account/selfie', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(shot) });
      const body = (await res.json()) as { verifiedAt?: string; message?: string };
      if (!res.ok || !body.verifiedAt) throw new Error(body.message || 'The photo could not be checked.');
      setVerified(body.verifiedAt);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (verified) {
    return <div className={s.verifiedPanel}>
      <span className={s.verifiedMark}><ShieldCheck size={20} /></span>
      <div><b>Identity verified</b><p>Recorded on this account on {new Date(verified).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. It stays on your shop record and is not shared with a claim.</p></div>
      <button type="button" className={s.primary} onClick={onDone}>Continue <Check size={16} /></button>
    </div>;
  }

  return <div className={s.selfieRow}>
    <div className={s.selfieFrame}>
      {shot ? <img src={shot.image} alt="The selfie you just took" /> : <div className={s.selfieEmpty}><Camera size={22} /><span>No photo yet</span></div>}
    </div>
    <div className={s.selfieSide}>
      <input ref={input} type="file" accept="image/*" capture="user" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void take(f); }} />
      <button type="button" className={s.primary} disabled={busy} onClick={() => input.current?.click()}><Camera size={17} /> {shot ? 'Take it again' : 'Open camera'}</button>
      {sample && <button type="button" className={s.outline} disabled={busy} onClick={useSample}>Use the sample selfie</button>}
      {shot && <button type="button" className={s.outline} disabled={busy} onClick={check}>{busy ? 'Checking…' : 'Check this photo'}</button>}
      <p className={s.note}>Face and shoulders, in the light. The fingerprint of this photo is checked on arrival, and the date is kept on your shop record.</p>
      {error && <p className={s.notice}>{error}</p>}
    </div>
  </div>;
}
