'use client';

/**
 * Put the app on the home screen, from the account screen.
 *
 * The sign in page offers this once to a phone that arrived on a link. This row
 * is for the other order: someone who carried on in the browser and later
 * decided they want the icon. It says nothing when the app is already installed,
 * and it does not draw a button the browser will not fire.
 */
import { useEffect, useState } from 'react';
import { Download, Smartphone } from 'lucide-react';

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallRow() {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as Prompt);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  async function install() {
    if (!prompt) return;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setNote(choice?.outcome === 'accepted' ? 'Installed. Open it from its icon.' : 'Not installed. The browser version works the same.');
    } catch {
      setNote('The browser withdrew the prompt. Use the menu item instead.');
    } finally {
      setPrompt(null);
    }
  }

  if (installed) {
    return (
      <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ck-text-2)' }}>
        ClaimKro is installed on this device.
      </p>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 8, margin: '0 0 14px' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: 'var(--ck-text-2)' }}>
        <Smartphone size={16} /> Put ClaimKro on your home screen
      </span>
      {prompt ? (
        <button
          type="button"
          onClick={() => void install()}
          style={{
            justifySelf: 'start',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            minHeight: 40,
            padding: '0 14px',
            borderRadius: 10,
            border: '1px solid var(--ck-border)',
            background: 'var(--ck-elevated)',
            color: 'var(--ck-text)',
            font: 'inherit',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <Download size={15} /> Install app
        </button>
      ) : (
        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: 'var(--ck-text-2)' }}>
          In Chrome, open the menu and choose <b>Install app</b> or <b>Add to Home screen</b>. On an iPhone, tap{' '}
          <b>Share</b>, then <b>Add to Home Screen</b>.
        </p>
      )}
      {note ? <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ck-text-2)' }}>{note}</p> : null}
    </div>
  );
}
