'use client';
import { useState } from 'react';

/**
 * A sign out a person can find, and one that ends the session on the server:
 * the cookie is httpOnly, so this posts to the route that clears it and then
 * leaves for the front door rather than pretending a local delete was a logout.
 */
export function SignOut({ label = 'Sign out' }: { label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function out() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/signout', { method: 'POST' });
      if (!res.ok) {
        setError('The session could not be ended. Try again.');
        setBusy(false);
        return;
      }
      window.location.href = '/';
    } catch {
      setError('No connection. The session ends when the request lands.');
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="k-btn ghost" onClick={() => void out()} disabled={busy}>
        {busy ? 'Signing out' : label}
      </button>
      {error && <p className="k-err">{error}</p>}
    </>
  );
}
