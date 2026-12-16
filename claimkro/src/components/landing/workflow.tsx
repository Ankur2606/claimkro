'use client';

/**
 * The loop, as one swipe.
 *
 * Four beats: shelf, reconcile, register, gap. They live in a native horizontal
 * scroller with scroll-snap, so a thumb gets real momentum and real snapping
 * from the browser instead of a physics loop of ours, and a vertical page scroll
 * is never stolen: the scroller owns the x axis only.
 *
 * The interaction is not invented. It is the snap carousel that Shopify's Dawn
 * theme ships (assets/component-slider.css: scroll-snap-type: x mandatory,
 * scroll-snap-align: start, scroll-behavior: smooth), which is the same native
 * mechanism commerce and product galleries use: one slide per view, a hard snap,
 * a smooth programmatic scroll for the dots. What we added on top is the
 * autoplay that stops the first time a finger touches it, and the beat drawings
 * that animate only while their beat is the one on screen.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './workflow.module.css';

export type Beat = {
  label: string;
  line: string;
  figure: string;
  caption: string;
};

function Art({ index }: { index: number }) {
  if (index === 0) {
    return (
      <svg viewBox="0 0 320 200" className={styles.art} aria-hidden="true" focusable="false">
        <g className={styles.draw} pathLength={1}>
          <path d="M24 44 H296" />
          <path d="M24 148 H296" />
        </g>
        <g className={styles.fade}>
          <rect x="44" y="92" width="30" height="56" rx="2" />
          <rect x="80" y="76" width="34" height="72" rx="2" />
          <rect x="120" y="100" width="26" height="48" rx="2" />
          <rect x="152" y="84" width="32" height="64" rx="2" />
          <rect x="190" y="96" width="28" height="52" rx="2" />
          <rect x="224" y="70" width="34" height="78" rx="2" />
          <rect x="264" y="104" width="24" height="44" rx="2" />
        </g>
        <g className={styles.bracket}>
          <path d="M34 60 v-8 h10" />
          <path d="M286 60 v-8 h-10" />
          <path d="M34 132 v8 h10" />
          <path d="M286 132 v8 h-10" />
        </g>
        <line className={styles.shutter} x1="34" y1="34" x2="34" y2="158" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg viewBox="0 0 320 200" className={styles.art} aria-hidden="true" focusable="false">
        <g className={styles.draw} pathLength={1}>
          <path d="M96 40 V160" />
          <path d="M224 40 V160" />
        </g>
        <g className={styles.fade}>
          {[52, 76, 100, 124, 148].map((y, i) => (
            <rect key={`s${y}`} x="48" y={y} width="34" height="10" rx="1" />
          )).slice(0, 5)}
          {[52, 76, 100, 124, 148].map((y) => (
            <rect key={`l${y}`} x="238" y={y} width="34" height="10" rx="1" />
          ))}
        </g>
        <g className={styles.link}>
          <path d="M84 57 H238" />
          <path d="M84 81 H238" />
          <path d="M84 105 H238" />
          <path d="M84 129 H238" />
        </g>
        <g className={styles.gap}>
          <rect x="48" y="148" width="34" height="10" rx="1" />
          <rect x="238" y="148" width="34" height="10" rx="1" />
        </g>
        <g className={styles.fade}>
          <path className={styles.tick} d="M150 148 h20" />
        </g>
      </svg>
    );
  }
  if (index === 2) {
    return (
      <svg viewBox="0 0 320 200" className={styles.art} aria-hidden="true" focusable="false">
        <g className={styles.draw} pathLength={1}>
          <path d="M160 24 V172" />
          <path d="M52 172 H268" />
        </g>
        <g className={styles.fade}>
          <rect x="118" y="58" width="84" height="114" rx="2" className={styles.outline} />
          <rect x="118" y="58" width="84" height="52" className={styles.fill} />
        </g>
        <g className={styles.link}>
          <path d="M118 110 H202" />
          <path d="M202 42 v130" />
        </g>
        <g className={styles.gap}>
          <path d="M206 74 h12" />
          <path d="M206 146 h12" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 200" className={styles.art} aria-hidden="true" focusable="false">
      <g className={styles.fade}>
        <rect x="70" y="40" width="120" height="128" rx="2" className={styles.outline} />
        <rect x="70" y="40" width="120" height="94" className={styles.fill} />
      </g>
      <g className={styles.hatch}>
        <rect x="70" y="134" width="120" height="34" />
        {Array.from({ length: 9 }, (_, i) => (
          <line key={i} x1={70 + i * 15} y1="168" x2={70 + i * 15 + 34} y2="134" />
        ))}
      </g>
      <g className={styles.draw} pathLength={1}>
        <path d="M70 134 H190" />
        <path d="M190 40 V168" />
      </g>
      <g className={styles.link}>
        <path d="M206 150 V58" />
        <path d="M198 66 l8 -8 8 8" />
      </g>
    </svg>
  );
}

export function Workflow({ beats }: { beats: Beat[] }) {
  const strip = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [touched, setTouched] = useState(false);
  const [inView, setInView] = useState(false);

  const goTo = useCallback((i: number) => {
    const el = strip.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  }, []);

  // the beat on screen is the one the scroll position is nearest to
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    let raf = 0;
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const w = el.clientWidth || 1;
        const i = Math.max(0, Math.min(beats.length - 1, Math.round(el.scrollLeft / w)));
        setActive(i);
        const max = Math.max(1, el.scrollWidth - w);
        // the playhead is the strip's sibling, not its child, so the property has
        // to land on their shared parent or the fill reads its fallback forever
        const host = el.parentElement ?? el;
        host.style.setProperty('--progress', String(Math.min(1, el.scrollLeft / max)));
      });
    };
    el.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
    return () => {
      el.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
      cancelAnimationFrame(raf);
    };
  }, [beats.length]);

  // it plays itself until someone touches it, and only while it is on screen
  useEffect(() => {
    const el = strip.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (touched || !inView) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      const el = strip.current;
      if (!el) return;
      const next = (Math.round(el.scrollLeft / (el.clientWidth || 1)) + 1) % beats.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
    }, 4600);
    return () => window.clearInterval(id);
  }, [touched, inView, beats.length]);

  const stop = () => setTouched(true);

  return (
    <div className={styles.wrap} data-workflow="section" data-touched={touched ? 'yes' : 'no'}>
      <div className={styles.head}>
        <p className={styles.count}>
          <span>{String(active + 1).padStart(2, '0')}</span> / {String(beats.length).padStart(2, '0')}
        </p>
        <div className={styles.rail} role="tablist" aria-label="The four beats">
          {beats.map((b, i) => (
            <button
              key={b.label}
              type="button"
              role="tab"
              aria-selected={i === active}
              className={styles.dot}
              onClick={() => {
                stop();
                goTo(i);
              }}
            >
              <span className={styles.dotMark} aria-hidden="true" />
              <span className={styles.dotLabel}>{b.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.playhead} aria-hidden="true">
        <span className={styles.playheadBar} />
      </div>

      <div
        ref={strip}
        data-workflow="strip"
        className={styles.strip}
        onPointerDown={stop}
        onTouchStart={stop}
        onWheel={stop}
        onKeyDown={stop}
        tabIndex={0}
        role="group"
        aria-label="The loop, four beats. Swipe or use the beats above."
      >
        {beats.map((b, i) => (
          <article
            key={b.label}
            className={styles.beat}
            data-active={i === active ? 'true' : 'false'}
            aria-label={`Beat ${i + 1} of ${beats.length}: ${b.label}`}
          >
            <div className={styles.artWrap}>
              <Art index={i} />
            </div>
            <div className={styles.body}>
              <p className={styles.label}>
                <span className={styles.n}>{String(i + 1).padStart(2, '0')}</span>
                {b.label}
              </p>
              <p className={styles.line}>{b.line}</p>
              <p className={styles.figure}>{b.figure}</p>
              <p className={styles.caption}>{b.caption}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
