'use client';
import { useEffect, useState } from 'react';
import s from './product.module.css';

// The choice lives on this device and nowhere else: no account field, no cookie
// the server reads, and the phone's own dark/light setting is never consulted.
// Dark is what a new device gets.
const KEY = 'ck-theme';
type Theme = 'dark' | 'light';

function apply(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'light') root.dataset.theme = 'light';
  else delete root.dataset.theme;
  root.style.colorScheme = theme;
}

export function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>('dark');
  useEffect(() => {
    const stored = localStorage.getItem(KEY);
    const now: Theme = stored === 'light' ? 'light' : 'dark';
    setTheme(now);
    apply(now);
  }, []);
  function choose(next: Theme) {
    setTheme(next);
    try { localStorage.setItem(KEY, next); } catch {}
    apply(next);
  }
  return <div className={s.themeRow}>
    <div className={s.segmented} role="group" aria-label="Appearance">
      {(['dark', 'light'] as Theme[]).map(t => <button key={t} type="button" className={s.segment} aria-pressed={theme === t} onClick={() => choose(t)}>{t === 'dark' ? 'Dark' : 'Light'}</button>)}
    </div>
    <p className={s.note}>Dark is what this app opens in. The choice is remembered on this device only.</p>
  </div>;
}
