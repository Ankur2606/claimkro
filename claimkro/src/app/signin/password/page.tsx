'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { TopBar } from '@/components/k/chrome';

export default function SignInPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      setBusy(true);
      setError(null);
      try {
        const response = await fetch('/api/auth/signin', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password }),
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
    [email, password],
  );

  return <div className="k-page"><TopBar link="Email sign-in" href="/signin" />
  <p className="k-label" style={{marginTop:26}}>Existing account</p><h1 className="k-d2">Sign in with a password</h1>
  <form onSubmit={submit}><label className="k-field"><span>Email address</span><input className="k-input" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
  <label className="k-field"><span>Password</span><input className="k-input" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
  <button className="k-btn" style={{marginTop:20}} disabled={busy}>{busy?'Signing in…':'Sign in'}</button>{error&&<p role="alert" className="k-err">{error}</p>}</form>
  <p className="k-sec" style={{marginTop:20}}><Link href="/signin">Send a link to my email instead</Link></p></div>;
}
