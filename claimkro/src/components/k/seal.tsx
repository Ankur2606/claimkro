'use client';
import { useState } from 'react';

/** Sealing is a state on this device: the hash is the run's own, not a new one. */
export function SealPack({ hash }: { hash: string }) {
  const [sealed, setSealed] = useState<string | null>(null);
  if (sealed) {
    return (
      <div>
        <p className="k-btn" style={{ background: 'var(--sunk)', color: 'var(--ink)', cursor: 'default' }}>
          Sealed {sealed}
        </p>
        <p className="k-sec" style={{ marginTop: 10 }}>
          Sealed as {hash}. The hash is taken from the run, so the pack and this line cannot disagree.
        </p>
      </div>
    );
  }
  return (
    <button type="button" className="k-btn" onClick={() => setSealed(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }))}>
      Seal the pack
    </button>
  );
}
