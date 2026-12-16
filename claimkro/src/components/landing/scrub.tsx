'use client';

/**
 * The sweep, scrubbed by the scroll. A pinned stage of a defined length, a
 * canvas sized to the device pixel ratio, and a numbered frame sequence drawn
 * one frame per scroll increment. Scroll back and it plays back.
 *
 * Rules it has to keep, from the brief: frames are decoded ahead of the scroll
 * rather than on it, so the scrub never waits on the network; the section has a
 * fixed scroll length so the page still has a bottom; and if the device or the
 * connection cannot hold it, the poster frame and a static register are shown
 * instead, silently, with no message.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion';
import s from './plakat.module.css';

const COUNT = 96;
const frameSrc = (i: number) => `/seq/seq-${String(i + 1).padStart(4, '0')}.webp`;

export function Scrub({ posterSrc }: { posterSrc: string }) {
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frames = useRef<HTMLImageElement[]>([]);
  const shown = useRef(0);
  const live = useRef(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });

  const draw = useCallback((i: number) => {
    const el = canvas.current;
    const img = frames.current[i];
    if (!el || !img || !img.complete || !img.naturalWidth) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
    }
    const ctx = el.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, el.width, el.height);
    const scale = Math.max(el.width / img.naturalWidth, el.height / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (el.width - dw) / 2, (el.height - dh) / 2, dw, dh);
  }, []);

  useEffect(() => {
    if (reduce) {
      setFailed(true);
      return;
    }
    let cancelled = false;
    const imgs: HTMLImageElement[] = [];
    for (let i = 0; i < COUNT; i += 1) {
      const img = new Image();
      img.decoding = 'async';
      img.src = frameSrc(i);
      imgs.push(img);
    }
    frames.current = imgs;

    const warm = imgs.slice(0, 32);
    Promise.all(warm.map((im) => im.decode().catch(() => undefined))).then(() => {
      if (cancelled) return;
      live.current = true;
      setReady(true);
      draw(0);
    });

    const giveUp = window.setTimeout(() => {
      if (!cancelled && !live.current) setFailed(true);
    }, 6000);

    const onResize = () => draw(shown.current);
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      window.clearTimeout(giveUp);
      window.removeEventListener('resize', onResize);
    };
  }, [reduce, draw]);

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    if (!live.current) return;
    const i = Math.min(COUNT - 1, Math.max(0, Math.round(v * (COUNT - 1))));
    if (i === shown.current) return;
    shown.current = i;
    draw(i);
  });

  return (
    <section className={s.scrubTrack} ref={track} aria-label="The sweep, scrubbed by the scroll">
      <div className={s.scrubStage}>
        <div className={s.scrubHead}>
          <p className={s.label}>The sweep</p>
          <p className={s.scrubLine}>One shelf, read line by line, then priced.</p>
        </div>
        {failed || !ready ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img className={s.scrubPoster} src={posterSrc} alt="A shelf of stock with every line marked and priced" />
        ) : (
          <canvas ref={canvas} className={s.scrubCanvas} aria-hidden="true" />
        )}
      </div>
    </section>
  );
}
