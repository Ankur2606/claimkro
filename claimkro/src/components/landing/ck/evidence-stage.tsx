'use client';

import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export type StageStep = {
  n: string;
  title: string;
  body: string;
  src: string;
  alt: string;
  cap: string;
};

/**
 * The sticky stage.
 *
 * One product screen stays put while four states of the same record advance past
 * it. The steps are a real ordered list, so the argument is readable with the
 * animation off, on a phone, and by a screen reader. Pinning runs only on a wide
 * viewport with motion allowed, and it is the only scroll listener on the page:
 * the wheel is never intercepted, and only opacity and transform move.
 */
export function EvidenceStage({ steps }: { steps: StageStep[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    if (!wrap || !stage) return;

    const media = gsap.matchMedia();

    media.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const panels = gsap.utils.toArray<HTMLElement>('[data-evidence-panel]', stage);
      const items = gsap.utils.toArray<HTMLElement>('[data-evidence-step]', stage);
      if (panels.length === 0) return;

      const activate = (index: number) => {
        items.forEach((item, i) => item.setAttribute('data-active', i === index ? 'true' : 'false'));
        panels.forEach((panel, i) => panel.toggleAttribute('inert', i !== index));
      };

      gsap.set(panels.slice(1), { autoAlpha: 0, y: 8 });
      gsap.set(panels[0], { autoAlpha: 1, y: 0 });
      activate(0);

      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: wrap,
          start: 'top top',
          end: () => '+=' + window.innerHeight * 2.2,
          pin: stage,
          scrub: 0.3,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const index = Math.min(panels.length - 1, Math.max(0, Math.floor(self.progress * (panels.length - 1) + 0.15)));
            activate(index);
          },
        },
      });

      /* Each state holds before it hands over, so the first panel is still
         fully there when the pin starts, and no state is only ever seen
         mid-blend. 0.7 of hold to 0.3 of change, three times. */
      let at = 0;
      panels.forEach((panel, index) => {
        if (index === 0) return;
        const previous = panels[index - 1];
        at += 0.7;
        timeline
          .to(previous, { autoAlpha: 0, y: -8, duration: 0.3 }, at)
          .to(panel, { autoAlpha: 1, y: 0, duration: 0.3 }, at);
        at += 0.3;
      });

      return () => {
        timeline.scrollTrigger?.kill();
        timeline.kill();
      };
    });

    return () => media.revert();
  }, []);

  return (
    <div className="ckl-stage-wrap" ref={wrapRef}>
      <div className="ckl-stage" ref={stageRef}>
        <ol className="ckl-stage-steps">
          {steps.map((step, index) => (
            <li className="ckl-step" key={step.title} data-evidence-step data-active={index === 0 ? 'true' : 'false'}>
              <span className="ckl-step-n">{step.n}</span>
              <div className="ckl-step-body">
                <h3 className="ckl-h3">{step.title}</h3>
                <p>{step.body}</p>
                <figure className="ckl-step-shot">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={step.src} alt={step.alt} width={780} height={1688} loading="lazy" decoding="async" />
                  <figcaption>{step.cap}</figcaption>
                </figure>
              </div>
            </li>
          ))}
        </ol>

        <div className="ckl-stage-panels" aria-hidden="true">
          {steps.map((step) => (
            <div className="ckl-panel" key={step.title} data-evidence-panel>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={step.src} alt="" width={780} height={1688} loading="lazy" decoding="async" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
