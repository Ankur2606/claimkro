'use client';

/**
 * Four screens, and nothing else. Structure, states and the server's own words
 * are the build agent's; the surface is the app's: glass fields, one clay action
 * per screen, the number or the field carrying the state, and the serif only on
 * the line that closes it.
 */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Wordmark } from '@/components/mark';
import { rupees as money } from '@/lib/money';
import s from './onboard.module.css';

type Step = 'shop' | 'cover' | 'photos' | 'done';

/** One formatter for money, the app's, so the register here is the same figure
 *  to the paise as the one on the dashboard. */
const rupees = (paise: number) => money(paise);

const STEPS: Step[] = ['shop', 'cover', 'photos', 'done'];

/** dd/mm/yyyy in, yyyy-mm-dd out, so what posts is never ambiguous. */
function toIso(value: string): string | null {
  const m = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export default function MerchantOnboarding() {
  const [step, setStep] = useState<Step>('shop');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [mid, setMid] = useState('');

  const [insurer, setInsurer] = useState('Paytm General');
  const [policyNo, setPolicyNo] = useState('');
  const [cover, setCover] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');

  const [register, setRegister] = useState<number | null>(null);
  const [sweeps, setSweeps] = useState(0);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/dashboard', { cache: 'no-store' });
      if (!r.ok) return;
      const d = (await r.json()) as { sweep?: { valuation?: { registerPaise: number } | null } | null; sweeps?: number };
      setRegister(d.sweep?.valuation?.registerPaise ?? null);
      setSweeps(d.sweeps ?? 0);
    } catch {
      /* the done screen simply shows less */
    }
  }, []);

  useEffect(() => {
    if (step === 'done') void load();
  }, [load, step]);

  const saveShop = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/shop', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), city: city.trim(), paytmMid: mid.trim() }),
      });
      const body = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) {
        setError(body.error ?? 'The shop could not be saved.');
        return;
      }
      setStep('cover');
    } catch {
      setError('The shop could not be saved. Check the connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const saveCover = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const starts = toIso(startsOn);
    const ends = toIso(endsOn);
    if (!starts || !ends) {
      setError('Write the dates as dd/mm/yyyy, for example 01/04/2026.');
      return;
    }
    setBusy(true);
    try {
      const r = await fetch('/api/policy', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          insurer: insurer.trim(),
          policyNo: policyNo.trim(),
          sumInsuredRupees: Number(cover),
          startsOn: starts,
          endsOn: ends,
        }),
      });
      const body = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) {
        setError(body.error ?? 'The policy could not be saved.');
        return;
      }
      setStep('photos');
    } catch {
      setError('The policy could not be saved. Check the connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const at = STEPS.indexOf(step);

  return (
    <div className={`g ${s.page}`}>
      <header className={s.bar}>
        <Link href="/" className={s.mark} aria-label="ClaimKro">
          <Wordmark size={24} />
        </Link>
      </header>

      <main className={s.shell}>
        <div className={s.progress}>
          <div className={s.marks} aria-hidden="true">
            {STEPS.map((k, i) => (
              <span key={k} className={i <= at ? s.markOn : undefined} />
            ))}
          </div>
          <span className={s.count}>{at + 1} of 4</span>
        </div>

        {step === 'shop' && (
          <section className={s.card}>
            <h1 className={s.h1}>The shop</h1>
            <form onSubmit={saveShop} className={s.form}>
              <label className={s.field}>
                <span>Shop name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="organization" />
              </label>
              <label className={s.field}>
                <span>City</span>
                <input value={city} onChange={(e) => setCity(e.target.value)} required maxLength={60} autoComplete="address-level2" />
              </label>
              <label className={s.field}>
                <span>Paytm merchant id</span>
                <input value={mid} onChange={(e) => setMid(e.target.value)} required pattern="[A-Za-z0-9]{6,20}" autoCapitalize="characters" spellCheck={false} />
                <small>On your Paytm statement.</small>
              </label>
              <button type="submit" className={s.clay} disabled={busy}>
                {busy ? 'Saving' : 'Next'}
              </button>
              {error && (
                <p role="alert" className={s.error}>
                  {error}
                </p>
              )}
            </form>
          </section>
        )}

        {step === 'cover' && (
          <section className={s.card}>
            <h1 className={s.h1}>The cover you hold</h1>
            <form onSubmit={saveCover} className={s.form}>
              <label className={s.field}>
                <span>Insurer</span>
                <input value={insurer} onChange={(e) => setInsurer(e.target.value)} required maxLength={80} />
              </label>
              <label className={s.field}>
                <span>Policy number</span>
                <input value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} required maxLength={60} />
              </label>
              <label className={s.field}>
                <span>Sum insured, in rupees</span>
                <input value={cover} onChange={(e) => setCover(e.target.value)} inputMode="numeric" required placeholder="800000" />
              </label>
              <div className={s.two}>
                <label className={s.field}>
                  <span>Cover starts</span>
                  <input value={startsOn} onChange={(e) => setStartsOn(e.target.value)} inputMode="numeric" placeholder="dd/mm/yyyy" autoComplete="off" required />
                </label>
                <label className={s.field}>
                  <span>Cover ends</span>
                  <input value={endsOn} onChange={(e) => setEndsOn(e.target.value)} inputMode="numeric" placeholder="dd/mm/yyyy" autoComplete="off" required />
                </label>
              </div>
              <button type="submit" className={s.clay} disabled={busy}>
                {busy ? 'Saving' : 'Next'}
              </button>
              {error && (
                <p role="alert" className={s.error}>
                  {error}
                </p>
              )}
            </form>
          </section>
        )}

        {step === 'photos' && (
          <section className={s.card}>
            <h1 className={s.h1}>Your first photos</h1>
            <p className={s.state}>Three frames of the shelf. Every number after this comes from them.</p>
            <div className={s.actions}>
              <Link href="/sweep" className={s.clay}>
                Take the first sweep
              </Link>
              <button type="button" className={s.quiet} onClick={() => setStep('done')}>
                Later
              </button>
            </div>
            {note && <p className={s.state}>{note}</p>}
          </section>
        )}

        {step === 'done' && (
          <section className={s.card}>
            <h1 className={s.h1}>You are set</h1>
            {sweeps > 0 && register ? (
              <>
                <p className={s.figure}>{rupees(register)}</p>
                <p className={s.state}>
                  Your register, across {sweeps} {sweeps === 1 ? 'sweep' : 'sweeps'}.
                </p>
              </>
            ) : (
              <p className={s.state}>No sweep yet. The register starts with the first one.</p>
            )}
            <div className={s.actions}>
              <Link href="/app" className={s.clay}>
                Open the app
              </Link>
              {sweeps > 0 && (
                <Link href="/claims" className={s.quiet}>
                  File a claim
                </Link>
              )}
            </div>
            <p className={s.closing}>
              Nothing here is <em className={s.em}>guessed</em>.
            </p>
          </section>
        )}

        <p className={s.foot}>
          <Link href="/app" className={s.footLink}>
            Back to the app
          </Link>
        </p>
      </main>
    </div>
  );
}
