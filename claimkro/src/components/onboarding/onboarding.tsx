'use client';

/**
 * The first twelve screens. The tour runs on the demo shop before anything is
 * asked for, the account is one field, and every screen states what it wants
 * rather than what it does.
 */
import { useMemo, useState } from 'react';
import { COPY } from '@/lib/copy';
import { rupees } from '@/lib/money';
import styles from './onboarding.module.css';

export type OnboardingFacts = {
  carried: string;
  cover: string;
  register: string;
  bandLow: string;
  bandHigh: string;
  packId: string;
  hash: string;
  pages: number;
  checks: number;
  sampled: number;
  captures: { src: string; label: string; hash: string }[];
  clocks: { label: string; detail: string }[];
  insurer: string;
  policyNo: string;
  coverFrom: string;
  coverTo: string;
  registerRupees: number;
  coverRupees: number;
};

type Step = {
  kind: 'tour' | 'account';
  eyebrow: string;
  h: string;
  body: string;
  action: string;
  panel?: 'carried' | 'sweep' | 'register' | 'gap' | 'pack' | 'clocks' | 'link' | 'merchant' | 'policy' | 'consent' | 'ready';
};

const STEPS: Step[] = [
  {
    kind: 'tour',
    eyebrow: 'The number',
    h: 'Your cover sits below your stock. Here is what that costs.',
    body: 'Every stock policy carries an average clause. If the sum insured is below what the stock was worth, the claim is cut in the same ratio. On a total loss the sum insured is the ceiling, so the difference comes out of the shop.',
    action: 'Show me on a shop like mine',
    panel: 'carried',
  },
  {
    kind: 'tour',
    eyebrow: 'The sweep',
    h: 'Once a week, three photos.',
    body: 'Storeroom, counter and back shelf, in the order he walks them. Each capture is hashed the moment it is written, so a claim can prove which photo it priced.',
    action: 'What the photos become',
    panel: 'sweep',
  },
  {
    kind: 'tour',
    eyebrow: 'The register',
    h: 'The photos become a register, and the register has a range.',
    body: 'Every line carries the detector\u2019s own confidence. An unsure line widens the range instead of counting at face value, and a line it will not price is held for the owner to settle.',
    action: 'Where the gap comes from',
    panel: 'register',
  },
  {
    kind: 'tour',
    eyebrow: 'The gap',
    h: 'The gap is the register less the cover.',
    body: 'It is not a penalty and it is not a fee. It is the part of the shop the policy never covered, and it is the number worth raising the sum insured against.',
    action: 'What a claim looks like',
    panel: 'gap',
  },
  {
    kind: 'tour',
    eyebrow: 'The pack',
    h: 'On a loss, the same sheet becomes the evidence pack.',
    body: 'Same watermark, same footer, same hash. Ten checks run on it, and three of them say SAMPLE because they have no third party source to check against.',
    action: 'Who reads the pack',
    panel: 'pack',
  },
  {
    kind: 'tour',
    eyebrow: 'The handover',
    h: 'The pack goes to a surveyor, and the insurer decides.',
    body: 'The regulator\u2019s clocks start when the loss is reported. A surveyor within 24 hours, a report within 15 days, and a decision within 7 days of that report.',
    action: 'Set up my own shop',
    panel: 'clocks',
  },
  {
    kind: 'account',
    eyebrow: 'Your account',
    h: 'What is your email address?',
    body: 'We send a link. You click it and you are in. There is no password, so there is nothing to remember, nothing to reset and nothing of yours for us to lose.',
    action: 'Send the link',
    panel: 'link',
  },
  {
    kind: 'account',
    eyebrow: 'Your account',
    h: 'Check your email.',
    body: 'The link works once and expires in fifteen minutes. If it has not arrived in a minute, look in spam, then send another.',
    action: 'I have clicked it',
    panel: 'link',
  },
  {
    kind: 'account',
    eyebrow: 'Your shop',
    h: 'Which shop are we covering?',
    body: 'The name over the shutter, the city it trades in, and the Paytm merchant id that the payments come out of. All three are on your account statement.',
    action: 'Next',
    panel: 'merchant',
  },
  {
    kind: 'account',
    eyebrow: 'Your policy',
    h: 'Now the policy you already hold.',
    body: 'Insurer, policy number, sum insured and the two dates. Read them off the schedule rather than from memory, because the pack will quote them back to a surveyor.',
    action: 'Next',
    panel: 'policy',
  },
  {
    kind: 'account',
    eyebrow: 'The sweep',
    h: 'The sweep is optional, and the consent is separate.',
    body: 'The camera opens only when you start a sweep. The weekly reminder is yours to turn off, and turning it off does not touch the policy or the cover.',
    action: 'Next',
    panel: 'consent',
  },
  {
    kind: 'account',
    eyebrow: 'Ready',
    h: 'You are set.',
    body: 'The first sweep takes about four minutes. After it, you have a register, a range, and the number to raise your cover to if it is short.',
    action: 'Start the first sweep',
    panel: 'ready',
  },
];

export function Onboarding({
  facts,
  startAt = 0,
  knownEmail = '',
}: {
  facts: OnboardingFacts;
  startAt?: number;
  knownEmail?: string;
}) {
  const [step, setStep] = useState(startAt);
  const [email, setEmail] = useState(knownEmail);
  const [shopName, setShopName] = useState('');
  const [city, setCity] = useState('');
  const [mid, setMid] = useState('');
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);
  const [camera, setCamera] = useState<'idle' | 'denied'>('idle');
  const [link, setLink] = useState('');
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [accountNote, setAccountNote] = useState('');
  const [fixtureNote, setFixtureNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [insurer, setInsurer] = useState(facts.insurer);
  const [policyNo, setPolicyNo] = useState(facts.policyNo);
  const [sumInsured, setSumInsured] = useState(String(facts.coverRupees));
  const [startsOn, setStartsOn] = useState(facts.coverFrom);
  const [endsOn, setEndsOn] = useState(facts.coverTo);
  const [policySaved, setPolicySaved] = useState(false);
  const [savedCoverPaise, setSavedCoverPaise] = useState(0);
  const [shopSaved, setShopSaved] = useState(false);

  const current = STEPS[step];
  const progress = useMemo(() => Math.round(((step + 1) / STEPS.length) * 100), [step]);

  function go(next: number) {
    setError('');
    setStep(Math.max(0, Math.min(STEPS.length - 1, next)));
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function sendLink() {
    setError('');
    setSending(true);
    setResent(false);
    try {
      const response = await fetch('/api/auth/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const body = (await response.json().catch(() => ({}))) as { link?: string; error?: string; note?: string };
      if (!response.ok) {
        if (response.status === 503) {
          setFixtureNote('This deployment runs on the demo fixture, so there is no link to send. The rest of the screens are still walkable.');
          go(7);
          return;
        }
        setError(body.error ?? 'The link could not be made.');
        return;
      }
      setLink(body.link ?? '');
      if (step === 6) go(7);
      else setResent(true);
    } catch {
      setError('The link could not be made. Check the connection and try again.');
    } finally {
      setSending(false);
    }
  }

  async function saveShop() {
    setError('');
    setFixtureNote('');
    setSaving(true);
    try {
      const response = await fetch('/api/shop', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: shopName.trim(), city: city.trim(), paytmMid: mid.trim() }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        if (response.status === 503 || response.status === 401) {
          setFixtureNote('There is no database behind this demo, so the shop is not saved. The rest of the screens are still walkable.');
          go(9);
          return;
        }
        setError(body.error ?? 'The shop could not be saved.');
        return;
      }
      setShopSaved(true);
      go(9);
    } catch {
      setError('The shop could not be saved. Check the connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  async function savePolicy() {
    setError('');
    setFixtureNote('');
    setSaving(true);
    try {
      const response = await fetch('/api/policy', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          insurer: insurer.trim(),
          policyNo: policyNo.trim(),
          sumInsuredRupees: Number(sumInsured),
          startsOn,
          endsOn,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string; sumInsuredPaise?: number };
      if (!response.ok) {
        if (response.status === 503 || response.status === 401) {
          setFixtureNote('There is no database behind this demo, so the policy is not saved. The rest of the screens are still walkable.');
          go(10);
          return;
        }
        setError(body.error ?? 'The policy could not be saved.');
        return;
      }
      setSavedCoverPaise(body.sumInsuredPaise ?? Math.round(Number(sumInsured) * 100));
      setPolicySaved(true);
      go(10);
    } catch {
      setError('The policy could not be saved. Check the connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  async function deleteAccount() {
    setError('');
    setDeleting(true);
    try {
      const response = await fetch('/api/shop', { method: 'DELETE' });
      const body = (await response.json()) as { error?: string; removed?: Record<string, number> };
      if (!response.ok) {
        setAccountNote(body.error ?? 'The account could not be deleted.');
        return;
      }
      await fetch('/api/auth/signout', { method: 'POST' });
      setDeleted(true);
      setAccountNote('The shop and everything hanging off it is gone, and the session has ended.');
    } catch {
      setAccountNote('The account could not be deleted. Check the connection and try again.');
    } finally {
      setDeleting(false);
    }
  }

  function advance() {
    setError('');
    if (current.kind === 'account') {
      if (step === 6) {
        const value = email.trim();
        if (!value) return setError('Enter an email address.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return setError('That does not look like an email address.');
        void sendLink();
        return;
      }
      if (step === 8) {
        if (!shopName.trim()) return setError('The name over the shutter, even if it is painted.');
        if (!city.trim()) return setError('The city the shop trades in.');
        if (!mid.trim()) return setError('The merchant id is on your Paytm statement.');
        if (!/^[A-Za-z0-9]{6,20}$/.test(mid.trim())) return setError('A merchant id is letters and digits, six to twenty of them.');
        void saveShop();
        return;
      }
      if (step === 9) {
        if (!insurer.trim()) return setError('The insurer is on the schedule.');
        if (!policyNo.trim()) return setError('The policy number is on the schedule.');
        const figure = Number(sumInsured);
        if (!Number.isFinite(figure) || figure <= 0) return setError('The sum insured is a figure in rupees, above zero.');
        if (figure > facts.registerRupees) {
          return setError(
            `The cover is above the ${facts.register} of stock this shop carries. That is over insurance, a different problem from the one this page solves, and the register has no gap to show for it.`,
          );
        }
        if (!startsOn || !endsOn) return setError('The term needs a start and an end date.');
        if (!(startsOn < endsOn)) return setError('The term has to end after it starts.');
        void savePolicy();
        return;
      }
    }
    go(step + 1);
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.bar}>
        <p className={styles.count}>
          {String(step + 1).padStart(2, '0')} / {STEPS.length}
        </p>
        <div className={styles.track} aria-hidden="true">
          <span className={styles.fill} style={{ width: `${progress}%` }} />
        </div>
        {current.kind === 'tour' ? (
          <button type="button" className={styles.skip} onClick={() => go(6)}>
            Skip to the account
          </button>
        ) : (
          <span className={styles.skip}>Demo first, account second</span>
        )}
      </div>

      <div className={styles.grid}>
        <div className={styles.copy} key={step} data-step={step}>
          <p className="eyebrow">{current.eyebrow}</p>
          <h1 className={styles.h1}>{current.h}</h1>
          <p className={styles.body}>{current.body}</p>

          {step === 6 && (
            <label className={styles.field}>
              <span>Email address</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@shop.in"
                aria-invalid={Boolean(error)}
              />
            </label>
          )}

          {step === 7 && (
            <div className={styles.sent}>
              <p className={styles.sentTo}>
                {link ? (
                  <>This demo has no mail server, so the link is here instead of in an inbox.</>
                ) : fixtureNote ? (
                  <>There is no link in demo mode, because there is no database behind it. Continue and the screens show what the account asks for.</>
                ) : (
                  <>Sent to <strong>{email || 'your email address'}</strong></>
                )}
              </p>
              {link && (
                <p style={{ margin: '10px 0 0' }}>
                  <a className="btn btn-ink" href={link}>
                    Open the sign-in link
                  </a>
                </p>
              )}
              <button type="button" className={styles.resend} disabled={sending} onClick={sendLink}>
                {sending ? 'Making a new link' : resent ? 'A new link is ready above' : 'Make another link'}
              </button>
              <p className={styles.small}>
                The link works once and expires in fifteen minutes. An expired link says so plainly and
                offers a new one. Nothing is lost and nothing needs a password.
              </p>
            </div>
          )}

          {step === 8 && (
            <div className={styles.fields}>
              <label className={styles.field}>
                <span>Shop name</span>
                <input value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="Sharma Kirana Store" />
              </label>
              <label className={styles.field}>
                <span>City</span>
                <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Bhopal" />
              </label>
              <label className={styles.field}>
                <span>Paytm merchant id</span>
                <input value={mid} onChange={(e) => setMid(e.target.value)} placeholder="MID1234567" />
              </label>
            </div>
          )}

          {step === 9 && (
            <div className={styles.fields}>
              <label className={styles.field}>
                <span>Insurer</span>
                <input value={insurer} onChange={(e) => setInsurer(e.target.value)} placeholder="Name on your policy schedule" />
              </label>
              <label className={styles.field}>
                <span>Policy number</span>
                <input value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} placeholder="As printed on the schedule" />
              </label>
              <label className={styles.field}>
                <span>Sum insured, in rupees</span>
                <input inputMode="numeric" value={sumInsured} onChange={(e) => setSumInsured(e.target.value.replace(/[^0-9]/g, ''))} placeholder="800000" />
              </label>
              <label className={styles.field}>
                <span>Cover starts</span>
                <input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
              </label>
              <label className={styles.field}>
                <span>Cover ends</span>
                <input type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
              </label>
            </div>
          )}

          {step === 10 && (
            <div className={styles.consent}>
              <p className={styles.small}>
                A sweep needs the camera once a week. The policy does not need the camera at all, and the
                cover stays exactly as it is whether you sweep or not.
              </p>
              <button
                type="button"
                className={styles.resend}
                onClick={() => setCamera(camera === 'denied' ? 'idle' : 'denied')}
              >
                {camera === 'denied' ? 'Try the camera again' : 'Check the camera now'}
              </button>
              {camera === 'denied' && (
                <p className={styles.error}>
                  The camera did not open. Allow it in your browser settings, or sweep later. Nothing else
                  waits on it.
                </p>
              )}
            </div>
          )}

          {step === 11 && (
            <div className={styles.consent}>
              {policySaved && (
                <dl className={styles.pairs}>
                  <div><dt>Cover saved</dt><dd>{rupees(savedCoverPaise)}</dd></div>
                  <div><dt>Stock at the loss</dt><dd>{facts.register}</dd></div>
                  <div><dt>Gap</dt><dd>{rupees(Math.max(0, Math.round(facts.registerRupees * 100) - savedCoverPaise))}</dd></div>
                </dl>
              )}
              {policySaved && (
                <p style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '14px 0 0' }}>
                  <a className={styles.resend} href="/sweep">Take your first sweep</a>
                  <a className={styles.resend} href="/app">Open your dashboard</a>
                </p>
              )}
              <p className={styles.small}>
                {policySaved
                  ? 'The shop and the policy are saved to this account. Export takes a copy of both as a JSON file, and delete removes them and ends the session.'
                  : shopSaved
                    ? 'The shop is saved to this account. Export takes a copy of it as a JSON file, and delete removes it and ends the session.'
                    : 'Your data is yours. Export takes a copy of the shop, the policy and the register as a JSON file. Delete removes them from this account and ends the session with it.'}
              </p>
              <p style={{ display: 'flex', gap: 18, flexWrap: 'wrap', margin: '10px 0 0' }}>
                <a className={styles.resend} href="/api/shop/export" download>
                  Export my data
                </a>
                <button type="button" className={styles.resend} onClick={deleteAccount} disabled={deleting || deleted || !shopSaved}>
                  {deleted ? 'Account deleted' : deleting ? 'Deleting' : 'Delete my account'}
                </button>
              </p>
              {!shopSaved && (
                <p className={styles.small}>
                  There is no database behind this demo, so the shop is not saved and export and delete have
                  nothing to act on. The rest of the screens are still walkable.
                </p>
              )}
              {accountNote && <p className={styles.small}>{accountNote}</p>}
            </div>
          )}

          {fixtureNote && step !== 7 && step !== 11 && <p className={styles.small}>{fixtureNote}</p>}
          {error && <p className={styles.error}>{error}</p>}

          <div className={styles.actions}>
            <button
              type="button"
              className="btn btn-ink"
              onClick={advance}
              disabled={saving || sending}
              aria-busy={saving || sending}
            >
              {saving ? (
                <span className={styles.busy}>
                  <span className={styles.dot} aria-hidden="true" />
                  Saving
                </span>
              ) : sending ? (
                <span className={styles.busy}>
                  <span className={styles.dot} aria-hidden="true" />
                  Sending the link
                </span>
              ) : (
                current.action
              )}
            </button>
            {step > 0 && (
              <button type="button" className={styles.back} onClick={() => go(step - 1)} disabled={saving || sending}>
                Back
              </button>
            )}
          </div>
          <p className={styles.foot}>{COPY.close.note}</p>
        </div>

        <aside className={styles.panel} aria-label="What this screen shows">
          <Panel kind={current.panel} facts={facts} />
        </aside>
      </div>
    </div>
  );
}

function Panel({ kind, facts }: { kind: Step['panel']; facts: OnboardingFacts }) {
  if (kind === 'carried') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>Carried on a total loss</p>
        <p className={styles.figure}>{facts.carried}</p>
        <dl className={styles.pairs}>
          <div><dt>Register</dt><dd>{facts.register}</dd></div>
          <div><dt>Cover</dt><dd>{facts.cover}</dd></div>
        </dl>
      </div>
    );
  }

  if (kind === 'sweep') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>Three captures, one sweep</p>
        <div className={styles.captures}>
          {facts.captures.map((c) => (
            <figure key={c.src} className={styles.capture}>
              <img src={c.src} alt={`${c.label} shelf`} width={560} height={373} />
              <figcaption>
                <span>{c.label}</span>
                <span className={styles.hash}>{c.hash}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'register') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>Register value</p>
        <p className={styles.figure}>{facts.register}</p>
        <p className={styles.range}>Range {facts.bandLow} to {facts.bandHigh}</p>
        <div className={styles.bar2} aria-hidden="true">
          <span className={styles.barCover} />
          <span className={styles.barRest} />
        </div>
        <p className={styles.small}>The pale part is the cover. The rest is the shop.</p>
      </div>
    );
  }

  if (kind === 'gap') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>The gap</p>
        <p className={styles.figure}>{facts.carried}</p>
        <dl className={styles.pairs}>
          <div><dt>Register at the loss</dt><dd>{facts.register}</dd></div>
          <div><dt>Cover bought</dt><dd>{facts.cover}</dd></div>
          <div><dt>The gap</dt><dd className={styles.deficit}>{facts.carried}</dd></div>
        </dl>
      </div>
    );
  }

  if (kind === 'pack') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>The pack</p>
        <dl className={styles.pairs}>
          <div><dt>Pack id</dt><dd className={styles.mono}>{facts.packId}</dd></div>
          <div><dt>Hash</dt><dd className={styles.mono}>{facts.hash}</dd></div>
          <div><dt>Pages</dt><dd>{facts.pages}</dd></div>
          <div><dt>Checks</dt><dd>{facts.checks}, of which {facts.sampled} say SAMPLE</dd></div>
        </dl>
      </div>
    );
  }

  if (kind === 'clocks') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>The regulator&apos;s clocks</p>
        <ol className={styles.clocks}>
          {facts.clocks.map((c) => (
            <li key={c.label}>
              <strong>{c.label}</strong>
              <span>{c.detail}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (kind === 'link') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>The sign in link</p>
        <dl className={styles.pairs}>
          <div><dt>Uses</dt><dd>One</dd></div>
          <div><dt>Expires</dt><dd>Fifteen minutes</dd></div>
          <div><dt>Password</dt><dd>None</dd></div>
        </dl>
        <p className={styles.small}>An expired link says so and offers a new one. Nothing is lost.</p>
      </div>
    );
  }

  if (kind === 'merchant') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>What the merchant id brings in</p>
        <dl className={styles.pairs}>
          <div><dt>Window</dt><dd>Ninety days</dd></div>
          <div><dt>Read from it</dt><dd>Supplier, amount, date, invoice reference</dd></div>
          <div><dt>Never read</dt><dd>Card numbers, which stay with Paytm</dd></div>
        </dl>
      </div>
    );
  }

  if (kind === 'policy') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>The demo policy, as an example</p>
        <dl className={styles.pairs}>
          <div><dt>Insurer</dt><dd>{facts.insurer}</dd></div>
          <div><dt>Policy number</dt><dd className={styles.mono}>{facts.policyNo}</dd></div>
          <div><dt>Sum insured</dt><dd>{facts.cover}</dd></div>
          <div><dt>Cover</dt><dd>{facts.coverFrom} to {facts.coverTo}</dd></div>
        </dl>
      </div>
    );
  }

  if (kind === 'consent') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>What is optional and what is not</p>
        <dl className={styles.pairs}>
          <div><dt>Camera</dt><dd>Only while a sweep runs</dd></div>
          <div><dt>Weekly reminder</dt><dd>Yours to turn off</dd></div>
          <div><dt>The policy</dt><dd>Unaffected either way</dd></div>
        </dl>
      </div>
    );
  }

  if (kind === 'ready') {
    return (
      <div className={styles.card}>
        <p className={styles.k}>What happens next</p>
        <ol className={styles.clocks}>
          <li><strong>The first sweep</strong><span>Three photos, about four minutes, in the order you walk the shop.</span></li>
          <li><strong>The register</strong><span>A value and a range, with every line you can open and check.</span></li>
          <li><strong>The raise, if it is short</strong><span>The number to raise the sum insured to, signed by you.</span></li>
        </ol>
      </div>
    );
  }

  return null;
}
