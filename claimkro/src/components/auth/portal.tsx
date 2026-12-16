'use client';

/**
 * The portal: one field, one button, and a link that is both the sign in and the
 * app. Nothing else is asked for, because an email address is the only thing
 * between a stranger and the product.
 *
 * Three states, and none of them assumes anything the server has not said:
 *   sent      the server mailed the link, so the screen says check the inbox and
 *             offers nothing else
 *   link      the server could not mail it, so the screen hands the link over and
 *             says so plainly
 *   failed    the request itself did not work
 *
 * The response never says whether the address already has an account, and this
 * screen never asks.
 */
import { useState } from 'react';
import Link from 'next/link';

type State =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'link'; link: string }
  | { kind: 'failed'; message: string };

export function Portal({ heading = 'Open your shop' }: { heading?: string }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function send() {
    setState({ kind: 'sending' });
    try {
      const res = await fetch('/api/auth/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as { link?: string; emailed?: boolean; error?: string };
      if (!res.ok) {
        setState({ kind: 'failed', message: body.error ?? 'That did not work. Try again.' });
        return;
      }
      if (body.emailed) {
        setState({ kind: 'sent' });
        return;
      }
      if (body.link) {
        setState({ kind: 'link', link: body.link });
        return;
      }
      setState({ kind: 'failed', message: 'No link came back. Try again.' });
    } catch {
      setState({ kind: 'failed', message: 'No connection. The link needs one.' });
    }
  }

  if (state.kind === 'sent') {
    return (
      <>
        <p className="k-ok"><b>Check your inbox.</b></p>
        <p className="k-sec" style={{ marginTop: 8 }}>
          The link signs you in and opens the app. It works once, and it lasts fifteen minutes. If it has not
          arrived in a minute, look in the spam folder, then ask for another.
        </p>
        <button type="button" className="k-btn ghost" style={{ marginTop: 14 }} onClick={() => setState({ kind: 'idle' })}>
          Send another link
        </button>
      </>
    );
  }

  if (state.kind === 'link') {
    return (
      <>
        <p className="k-note">
          <b>This copy of the app cannot send mail</b>
          So here is the link instead. It signs you in and opens the app, and on a phone you can install it from
          there.
        </p>
        <a className="k-btn" href={state.link} style={{ marginTop: 16 }}>
          Open the app and sign in
        </a>
        <p className="k-hint">The link works once, and it lasts fifteen minutes.</p>
      </>
    );
  }

  return (
    <>
      <h1 className="k-d2" style={{ marginTop: 10 }}>{heading}</h1>
      <p className="k-sec" style={{ marginTop: 10 }}>
        One email address. We send a link that signs you in and opens the app, and on a phone it can be installed
        from there. No password.
      </p>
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
      <button
        type="button"
        className="k-btn"
        style={{ marginTop: 20 }}
        onClick={() => void send()}
        disabled={state.kind === 'sending' || email.trim().length < 3}
      >
        {state.kind === 'sending' ? 'Making the link' : 'Send the link'}
      </button>
      {state.kind === 'failed' && <p className="k-err">{state.message}</p>}
      <p className="k-sec" style={{ marginTop: 18 }}>
        Already have a shop here?{' '}
        <Link href="/signin" style={{ borderBottom: '1px solid var(--ink)' }}>Sign in</Link>
      </p>
    </>
  );
}
