'use client';

import { useEffect, useRef } from 'react';

type Theme = 'dark' | 'light';

/**
 * The appearance switch.
 *
 * The product has one of these on its profile screen, and the landing reads the
 * same way: two words, the current one lit. The choice is remembered on the
 * device and nowhere else, which is what the app tells the merchant too.
 */
export function ThemeSwitch() {
  const ref = useRef<HTMLDivElement>(null);

  const apply = (theme: Theme) => {
    const root = ref.current?.closest('.ckl') as HTMLElement | null;
    if (!root) return;
    root.setAttribute('data-ck', theme);
    ref.current?.querySelectorAll<HTMLButtonElement>('[data-theme-btn]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.themeBtn === theme));
    });
    try {
      localStorage.setItem('ckl-theme', theme);
    } catch {
      /* private mode: the switch still works for this page */
    }
  };

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem('ckl-theme');
    } catch {
      saved = null;
    }
    if (saved === 'light' || saved === 'dark') apply(saved);
  }, []);

  return (
    <div className="ckl-switch" ref={ref} role="group" aria-label="Appearance">
      <button type="button" data-theme-btn="dark" aria-pressed="true" onClick={() => apply('dark')}>
        Dark
      </button>
      <button type="button" data-theme-btn="light" aria-pressed="false" onClick={() => apply('light')}>
        Light
      </button>
    </div>
  );
}
