'use client';

/**
 * Sign up and sign in, one form.
 *
 * Structure and states only: the design pass owns the look. A merchant who
 * wants their own shop comes here; a stranger who wants to see the product
 * never does, because /app opens the demo shop without asking anything.
 *
 * No reset and no lockout, by scope. A wrong password says the same thing as an
 * unknown address, so this page never confirms which addresses have accounts.
 */
import { useCallback, useState } from 'react';
import Link from 'next/link';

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

  return (
    <main>
      <p>
        <Link href="/app">See the demo shop instead</Link>
      </p>
      <h1>{mode === 'signup' ? 'Open your own shop' : 'Sign in'}</h1>
      <p>
        {mode === 'signup'
          ? 'An account for a merchant who wants their own shop, their own policy and their own register.'
          : 'Back to your own shop and its register.'}
      </p>

      <form onSubmit={submit}>
        {mode === 'signup' && (
          <label>
            <span>Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
        )}
        <label>
          <span>Email address</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <label>
          <span>Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            minLength={8}
            required
          />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? 'Working' : mode === 'signup' ? 'Create the account' : 'Sign in'}
        </button>
        {error && <p role="alert">{error}</p>}
      </form>

      <p>
        {mode === 'signup' ? 'Already have an account?' : 'No account yet?'}{' '}
        <button
          type="button"
          onClick={() => {
            setMode(mode === 'signup' ? 'signin' : 'signup');
            setError(null);
          }}
        >
          {mode === 'signup' ? 'Sign in' : 'Create one'}
        </button>
      </p>
    </main>
  );
}
