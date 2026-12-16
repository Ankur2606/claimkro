'use client';

/**
 * One act, two doorways. An email address, a link that works once, a session
 * that lasts thirty days. There is no password to store and no reset to build,
 * because there is nothing to reset.
 *
 * This deployment has no mail server, so the link comes back in the response and
 * the screen shows it, with a line saying so. When a mail server exists the same
 * screen says "check your inbox" and nothing else changes.
 */
import { useState } from 'react';
import Link from 'next/link';

type Sent = { link: string; expiresAt: string };

export function EmailLink({ mode }: { mode: 'signin' | 'signup' }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<Sent | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [noAccounts, setNoAccounts] = useState(false);

  const signup = mode === 'signup';

  async function send() {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const res = await fetch('/api/auth/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const body = (await res.json()) as { link?: string; expiresAt?: string; note?: string; error?: string };
      if (res.status === 503) {
        setNoAccounts(true);
        return;
      }
      if (!res.ok || !body.link) {
        setError(body.error ?? 'The link could not be made. Try again.');
        return;
      }
      setSent({ link: body.link, expiresAt: body.expiresAt ?? '' });
      setNote(body.note ?? null);
    } catch {
      setError('No connection. The link needs one.');
    } finally {
      setBusy(false);
    }
  }

  if (noAccounts) {
    return (
      <>
        <p className="k-note">
          <b>Accounts are not switched on here</b>
          This copy of the app has no shop records behind it, so there is nothing to sign in to. The demo opens
          with no account and no email.
        </p>
        <Link className="k-btn" href="/app" style={{ marginTop: 18 }}>
          Open the demo shop
        </Link>
      </>
    );
  }

  if (sent) {
    return (
      <>
        <p className="k-ok">The link is made.</p>
        <p className="k-sec" style={{ marginTop: 8 }}>
          {note ?? 'Check the inbox for that address.'} It works once, and it lasts fifteen minutes.
        </p>
        <a className="k-btn" href={sent.link} style={{ marginTop: 18 }}>
          Open the link
        </a>
        <button
          type="button"
          className="k-btn ghost"
          style={{ marginTop: 10 }}
          onClick={() => {
            setSent(null);
            setNote(null);
          }}
        >
          Use a different address
        </button>
      </>
    );
  }

  return (
    <>
      <label className="k-field">
        <span>Email address</span>
        <input
          className="k-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@shop.in"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void send();
          }}
        />
      </label>
      <p className="k-hint">No password. We send a link that works once.</p>
      <button
        type="button"
        className="k-btn"
        style={{ marginTop: 20 }}
        onClick={() => void send()}
        disabled={busy || email.trim().length < 3}
      >
        {busy ? 'Making the link' : signup ? 'Start my shop' : 'Send the link'}
      </button>
      {error && <p className="k-err">{error}</p>}
      <p className="k-sec" style={{ marginTop: 18 }}>
        {signup ? (
          <>
            Already have a shop here?{' '}
            <Link href="/signin" style={{ borderBottom: '1px solid var(--ink)' }}>Sign in</Link>
          </>
        ) : (
          <>
            First time?{' '}
            <Link href="/signup" style={{ borderBottom: '1px solid var(--ink)' }}>Start a shop</Link>
          </>
        )}
      </p>
    </>
  );
}
