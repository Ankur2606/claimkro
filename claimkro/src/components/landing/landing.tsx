'use client';

/**
 * The front door. Six sections, each one mounted only when it comes near the
 * viewport, so the phone is not downloading the whole page to show the top of
 * it. Every figure comes from the stored run. Nothing here explains the product
 * for longer than a line.
 */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Wordmark } from '@/components/mark';
import s from './landing.module.css';

function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setSeen(true);
            io.disconnect();
          }
        }
      },
      { rootMargin: '320px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${s.reveal} ${seen ? s.in : ''} ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {seen ? children : null}
    </div>
  );
}

/** The trail plays when it comes on screen. It is its own component so the
 *  observer runs on the element it watches rather than on a ref that is still
 *  empty when the effect first runs. */
function Trail({ steps, sharePct }: { steps: string[]; sharePct: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setBeat(steps.length + 1);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          setBeat(1);
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [steps.length]);

  useEffect(() => {
    if (beat === 0) return;
    const t = window.setTimeout(() => setBeat((b) => (b <= steps.length ? b + 1 : b)), 850);
    return () => window.clearTimeout(t);
  }, [beat, steps.length]);

  return (
    <div className={s.panel} ref={ref}>
      <ol className={s.stepListSmall}>
        {steps.map((say, i) => (
          <li key={say} className={beat > i ? s.on : undefined}>
            <span className={s.tick} aria-hidden="true" />
            {say}
          </li>
        ))}
      </ol>
      <div className={s.track} aria-hidden="true">
        <span className={s.covered} style={{ width: `${sharePct}%` }} />
        <span className={s.uncovered} style={{ width: `${100 - sharePct}%` }} />
      </div>
      <p className={s.closing} aria-live="polite">
        {beat > steps.length ? (
          <>
            That is the whole number. <em className={s.em}>No one typed it in.</em>
          </>
        ) : (
          'Working it out from the photos.'
        )}
      </p>
    </div>
  );
}

type Props = {
  register: string;
  cover: string;
  gap: string;
  sharePct: number;
  packets: number;
  captures: number;
  recall: string;
  variance: string;
  wrong: number;
  shelves: number;
  reader: string;
};

/* The proof block ships when the run it reports exists. Until then it is off,
   because a label with no number under it is a promise the page cannot keep. */
const PROOF_READY = false;

export function Landing(p: Props) {
  const [claim, setClaim] = useState<number | null>(null);
  const claimRef = useRef<HTMLOListElement | null>(null);

  const txn = [
    `${p.captures} photos saved on the phone.`,
    `${p.packets} packets read on the shelf.`,
    'Checked against the policy on file.',
    `Stock is worth ${p.register}.`,
  ];

  const claimSteps = [
    `Pack built from the ${p.captures} photos.`,
    'Surveyor has it, with every photo.',
    'Insurer decides. You do nothing.',
  ];

  useEffect(() => {
    if (claim === null) return;
    const t = window.setTimeout(() => setClaim((c) => (c !== null && c < claimSteps.length ? c + 1 : c)), 900);
    return () => window.clearTimeout(t);
  }, [claim, claimSteps.length]);

  return (
    <div className={`g ${s.page}`}>
      <header className={s.bar}>
        <Link href="/" className={s.mark} aria-label="ClaimKro">
          <Wordmark size={26} />
        </Link>
        <Link href="/app" className={s.ghost}>
          Open the app
        </Link>
      </header>

      <main>
        {/* 1. the shop, and one action */}
        <section className={s.hero}>
          <div className={s.heroCopy}>
            <p className={s.eyebrow}>
              <span className={s.dot} aria-hidden="true" />
              Live for one shop
            </p>
            <h1 className={s.h1}>
              Your shop, <em className={s.em}>counted</em> and covered.
            </h1>
            <p className={s.lede}>Three photos of the shelf. The stock at cost, and what your cover pays.</p>
            <div className={s.actions}>
              <Link href="/app" className={s.clay}>
                Try it
              </Link>
              <Link href="/proof" className={s.quiet}>
                See the numbers
              </Link>
              <Link href="/start/merchant" className={s.quiet}>
                Open a shop
              </Link>
            </div>
          </div>
          <div className={s.heroShot}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/astra/shelf.jpg" alt="A shop shelf and counter" width={1672} height={940} loading="eager" decoding="async" />
          </div>
        </section>

        {/* 2. three steps, and the line that draws itself between them */}
        <section className={s.steps} aria-label="How it works">
          <Reveal className={s.stepsInner}>
            <ol className={s.stepList}>
              <li>
                <span className={s.stepNo}>1</span>
                <h3>Photograph the shelf.</h3>
                <p>Three photos. Nothing typed.</p>
              </li>
              <li>
                <span className={s.stepNo}>2</span>
                <h3>Every packet is read and priced.</h3>
                <p>{p.packets} packets, at cost.</p>
              </li>
              <li>
                <span className={s.stepNo}>3</span>
                <h3>You see the number.</h3>
                <p>
                  {p.register}, and {p.cover} of cover.
                </p>
              </li>
            </ol>
          </Reveal>
        </section>

        {/* 3. the money trail */}
        <section className={s.trail} aria-label="The money trail">
          <Reveal className={s.trailInner}>
            <div className={s.trailCopy}>
              <h2 className={s.h2}>
                Every rupee is <em className={s.em}>traced</em>.
              </h2>
              <p className={s.body}>Photographs in, a priced register out, checked against the payments the shop already made.</p>
              <dl className={s.pair}>
                <div>
                  <dt>Cover pays</dt>
                  <dd>{p.cover}</dd>
                </div>
                <div>
                  <dt>You pay</dt>
                  <dd className={s.loss}>{p.gap}</dd>
                </div>
              </dl>
            </div>
            <Trail steps={txn} sharePct={p.sharePct} />
          </Reveal>
        </section>

        {/* 4. the claim file, behind a tap */}
        <section className={s.claim} aria-label="The claim file">
          <Reveal className={s.claimInner}>
            <div className={s.phoneShot}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/astra/phone.jpg" alt="A phone in hand at the shop counter" width={1122} height={1402} loading="lazy" decoding="async" />
            </div>
            <div className={s.claimCopy}>
              <h2 className={s.h2}>
                Then it is <em className={s.em}>filed</em>.
              </h2>
              <p className={s.body}>One tap builds the pack a surveyor reads. Every photo, every check, every line.</p>
              {claim === null ? (
                <button type="button" className={s.clay} onClick={() => setClaim(0)}>
                  File a claim
                </button>
              ) : (
                <>
                  <ol className={s.stepListSmall} ref={claimRef}>
                    {claimSteps.map((say, i) => (
                      <li key={say} className={`${claim > i ? s.on : ''} ${claim === i + 1 ? s.now : ''}`}>
                        <span className={s.tick} aria-hidden="true" />
                        {say}
                      </li>
                    ))}
                  </ol>
                  <p className={s.closing}>
                    {claim >= claimSteps.length ? (
                      <>
                        Filed. <em className={s.em}>We tell you when the insurer answers.</em>
                      </>
                    ) : (
                      'Sending it now.'
                    )}
                  </p>
                </>
              )}
            </div>
          </Reveal>
        </section>

        {/* 5. the numbers the harness measured. The block is hidden whole until
            the new run lands: four labels with nothing beside them reads as
            broken, not as pending. When it comes back it comes back complete,
            with the values and the reader name set from one place. */}
        {PROOF_READY && (
        <section className={s.proof} aria-label="What the harness measured">
          <Reveal className={s.proofInner}>
            <div className={s.proofGrid}>
              <div>
                <p className={s.proofNo}><span className={s.proofSlot} /></p>
                <p className={s.proofLabel}>of items found on the shelf</p>
              </div>
              <div>
                <p className={s.proofNo}><span className={s.proofSlot} /></p>
                <p className={s.proofLabel}>median difference from the true value</p>
              </div>
              <div>
                <p className={s.proofNo}><span className={s.proofSlot} /></p>
                <p className={s.proofLabel}>wrong items priced</p>
              </div>
              <div>
                <p className={s.proofNo}><span className={s.proofSlot} /></p>
                <p className={s.proofLabel}>test shelves run</p>
              </div>
            </div>
            <p className={s.proofReader}>Read by {p.reader}</p>
          </Reveal>
        </section>
        )}

        {/* 6. the foot */}
        <footer className={s.foot}>
          <Link href="/" className={s.footMark} aria-label="ClaimKro">
            <Wordmark size={22} />
          </Link>
          <nav className={s.footNav} aria-label="Pages">
            <Link href="/app">The app</Link>
            <Link href="/proof">Proof</Link>
            <Link href="/sources">Sources</Link>
            <Link href="/policy">Policy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/about">About</Link>
          </nav>
        </footer>
      </main>
    </div>
  );
}
