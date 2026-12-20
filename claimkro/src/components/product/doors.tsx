'use client';

/**
 * The two ways in that need no email.
 *
 * The demo door opens a working sample shop in one tap. The install door puts
 * ClaimKro on the home screen. They sit at the bottom of sign in because the
 * email link is the slowest way in and the one that lands in spam.
 */
import { ArrowRight, Download, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import s from './product.module.css';

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

export function Doors() {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as Prompt);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  async function install() {
    if (!prompt || busy) return;
    setBusy(true);
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      /* the browser withdrew the prompt; the manual steps below still apply */
    } finally {
      setPrompt(null);
      setBusy(false);
    }
  }

  return (
    <div className={s.doors}>
      {/* The sample shop door stays with the install door, so a screen that
          renders Doors on its own still offers a way in with nothing to fill. */}
      <a className={s.demoDoor} href="/api/auth/demo?next=/app">
        <span>
          <b>Open the demo shop</b>
          <small>A sample shop with a stock register, a policy and a money trail already in it. No password.</small>
        </span>
        <ArrowRight size={18} />
      </a>
      <div className={s.installDoor}>
        <span>
          <b>Download the app</b>
          <small>Put ClaimKro on your home screen and open it from its icon, full screen.</small>
        </span>
        {prompt ? (
          <button type="button" className={s.outline} disabled={busy} onClick={() => void install()}>
            <Download size={16} /> {busy ? 'Opening install…' : 'Install app'}
          </button>
        ) : (
          <p className={s.note}>
            <Smartphone size={15} /> In Chrome, open the menu and choose <b>Install app</b> or <b>Add to Home screen</b>. On an
            iPhone, tap <b>Share</b>, then <b>Add to Home Screen</b>.
          </p>
        )}
      </div>
    </div>
  );
}
