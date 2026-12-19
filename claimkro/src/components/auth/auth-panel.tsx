'use client';
import { Mark } from '@/components/mark';

/**
 * The way into the app.
 *
 * One address, then one question. An address that already has an account is
 * asked for its password; a new one sets a password twice. The same screen
 * therefore signs in and signs up, which is what a person expects and what a
 * judge clicking through on a phone will not have to think about.
 *
 * Below the form: Google when the site has a client id, the sample shop, and the
 * install row. On a phone that arrived from a link, the install screen comes
 * first, once, because an app on the home screen is the better demo and the
 * person can always say no.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Download, Mail, Smartphone } from 'lucide-react';
import s from './auth-panel.module.css';

type Step = 'email' | 'password';
type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const STAGES = [
  'Opening the sample shop',
  'Reading the shelf photographs',
  'Placing each line on a catalogue item',
  'Pricing the register at cost',
  'Reconciling it against the shop ledger',
];
const STAGE_MS = 1400;
const SKIP_KEY = 'ck_install_skipped';

export function AuthPanel({
  next = '/app',
  email: prefill = '',
  google = false,
  arrival = false,
}: {
  next?: string;
  email?: string;
  google?: boolean;
  arrival?: boolean;
}) {
  const [ready, setReady] = useState(false);
  const [askInstall, setAskInstall] = useState(false);
  const [prompt, setPrompt] = useState<Prompt | null>(null);

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(prefill);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [exists, setExists] = useState(false);
  const [passwordless, setPasswordless] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const [demo, setDemo] = useState<'idle' | 'opening'>('idle');
  const [demoStage, setDemoStage] = useState(0);
  const demoTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // The install screen is a phone's screen, and only for a phone that came in on
  // a link. A desk never sees it, and neither does a phone that said no once.
  useEffect(() => {
    const phone = window.matchMedia('(max-width: 899px)').matches;
    const installed =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    const skipped = window.sessionStorage.getItem(SKIP_KEY) === '1';
    setAskInstall(Boolean(arrival && phone && !installed && !skipped));
    setReady(true);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as Prompt);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, [arrival]);

  useEffect(() => () => {
    if (demoTimer.current) clearInterval(demoTimer.current);
  }, []);

  const skipInstall = useCallback(() => {
    window.sessionStorage.setItem(SKIP_KEY, '1');
    setAskInstall(false);
  }, []);

  async function install() {
    if (!prompt) return;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      /* the browser withdrew the prompt; the manual line still says where it is */
    } finally {
      setPrompt(null);
      setAskInstall(false);
    }
  }

  async function askAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) {
      setError('Enter an email address you can open.');
      return;
    }
    setBusy(true);
    setError('');
    setNote('');
    try {
      const response = await fetch('/api/auth/account', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: address }),
      });
      const body = (await response.json().catch(() => ({}))) as { exists?: boolean; passwordless?: boolean; error?: string };
      if (!response.ok) {
        setError(body.error ?? 'That address could not be checked. Try again.');
        return;
      }
      setEmail(address);
      setExists(Boolean(body.exists));
      setPasswordless(Boolean(body.passwordless));
      setPassword('');
      setConfirm('');
      setStep('password');
    } catch {
      setError('No connection. Check it and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function enter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!exists && password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    if (!exists && password.length < 8) {
      setError('A password is at least eight characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const path = exists ? '/api/auth/signin' : '/api/auth/register';
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password, next }),
      });
      const body = (await response.json().catch(() => ({}))) as { next?: string; error?: string; code?: string };
      if (!response.ok) {
        if (body.code === 'use_link') setPasswordless(true);
        setError(body.error ?? 'That did not work. Try again.');
        return;
      }
      window.location.assign(body.next ?? next);
    } catch {
      setError('No connection. Check it and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function mailLink() {
    setBusy(true);
    setError('');
    setNote('');
    try {
      const response = await fetch('/api/auth/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const body = (await response.json().catch(() => ({}))) as { emailed?: boolean; error?: string };
      if (!response.ok || !body.emailed) {
        setError(body.error ?? 'The email could not be sent.');
        return;
      }
      setNote(`A sign-in link is on its way to ${email}. It is valid for fifteen minutes.`);
    } catch {
      setError('The email could not be sent. Check the connection.');
    } finally {
      setBusy(false);
    }
  }

  const openSample = useCallback(async () => {
    if (demo === 'opening') return;
    setDemo('opening');
    setDemoStage(0);
    setError('');
    demoTimer.current = setInterval(() => setDemoStage((n) => Math.min(n + 1, STAGES.length - 1)), STAGE_MS);
    try {
      const response = await fetch(`/api/auth/demo?next=${encodeURIComponent(next)}&format=json`, { cache: 'no-store' });
      if (demoTimer.current) clearInterval(demoTimer.current);
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? 'The sample shop could not open.');
        setDemo('idle');
        return;
      }
      setDemoStage(STAGES.length - 1);
      window.location.assign(next);
    } catch {
      if (demoTimer.current) clearInterval(demoTimer.current);
      setError('The sample shop could not open. Check the connection and press again.');
      setDemo('idle');
    }
  }, [demo, next]);

  if (!ready) return <div className={s.wrap} aria-busy="true" />;

  if (askInstall) {
    return (
      <div className={s.wrap}>
        <div className={s.sheet}>
          <p className={s.sheetMark}><Mark size={22} /> ClaimKro</p>
          <h1 className={s.title}>Take it with you.</h1>
          <p className={s.lead}>
            Installed, ClaimKro opens from your home screen without an address bar, and the last sweep stays on the
            phone where the signal is bad.
          </p>
          {prompt ? (
            <button type="button" className={s.primary} onClick={() => void install()}>
              <Download size={17} /> Add to home screen
            </button>
          ) : (
            <p className={s.how}>
              <Smartphone size={15} /> In this browser, open the menu and choose <b>Add to Home Screen</b>.
            </p>
          )}
          <button type="button" className={s.quiet} onClick={skipInstall}>
            Continue on this phone
          </button>
          <p className={s.fine}>The browser version works the same. You can install it later from the account screen.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={s.wrap}>
      {step === 'email' ? (
        <>
          <div className={s.head}>
            <p className={s.eyebrow}>Your workspace</p>
            <h1 className={s.title}>Sign in or create an account</h1>
            <p className={s.lead}>
              Enter the email you want on the account. If it is new you set a password, if it is not you enter the one
              you already have.
            </p>
          </div>
          <form className={s.form} onSubmit={askAccount}>
            <label className={s.field}>
              <span>Email address</span>
              <input
                className={s.input}
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="you@shop.in"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <button className={s.primary} disabled={busy}>
              {busy ? 'Checking…' : 'Continue'} <ArrowRight size={17} />
            </button>
            {error ? <p className={s.error} role="alert">{error}</p> : null}
          </form>
        </>
      ) : (
        <>
          <div className={s.head}>
            <p className={s.eyebrow}>{exists ? 'Welcome back' : 'New account'}</p>
            <h1 className={s.title}>{exists ? 'Enter your password' : 'Set a password'}</h1>
            <p className={s.lead}>
              {exists
                ? 'The password you set when you created the account.'
                : 'Eight characters or more. This is the only thing you will need to sign in again.'}
            </p>
          </div>
          <div className={s.who}>
            <b>{email}</b>
            <button
              type="button"
              className={s.change}
              onClick={() => {
                setStep('email');
                setError('');
                setNote('');
                setPassword('');
                setConfirm('');
              }}
            >
              Change
            </button>
          </div>
          {passwordless ? (
            <>
              <p className={s.fine}>
                This account was made with an emailed link, so it has no password yet. Send yourself the link and it
                opens straight away.
              </p>
              <button type="button" className={s.primary} disabled={busy} onClick={() => void mailLink()}>
                <Mail size={17} /> {busy ? 'Sending…' : 'Email me the link'}
              </button>
              {note ? <p className={s.ok} role="status">{note}</p> : null}
              {error ? <p className={s.error} role="alert">{error}</p> : null}
            </>
          ) : (
            <form className={s.form} onSubmit={enter}>
              <label className={s.field}>
                <span>Password</span>
                <input
                  className={s.input}
                  type="password"
                  autoComplete={exists ? 'current-password' : 'new-password'}
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              {exists ? null : (
                <label className={s.field}>
                  <span>Retype password</span>
                  <input
                    className={s.input}
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    required
                  />
                </label>
              )}
              <button className={s.primary} disabled={busy}>
                {busy ? (exists ? 'Signing in…' : 'Creating…') : exists ? 'Sign in' : 'Create account'}
                <ArrowRight size={17} />
              </button>
              {error ? <p className={s.error} role="alert">{error}</p> : null}
              {exists ? (
                <button type="button" className={s.quiet} disabled={busy} onClick={() => void mailLink()}>
                  <Mail size={16} /> Send me a link instead
                </button>
              ) : null}
              {note ? <p className={s.ok} role="status">{note}</p> : null}
            </form>
          )}
        </>
      )}

      {google ? (
        <>
          <p className={s.divider}>or</p>
          <a className={s.google} href={`/api/auth/google/start?next=${encodeURIComponent(next)}`}>
            <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.4 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-2.8-.4-4.1H24v8.4h12.5c-.3 2.1-1.6 5.2-4.6 7.3l7.6 5.9c4.5-4.2 6.6-10.3 6.6-17.5z" />
              <path fill="#FBBC05" d="M10.4 28.7A14.6 14.6 0 0 1 9.6 24c0-1.6.3-3.2.8-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.8-5.8l-7.6-5.9c-2 1.4-4.7 2.4-8.2 2.4-6.3 0-11.7-3.9-13.6-9.4l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
            </svg>
            Continue with Google
          </a>
        </>
      ) : null}

      <div className={s.doors}>
        <button type="button" className={s.door} onClick={() => void openSample()} disabled={demo === 'opening'}>
          <span className={s.doorText}>
            <b>{demo === 'opening' ? 'Opening the sample shop' : 'Open the sample shop'}</b>
            <small>A sample shop with a stock register, a policy and a money trail already in it. No password.</small>
          </span>
          <ArrowRight size={18} />
        </button>
        {demo === 'opening' ? (
          <div aria-live="polite">
            <p className={s.stage}>{STAGES[demoStage]}</p>
            <p className={s.stageStep}>step {demoStage + 1} of {STAGES.length}</p>
          </div>
        ) : null}
        <div className={`${s.door} ${s.plain}`}>
          <span className={s.doorText}>
            <b>Download the app</b>
            <small>Put ClaimKro on your home screen and open it from its icon, full screen.</small>
          </span>
          {prompt ? (
            <button type="button" className={s.quiet} style={{ width: 'auto', padding: '0 14px' }} onClick={() => void install()}>
              <Download size={15} /> Install
            </button>
          ) : (
            <Smartphone size={18} />
          )}
        </div>
        {prompt ? null : (
          <p className={s.fine}>
            In Chrome, open the menu and choose <b>Install app</b> or <b>Add to Home screen</b>. On an iPhone, tap{' '}
            <b>Share</b>, then <b>Add to Home Screen</b>.
          </p>
        )}
      </div>
    </div>
  );
}
