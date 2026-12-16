'use client';
import { useRef } from 'react';
import Link from 'next/link';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';

export type Figures = {
  register: string;
  band: string;
  held: number;
  lines: number;
  recall: string;
  variance: string;
};

const fade = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
};

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <div>{children}</div>;
  return (
    <motion.div
      variants={fade}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.35 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

const SCREENS = [
  ['demo', 'The register'],
  ['clause', 'The clause, as arithmetic'],
  ['pack', 'The evidence pack'],
  ['sweep', 'The sweep'],
  ['proof', 'The harness trace'],
  ['start', 'Your account'],
  ['about', 'The team'],
  ['policy', 'The policy schedule'],
];

export function Landing({ figures }: { figures: Figures }) {
  const stage = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: stage, offset: ['start end', 'end start'] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.92, 1.04]);
  const y = useTransform(scrollYProgress, [0, 1], [30, -30]);

  return (
    <div className="lp">
      <header className="nav">
        <div className="shell nav-in">
          <Link href="/" className="mark">ClaimKro</Link>
          <nav className="nav-links" aria-label="Sections">
            <a href="#how">How it works</a>
            <a href="#screens">The product</a>
            <a href="/proof">The proof</a>
          </nav>
          <Link className="nav-cta" href="/start/setup">Start your shop</Link>
        </div>
      </header>

      <section className="shell hero">
        <div className="hero-copy">
          <Reveal>
            <p className="eyebrow">Stock cover for kirana shops</p>
            <h1>Insurance that matches your shelf.</h1>
            <p className="hero-sub">
              Photograph three shelves. ClaimKro prices what you hold, shows what your cover misses, and builds
              the pack a surveyor reads.
            </p>
            <div className="hero-cta">
              <Link className="btn" href="/start/setup">Start your shop</Link>
              <Link className="btn ghost" href="/demo">See the demo</Link>
            </div>
            <p className="hero-note">The demo shop is a real run. No account, nothing to set up.</p>
          </Reveal>
        </div>

        <div className="stage" ref={stage}>
          <motion.div className="phone" style={reduce ? undefined : { scale, y }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/shots/demo.png" alt="The register on a phone, showing the stock value, the cover and the gap" />
          </motion.div>
          <span className="glow" aria-hidden="true" />
        </div>
      </section>

      <section className="shell proof">
        <div className="proof-in">
          <div><b>{figures.register}</b><span>Stock in the shop, at cost</span></div>
          <div><b>{figures.band}</b><span>The range the sweep supports</span></div>
          <div><b>{figures.lines} lines, {figures.held} held</b><span>Read from three photographs</span></div>
          <div><b>{figures.recall} recall</b><span>{figures.variance} median error, thirty test shelves</span></div>
        </div>
      </section>

      <section className="steps" id="how">
        <div className="shell">
          <Reveal>
            <p className="eyebrow">How it works</p>
            <h2>Three photographs, then a number you can hand to an insurer.</h2>
          </Reveal>
          <div className="step-grid">
            <Reveal delay={0.05}>
              <div className="step">
                <span className="step-n">01</span>
                <h3>Photograph three shelves</h3>
                <p>The camera asks first. Three frames, hashed on the phone before anything moves.</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/shots/sweep.png" alt="The sweep screen, near black, one shelf framed" />
              </div>
            </Reveal>
            <Reveal delay={0.1}>
              <div className="step">
                <span className="step-n">02</span>
                <h3>Price the gap</h3>
                <p>Every line is reconciled against the payments the shop already takes, then priced at cost.</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/shots/demo.png" alt="The register, with the cover, the stock and the rupees not covered" />
              </div>
            </Reveal>
            <Reveal delay={0.15}>
              <div className="step">
                <span className="step-n">03</span>
                <h3>Seal the pack</h3>
                <p>One document, hashed and dated, that a surveyor can read without an account.</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/shots/pack.png" alt="The evidence pack screen with the shelf count and the register" />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="shell screens" id="screens">
        <Reveal>
          <h2>Eight screens. One register.</h2>
          <p>Every capture below is the product running on the demo shop, not a mockup.</p>
        </Reveal>
        <div className="rail">
          {SCREENS.map(([file, caption]) => (
            <figure key={file}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/shots/${file}.png`} alt={caption} />
              <figcaption>{caption}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="shell close">
        <div className="close-in">
          <div>
            <Reveal>
              <h2>Set your shop up in one sweep.</h2>
              <div className="hero-cta">
                <Link className="btn" href="/start/setup">Start your shop</Link>
                <Link className="btn ghost" href="/demo">See the demo</Link>
              </div>
            </Reveal>
          </div>
          <p className="team">
            <b>Team Leviathan.</b> Bhavya Pratap Singh Tomar, Ayush, Bhavya Madan. Built for the Paytm Build
            for India challenge.
          </p>
        </div>
      </section>
    </div>
  );
}
