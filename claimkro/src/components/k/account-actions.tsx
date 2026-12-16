'use client';
import { useState } from 'react';

/** Export is a download. Delete is a real request, and it says what came back. */
export function AccountActions({ signedIn }: { signedIn: boolean }) {
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch('/api/shop', { method: 'DELETE' });
      const body = (await res.json()) as { error?: string };
      setNote(res.ok ? 'Deleted. The session is closed and the shop is gone.' : body.error ?? 'The account could not be deleted.');
    } catch {
      setNote('The account could not be deleted. Check the connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: 8 }}>
      <a className="k-btn" href="/api/shop/export" download>Export everything</a>
      <div style={{ marginTop: 12 }}>
        <button type="button" className="k-btn ghost" onClick={remove} disabled={!signedIn || busy}>
          {busy ? 'Deleting' : 'Delete everything'}
        </button>
      </div>
      {note && <p className="k-sec" style={{ marginTop: 10 }}>{note}</p>}
      {!signedIn && (
        <p className="k-sec" style={{ marginTop: 10 }}>
          This demo has no account behind it, so delete has nothing to remove. On your own shop it removes the
          register, the photographs and the pack, and ends the session with them.
        </p>
      )}
    </div>
  );
}
