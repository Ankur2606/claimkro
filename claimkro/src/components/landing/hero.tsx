'use client';
/**
 * The hero. Dark ground, paper card, one enormous real figure.
 *
 * Written by hand for this build; the Codex pass was asked for the same
 * component and its output is recorded file by file in the build report.
 */
import { useEffect, useRef, useState } from 'react';
import { COPY } from '@/lib/copy';
import { rupees } from '@/lib/money';
import { Band } from './band';
import styles from './hero.module.css';

export type HeroProps = {
  valuePaise: number;
  lowPaise: number;
  highPaise: number;
  statedPaise: number;
  carriedPaise: number;
  deductionPaise: number;
  runAtLabel: string;
  lineCount: number;
  checks: { total: number; flagged: number };
  href?: string;
};

export function Hero(p: HeroProps) {
  const root = useRef<HTMLElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [count, setCount] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setMounted(true), []);

  // one count-up on the page, on the figure that matters, and it lands exactly
  useEffect(() => {
    if (!mounted) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCount(p.carriedPaise);
      return;
    }
    const start = performance.now();
    const dur = 1200;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setCount(Math.round(p.carriedPaise * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
      else setCount(p.carriedPaise);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mounted, p.carriedPaise]);

  // pointer: the spotlight and the line field only, one loop, stopped when quiet
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const fine = window.matchMedia('(pointer: fine)').matches;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || still) return;
    let raf = 0;
    let idle = 0;
    const target = { x: 0.5, y: 0.5 };
    const cur = { x: 0.5, y: 0.5 };
    const loop = () => {
      cur.x += (target.x - cur.x) * 0.08;
      cur.y += (target.y - cur.y) * 0.08;
      el.style.setProperty('--px', `${(cur.x * 100).toFixed(2)}%`);
      el.style.setProperty('--py', `${(cur.y * 100).toFixed(2)}%`);
      el.style.setProperty('--lfx', `${((cur.x - 0.5) * -6).toFixed(2)}px`);
      el.style.setProperty('--lfy', `${((cur.y - 0.5) * -3).toFixed(2)}px`);
      raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      window.clearTimeout(idle);
      if (!raf) raf = requestAnimationFrame(loop);
      idle = window.setTimeout(() => {
        cancelAnimationFrame(raf);
        raf = 0;
      }, 200);
    };
    const onMove = (e: PointerEvent) => {
      target.x = e.clientX / window.innerWidth;
      target.y = e.clientY / window.innerHeight;
      kick();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.clearTimeout(idle);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Authored break: "The sum insured" over "is a guess." at 1440 and 1024,
  // dropped at 390 where the measure wraps naturally.
  const h1Lines = ['The sum insured', 'is a guess.'];
  const h2Words = COPY.hero.h2.split(' ');
  const delayFor = (i: number) => `${i * 60}ms`;
  const cardDelay = (6 + h2Words.length) * 60 + 40;

  return (
    <section ref={root} className={styles.hero} aria-labelledby="hero-title">
      {/* The ruled ledger: the baseline grid made visible, one rule per 24px of
          type, plus the margin rule at 88px. It fades toward the card so the
          paper sits on a lit surface rather than floating on a pattern. */}
      <div className={styles.ledger} aria-hidden="true">
        <div className={styles.ledgerRules} />
        <div className={styles.marginRule} />
        <div className={styles.ledgerFade} />
      </div>
      <div className={styles.spotlight} aria-hidden="true" />

      <div className={`shell ${styles.inner}`}>
        <div className={styles.left}>
          {/* Mobile leads with the number, not the headline. */}
          <div className={styles.mobileNumber}>
            <div className={styles.mobileNumberLabel}>SHARMA KIRANA · REGISTER VALUE TODAY</div>
            <div className={styles.mobileNumberValue}>{rupees(p.valuePaise)}</div>
            <div className={styles.mobileNumberRange}>range {rupees(p.lowPaise)} to {rupees(p.highPaise)} · {p.lineCount} lines from 3 shelves</div>
          </div>
          <p className={styles.eyebrow}>{COPY.hero.eyebrow}</p>
          <h1 id="hero-title" className={styles.h1}>
            {h1Lines.map((line, li) => (
              <span key={line} className={styles.h1Line}>
                {line.split(' ').map((w, wi) => (
                  <span key={`${w}-${wi}`} className={styles.word} style={{ animationDelay: delayFor(li * 3 + wi) }}>
                    {w}{wi < line.split(' ').length - 1 ? '\u00A0' : ''}
                  </span>
                ))}
              </span>
            ))}
          </h1>
          <p className={styles.h2}>
            {h2Words.map((w, i) => (
              <span key={`${w}-${i}`} className={styles.word} style={{ animationDelay: delayFor(6 + i) }}>
                {w}{i < h2Words.length - 1 ? '\u00A0' : ''}
              </span>
            ))}
          </p>
          <p className={styles.lead}>{COPY.hero.lead}</p>
          <div className={styles.cta}>
            <a className="btn-cine big" href={p.href ?? '/demo'}>{COPY.hero.primary}</a>
            <a className="btn-ghost" href="#arithmetic">
              {COPY.hero.secondary}
              <span className="arrow" aria-hidden="true">→</span>
            </a>
          </div>
          <div className={styles.meta}>
            <span>{COPY.hero.meta}</span>
            <span className={styles.rule} aria-hidden="true" />
            <span className={styles.hint}>
              {COPY.hero.hint}
              {!scrolled && <span className={styles.chevron} aria-hidden="true">⌄</span>}
            </span>
          </div>
        </div>

        <div className={styles.cardWrap} style={{ animationDelay: `${cardDelay}ms` }}>
          <div className={styles.card}>
            <p className={styles.cardLabel}>{COPY.hero.cardLabel} · {p.runAtLabel}</p>
            <p className={styles.cardValue}>{rupees(p.valuePaise)}</p>
            <p className={styles.cardRange}>range {rupees(p.lowPaise)} to {rupees(p.highPaise)}</p>
            <div className={styles.band}>
              <Band gapLabel={`${((p.valuePaise - p.statedPaise) / p.valuePaise * 100).toFixed(2)}%`} lowPaise={p.lowPaise} highPaise={p.highPaise} valuePaise={p.valuePaise} statedPaise={p.statedPaise} height={170} labels progress={mounted ? 1 : 0} />
            </div>
            <p className={styles.cardLine}>
              On a total loss he carries{' '}
              <span aria-label={rupees(p.carriedPaise)}>
                <span aria-hidden="true">{rupees(count)}</span>
              </span>{' '}
              himself.
            </p>
            <p className={styles.cardDeduction}>
              On a claim for the full register value, the average clause deduction is {rupees(p.deductionPaise)}.
            </p>
            <div className={styles.cardDivider} />
            <p className={styles.cardMeta}>
              Three shelves, {p.lineCount} lines, {p.checks.total} checks.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
