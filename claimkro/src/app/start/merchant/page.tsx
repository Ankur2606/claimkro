'use client';

/**
 * Four screens, and nothing else.
 *
 * Twelve steps is a form, and a shopkeeper on a phone abandons forms. What a
 * merchant needs before the product is useful is their shop, the cover on it,
 * and their first photographs. Everything else in the long onboarding moves
 * into the app as optional later, not a step in the way.
 *
 * Structure and states only: the design pass owns the look. Every step can
 * fail and says why in the words the server used.
 */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

type Step = 'shop' | 'cover' | 'photos' | 'done';

const rupees = (paise: number) => `Rs ${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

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
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/policy', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          insurer: insurer.trim(),
          policyNo: policyNo.trim(),
          sumInsuredRupees: Number(cover),
          startsOn,
          endsOn,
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

  return (
    <main>
      <p>
        <Link href="/app">Back to the account</Link>
      </p>
      <p>
        {step === 'shop' ? '01 / 04' : step === 'cover' ? '02 / 04' : step === 'photos' ? '03 / 04' : '04 / 04'}
      </p>

      {step === 'shop' && (
        <section>
          <h1>The shop and where it is</h1>
          <p>The name over the shutter and the city it trades in. The merchant id is on your Paytm statement.</p>
          <form onSubmit={saveShop}>
            <label>
              <span>Shop name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
            </label>
            <label>
              <span>City</span>
              <input value={city} onChange={(e) => setCity(e.target.value)} required maxLength={60} />
            </label>
            <label>
              <span>Paytm merchant id</span>
              <input value={mid} onChange={(e) => setMid(e.target.value)} required pattern="[A-Za-z0-9]{6,20}" />
            </label>
            <button type="submit" disabled={busy}>
              {busy ? 'Saving' : 'Next'}
            </button>
            {error && <p role="alert">{error}</p>}
          </form>
        </section>
      )}

      {step === 'cover' && (
        <section>
          <h1>The cover you already hold</h1>
          <p>
            The sum insured and the term are on the schedule. Everything the product says about your gap is measured
            against these two figures, so they are checked rather than trusted.
          </p>
          <form onSubmit={saveCover}>
            <label>
              <span>Insurer</span>
              <input value={insurer} onChange={(e) => setInsurer(e.target.value)} required maxLength={80} />
            </label>
            <label>
              <span>Policy number</span>
              <input value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} required maxLength={60} />
            </label>
            <label>
              <span>Sum insured, in rupees</span>
              <input value={cover} onChange={(e) => setCover(e.target.value)} inputMode="numeric" required />
            </label>
            <label>
              <span>Cover starts</span>
              <input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} required />
            </label>
            <label>
              <span>Cover ends</span>
              <input type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} required />
            </label>
            <button type="submit" disabled={busy}>
              {busy ? 'Saving' : 'Next'}
            </button>
            {error && <p role="alert">{error}</p>}
          </form>
        </section>
      )}

      {step === 'photos' && (
        <section>
          <h1>Your first photographs</h1>
          <p>
            Three frames of the shelf, taken in the app. The register is read from those pixels, and every number on
            every later screen comes from that one sweep.
          </p>
          <Link href="/sweep">Take the first sweep</Link>
          <button type="button" onClick={() => setStep('done')}>
            I will take it later
          </button>
          {note && <p>{note}</p>}
        </section>
      )}

      {step === 'done' && (
        <section>
          <h1>You are set</h1>
          {sweeps > 0 && register ? (
            <p>
              Your register is {rupees(register)} across {sweeps} {sweeps === 1 ? 'sweep' : 'sweeps'}. The account shows
              the band, the cover against it, and the money the register rests on.
            </p>
          ) : (
            <p>No sweep yet. The register starts with the first one, and nothing else on the account will guess at it.</p>
          )}
          <p>
            <Link href="/app">Open the account</Link>
          </p>
          {sweeps > 0 && (
            <p>
              <Link href="/claims">File a claim on this sweep</Link>
            </p>
          )}
          <button type="button" onClick={() => { setNote(null); void load(); }}>
            Refresh
          </button>
        </section>
      )}
    </main>
  );
}
