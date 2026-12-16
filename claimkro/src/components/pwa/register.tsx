'use client';

/**
 * Registers the service worker, and offers the install prompt when the browser
 * gives us one. Nothing here is theatre: if the browser does not support it,
 * nothing renders.
 */
import { useEffect, useState } from 'react';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }, []);
  return null;
}

export function InstallHint() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [done, setDone] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) setDone(true);
    setIos(/iphone|ipad|ipod/i.test(window.navigator.userAgent));
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (done) return null;

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') setDone(true);
    setPrompt(null);
  };

  if (prompt) {
    return (
      <button type="button" className="install-hint" onClick={install}>
        Add ClaimKro to the home screen
      </button>
    );
  }
  if (ios) {
    return (
      <p className="install-hint-note">
        On this iPhone, tap Share, then <strong>Add to Home Screen</strong>. A sweep then opens straight from the icon.
      </p>
    );
  }
  return null;
}
