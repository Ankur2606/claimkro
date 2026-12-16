'use client';

/**
 * Sign up and sign in, one form.
 *
 * A merchant who wants their own shop comes here; a stranger who wants to see
 * the product never does, because /app opens the demo shop without asking
 * anything. No reset and no lockout, by scope: a wrong password says the same
 * thing as an unknown address, so this page never confirms which addresses have
 * accounts.
 */
import { useCallback, useState } from 'react';
import Link from 'next/link';
import { TopBar } from '@/components/k/chrome';

export default function SignInPage() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      setBusy(true);
      setError(null);
      try {
        const response = await fetch(mode === 'signup' ? '/api/auth/signup' : '/api/auth/signin', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password, name: name.trim() }),
        });
        const body = (await response.json().catch(() => ({}))) as { error?: string; next?: string };
        if (!response.ok) {
          setError(body.error ?? 'That did not work.');
          return;
        }
        window.location.href = body.next ?? '/app';
      } catch {
        setError('That did not work. Check the connection and try again.');
      } finally {
        setBusy(false);
      }
    },
    [email, mode, name, password],
  );

  const signup = mode === 'signup';

  return (
    <div className="k-page">
      <TopBar link="The demo" href="/app" />

      <p className="k-label" style={{ marginTop: 26 }}>Your account</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>{signup ? 'Open your own shop' : 'Sign in'}</h1>
      <p className="k-sec" style={{ marginTop: 10 }}>
        {signup
          ? 'Your own shop, your own policy and your own register, held under this address.'
          : 'Back to your own shop and its register.'}
      </p>

      <form onSubmit={submit}>
        {signup && (
          <label className="k-field">
            <span>Your name</span>
            <input className="k-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
        )}
        <label className="k-field">
          <span>Email address</span>
          <input
            className="k-input"
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <label className="k-field">
          <span>Password</span>
          <input
            className="k-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signup ? 'new-password' : 'current-password'}
            minLength={8}
            required
          />
        </label>
        <p className="k-hint">At least eight characters. There is no reset by email yet, so keep it somewhere safe.</p>

        <button type="submit" className="k-btn" style={{ marginTop: 20 }} disabled={busy}>
          {busy ? 'Working' : signup ? 'Create the account' : 'Sign in'}
        </button>
        {error && <p className="k-err" role="alert">{error}</p>}
      </form>

      <p className="k-sec" style={{ marginTop: 20 }}>
        {signup ? 'Already have an account?' : 'No account yet?'}{' '}
        <button
          type="button"
          onClick={() => {
            setMode(signup ? 'signin' : 'signup');
            setError(null);
          }}
          style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: 'var(--ink)', borderBottom: '1px solid var(--ink)', cursor: 'pointer' }}
        >
          {signup ? 'Sign in' : 'Create one'}
        </button>
      </p>

      <p className="k-sec" style={{ marginTop: 26 }}>
        <Link href="/app" style={{ borderBottom: '1px solid var(--ink)' }}>Open the demo shop</Link> with no account.
      </p>
    </div>
  );
}
