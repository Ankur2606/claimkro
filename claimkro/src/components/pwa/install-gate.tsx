'use client';

/**
 * The install gate.
 *
 * A phone browser is not an app until it is on the home screen, so a phone is
 * asked once, properly: one screen, one sentence saying what installing gives
 * them, one accent button that fires the browser's own prompt, and a quiet way
 * to carry on in the browser. Two declines and it stops asking for the session.
 *
 * A desk is never asked. The wide layout is the point there, and nobody
 * installs a desktop window to look at a product.
 *
 * If the browser has no install prompt (iOS Safari, and some Android builds)
 * the button is not shown at all, because a button that does nothing is worse
 * than a sentence saying where the menu item is.
 */
import { useEffect, useState } from 'react';
import s from './install-gate.module.css';

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };

const DECLINES_KEY = 'ck_install_declines';
const HIDE_KEY = 'ck_install_hidden';

export function InstallGate() {
  const [show, setShow] = useState(false);
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    const phone = window.matchMedia('(max-width: 899px)').matches;
    const installed =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    const declines = Number(window.sessionStorage.getItem(DECLINES_KEY) ?? '0');
    const hidden = window.sessionStorage.getItem(HIDE_KEY) === '1';
    if (!phone || installed || hidden || declines >= 2) return;

    setShow(true);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as PromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    // The prompt arrives a moment after load, or never. Give it a moment, then
    // the screen says where the menu item is instead of showing a dead button.
    const t = window.setTimeout(() => setTried(true), 1500);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.clearTimeout(t);
    };
  }, []);

  if (!show) return null;

  function decline() {
    const declines = Number(window.sessionStorage.getItem(DECLINES_KEY) ?? '0') + 1;
    window.sessionStorage.setItem(DECLINES_KEY, String(declines));
    setShow(false);
  }

  function hideForSession() {
    window.sessionStorage.setItem(HIDE_KEY, '1');
    setShow(false);
  }

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice?.outcome !== 'accepted') decline();
    else setShow(false);
    setPrompt(null);
  }

  return (
    <div className={s.gate} role="dialog" aria-modal="true" aria-labelledby="install-title">
      <div className={s.inner}>
        <p className={s.mark}>ClaimKro</p>
        <h1 id="install-title" className={s.title}>
          Put it on your home screen.
        </h1>
        <p className={s.line}>
          Installed, it opens without the address bar and keeps the last sweep on the phone, so the shelf can be
          photographed where the signal is bad.
        </p>

        {prompt ? (
          <button type="button" className={s.primary} onClick={install}>
            Add to home screen
          </button>
        ) : tried ? (
          <p className={s.how}>
            In this browser, open the menu and choose <strong>Add to Home Screen</strong>.
          </p>
        ) : null}

        <button type="button" className={s.quiet} onClick={hideForSession}>
          Continue in the browser
        </button>
      </div>
    </div>
  );
}
