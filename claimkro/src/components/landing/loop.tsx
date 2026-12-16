'use client';

/**
 * The loop, shown moving. Three beats, one sticky stage, and the scroll position
 * decides which beat is on screen: the reader sets the pace, the page never
 * plays on its own.
 *
 * The state is a beat index, not a scrub. A scrub would tie the copy to the
 * wheel and make a fast scroll unreadable, so the scroll only picks the beat and
 * the transition between beats is a cross fade at --d-beat. The composition
 * changes side every beat, so the section reads as three different spreads
 * rather than three copies of one row.
 *
 * Under reduced motion there is no sticky stage at all: the beats stack and
 * every one of them is already in its finished state.
 */
import { useRef, useState } from 'react';
import { useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion';
import { LANDING } from '@/lib/landing-copy';
import styles from './landing.module.css';

export type Beat = {
  title: string;
  line: string;
  figure: string;
  /** a is copy on the left, b is copy on the right */
  side: 'a' | 'b';
  media:
    | { kind: 'phone'; src: string; alt: string; cap: [string, string] }
    | { kind: 'frame'; src: string; alt: string; cap: [string, string]; width: number; height: number }
    | { kind: 'photo'; src: string; alt: string; cap: [string, string] };
};

export function Loop({ beats }: { beats: Beat[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const i = Math.min(beats.length - 1, Math.max(0, Math.floor(v * beats.length)));
    setActive((a) => (a === i ? a : i));
  });

  return (
    <section className={`${styles.loop} ${reduce ? styles.reduce : ''}`} id="loop" aria-label={LANDING.loop.kicker}>
      <div className={styles.loopTrack} ref={ref} style={reduce ? undefined : { height: `${beats.length * 100}svh` }}>
        <div className={styles.stage}>
          <div className={styles.shell}>
            <div className={styles.stageHead}>
              <p className={styles.folio} style={{ margin: 0, borderTop: 0, paddingTop: 0 }}>
                <b>{LANDING.loop.folio[0]}</b>
                {LANDING.loop.folio[1]}
              </p>
              <div className={styles.rail} aria-hidden="true">
                {beats.map((b, i) => (
                  <b key={b.title} className={i === active ? styles.railOn : undefined} />
                ))}
              </div>
            </div>

            <div className={styles.beats}>
            {beats.map((b, i) => (
              <div
                key={b.title}
                className={`${styles.beat} ${b.side === 'b' ? styles.beatB : styles.beatA} ${
                  i === active ? styles.beatOn : ''
                } ${i === 0 ? styles.beatFirst : ''}`}
              >
                <div className={styles.beatCopy}>
                  <p className={styles.beatIndex}>
                    <i aria-hidden="true" />
                    {String(i + 1).padStart(2, '0')} of {String(beats.length).padStart(2, '0')}
                  </p>
                  <h2 className={styles.beatTitle}>{b.title}</h2>
                  <p className={styles.beatLine}>{b.line}</p>
                  <p className={styles.beatFigure}>{b.figure}</p>
                </div>

                <figure className={styles.beatFig}>
                  {b.media.kind === 'phone' ? (
                    <div className={styles.phone}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={b.media.src} alt={b.media.alt} width={780} height={1688} loading="lazy" decoding="async" />
                    </div>
                  ) : b.media.kind === 'photo' ? (
                    <div className={styles.photo}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={b.media.src} alt={b.media.alt} width={1800} height={1200} loading="lazy" decoding="async" />
                      <figcaption className={styles.frameCap}>
                        <b>{b.media.cap[0]}</b>
                        <span>{b.media.cap[1]}</span>
                      </figcaption>
                    </div>
                  ) : (
                    <div className={styles.frame}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        className={styles.frameImg}
                        src={b.media.src}
                        alt={b.media.alt}
                        width={b.media.width}
                        height={b.media.height}
                        loading="lazy"
                        decoding="async"
                      />
                      <figcaption className={styles.frameCap}>
                        <b>{b.media.cap[0]}</b>
                        <span>{b.media.cap[1]}</span>
                      </figcaption>
                    </div>
                  )}
                </figure>
              </div>
            ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
