'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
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

/**
 * A phone camera writes a JPEG several megabytes big, and a body that size never
 * reaches this route: the host refuses anything over six megabytes with an empty
 * 413, which the browser then reports as a JSON parse error. So the frame is
 * drawn down to at most 900 pixels on its long side and re-encoded as the PNG the
 * route expects, on the phone, before it leaves. The digest is taken from those
 * bytes, which are the bytes the server receives and hashes again.
 */
const MAX_SIDE = 900;
const MAX_PNG_BYTES = 1_020_000;

async function prepare(buffer: ArrayBuffer, type: string): Promise<{ image: string; sha256: string; photo: string }> {
  const url = URL.createObjectURL(new Blob([buffer], { type: type || 'image/jpeg' }));
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('The photo could not be read. Try another one.'));
      el.src = url;
    });
    // A PNG of a photograph can pass 1.1 MB even at 900 pixels, which the route
    // refuses, so the frame is drawn down again until it fits the budget.
    let side = Math.min(MAX_SIDE, Math.max(img.naturalWidth, img.naturalHeight));
    let png: Blob | null = null;
    for (let pass = 0; pass < 7; pass += 1) {
      const scale = side / Math.max(img.naturalWidth, img.naturalHeight);
      const w = Math.max(32, Math.round(img.naturalWidth * scale));
      const h = Math.max(32, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('The photo could not be prepared. Try another one.');
      ctx.drawImage(img, 0, 0, w, h);
      png = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The photo could not be prepared. Try another one.'))), 'image/png');
      });
      if (png.size <= MAX_PNG_BYTES) break;
      side = Math.round(side * 0.75);
    }
    if (!png) throw new Error('The photo could not be prepared. Try another one.');
    if (png.size > MAX_PNG_BYTES) throw new Error('That photo is too big to check. Take it again, a little further from the phone.');
    const bytes = await png.arrayBuffer();
    // A second, small copy for the account to show back: the check travels as a
    // PNG, but the record keeps a JPEG a few tens of kilobytes big.
    const thumb = await new Promise<Blob | null>((resolve) => {
      const c2 = document.createElement('canvas');
      const s2 = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
      c2.width = Math.max(1, Math.round(img.naturalWidth * s2));
      c2.height = Math.max(1, Math.round(img.naturalHeight * s2));
      const x2 = c2.getContext('2d');
      if (!x2) return resolve(null);
      x2.drawImage(img, 0, 0, c2.width, c2.height);
      c2.toBlob((b) => resolve(b), 'image/jpeg', 0.82);
    });
    const photo = thumb && thumb.size <= 400_000 ? await toDataUrl(await thumb.arrayBuffer(), 'image/jpeg') : '';
    return { image: await toDataUrl(bytes, 'image/png'), sha256: await digest(bytes), photo };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A body that is empty or not JSON is a failure with a sentence, never a raw parse error. */
async function readBody(res: Response): Promise<{ verifiedAt?: string; hash?: string; error?: string; message?: string }> {
  const text = await res.text();
  if (!text) {
    return { error: res.status === 413 ? 'That photo is too large to send. Take it again.' : 'The check did not answer. Try again.' };
  }
  try {
    return JSON.parse(text) as { verifiedAt?: string; hash?: string; error?: string; message?: string };
  } catch {
    return { error: 'The check did not answer. Try again.' };
  }
}

export function SelfieStep({ sample, storedHash, onDone, onStatus, onVerified }: { sample: boolean; storedHash?: string | null; onDone: () => void; onStatus?: (status: 'idle' | 'checking' | 'verified' | 'failed') => void; onVerified?: (at: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [shot, setShot] = useState<{ image: string; sha256: string; photo: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [verified, setVerified] = useState<{ at: string; hash: string; photo: string } | null>(null);

  async function take(file: Blob) {
    setError('');
    try {
      const buffer = await file.arrayBuffer();
      setShot(await prepare(buffer, file.type || 'image/jpeg'));
    } catch (e) {
      setError((e as Error).message);
    }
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
    onStatus?.('checking');
    try {
      const res = await fetch('/api/account/selfie', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(shot) });
      const body = await readBody(res);
      if (!res.ok || !body.verifiedAt) throw new Error(body.error || body.message || 'The photo could not be checked.');
      setVerified({ at: body.verifiedAt, hash: body.hash || shot.sha256, photo: (body as { photo?: string }).photo || shot.photo });
      onStatus?.('verified');
      onVerified?.(body.verifiedAt);
    } catch (e) {
      setError((e as Error).message);
      onStatus?.('failed');
    } finally {
      setBusy(false);
    }
  }

  if (verified) {
    const short = `${verified.hash.slice(0, 12)}…${verified.hash.slice(-8)}`;
    return <div className={s.verifiedPanel}>
      {verified.photo ? <img className={s.identityPhotoLg} src={verified.photo} alt="The photo your identity check passed on" /> : <span className={s.verifiedMark}><ShieldCheck size={20} /></span>}
      <div><b>Identity verified</b><p>Recorded on this account on {new Date(verified.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. It stays on your shop record and is not shared with a claim.</p>
        <p className={s.hashLine}>Fingerprint <code>{short}</code></p>
        <details className={s.hashMore}><summary>Full fingerprint</summary><code>{verified.hash}</code></details>
      </div>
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


/**
 * The same capture, reachable from the account screen. A merchant who skipped
 * the step during setup has to have a way back into it; without this the only
 * door is the one they already walked past.
 */
export function IdentityRow({ verifiedAt, hash, photo, sample }: { verifiedAt: string | null; hash: string | null; photo?: string | null; sample: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'idle' | 'checking' | 'verified' | 'failed'>('idle');
  const [justVerified, setJustVerified] = useState<string | null>(null);
  const stamp = justVerified ?? verifiedAt;
  const when = stamp ? new Date(stamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : null;
  // The row describes what is true now: verified with its date, or not verified
  // yet. It never claims a check is running unless one actually is.
  const label = when ? `Verified on ${when}` : status === 'checking' ? 'Checking this photo…' : 'Not verified yet';
  return <div className={s.identityBlock}>
    <div className={s.row} style={{ borderBottom: 0 }}>
      <span className={s.identityLine}>{photo ? <img className={s.identityPhoto} src={photo} alt="The photo your identity check passed on" /> : null}<span>Identity</span></span>
      {when ? <b>{label}</b> : open ? <b>{label}</b> : <button type="button" className={s.identityCta} onClick={() => setOpen(true)}>Not checked · Take the selfie</button>}
    </div>
    {/* Verified with no photo on file is a state a merchant can be in, because the
        check ran before the photo was kept. The row offers to add one rather than
        leaving a verified account with nothing to look at. */}
    {when && !photo && !open && <p className={s.note} style={{ margin: '4px 0 10px' }}>The check passed, but the photo itself was not kept. <button type="button" className={s.identityCta} onClick={() => setOpen(true)}>Add the photo</button></p>}
    {open && <SelfieStep
      sample={sample}
      storedHash={hash}
      onStatus={(next) => setStatus(next)}
      onDone={() => { setOpen(false); setStatus('idle'); router.refresh(); }}
      onVerified={(at) => setJustVerified(at)}
    />}
  </div>;
}
