'use client';

/**
 * The question, answered out loud.
 *
 * A run stops on a line the reader is not sure of and asks the owner in the
 * words he uses. This is where he answers, and there are three paths because
 * the deployment and the browser differ:
 *
 *  - the recorded clip goes to /api/voice/transcribe, where the speech router
 *    calls the configured provider with the shop's own keyterms. This is the
 *    product path, and it is the one a phone browser without a recogniser
 *    still gets.
 *  - with no provider key on the server, the browser's own recogniser listens
 *    instead. No audio leaves the phone on that path.
 *  - with neither, he types it.
 *
 * The screen says which path ran, because a transcript that came from a
 * different place is a different claim. The confirm gate is the same on all
 * three: a number that was not the one read out comes back as a read back and
 * waits for a yes.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { SweepRecorder } from '@/lib/voice/recorder';
import { interpretAnswer } from '@/lib/voice/answer';
import styles from './capture.module.css';

export type AskedLine = {
  lineId: string;
  skuCode: string;
  skuName: string | null;
  qty: number;
  confidence: number;
  question: string | null;
};

type Path = 'server' | 'browser' | 'typed';

type Recogniser = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: RecogniserEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

type RecogniserEvent = {
  resultIndex: number;
  results: { length: number; [i: number]: { isFinal: boolean; [j: number]: { transcript: string } } };
};

type RecogniserWindow = {
  SpeechRecognition?: new () => Recogniser;
  webkitSpeechRecognition?: new () => Recogniser;
};

export function AskVoice({
  line,
  onResolve,
  disabled,
}: {
  line: AskedLine;
  onResolve: (qty: number | null) => void;
  disabled?: boolean;
}) {
  const [path, setPath] = useState<Path | null>(null);
  const [phase, setPhase] = useState<'idle' | 'listening' | 'thinking'>('idle');
  const [heard, setHeard] = useState<string | null>(null);
  const [heardBy, setHeardBy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const recorder = useRef<SweepRecorder | null>(null);
  const recogniser = useRef<Recogniser | null>(null);
  const pendingRef = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/voice/transcribe', { cache: 'no-store' })
      .then((r) => r.json() as Promise<{ configured?: boolean }>)
      .then((body) => {
        if (!alive) return;
        const w = window as unknown as RecogniserWindow;
        const hasBrowser = Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition);
        setPath(body.configured ? 'server' : hasBrowser ? 'browser' : 'typed');
      })
      .catch(() => {
        if (alive) setPath('typed');
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(
    () => () => {
      recorder.current?.stop();
      recogniser.current?.stop();
    },
    [],
  );

  const resolve = useCallback(
    (qty: number | null) => {
      pendingRef.current = null;
      setPending(null);
      onResolve(qty);
    },
    [onResolve],
  );

  const handle = useCallback(
    (utterance: string) => {
      setHeard(utterance);
      setPhase('idle');
      const expected = pendingRef.current ?? line.qty;
      const verdict = interpretAnswer(utterance, { qty: expected });
      if (verdict.kind === 'confirm') {
        resolve(expected);
        return;
      }
      if (verdict.kind === 'reject') {
        resolve(null);
        return;
      }
      if (verdict.kind === 'correct') {
        pendingRef.current = verdict.qty;
        setPending(verdict.qty);
        setNote(null);
        return;
      }
      setNote('Samajh nahi aaya. Phir se bolein, ya neeche likh dein.');
    },
    [line.qty, resolve],
  );

  const send = useCallback(
    async (clip: Blob) => {
      setPhase('thinking');
      recorder.current?.stop();
      recorder.current = null;
      try {
        const form = new FormData();
        form.append('audio', clip, 'answer.webm');
        form.append('keyterms', [line.skuName ?? '', line.skuCode, 'haan', 'nahi', 'confirm'].join(','));
        const response = await fetch('/api/voice/transcribe', { method: 'POST', body: form });
        const body = (await response.json()) as { text?: string; provider?: string; error?: string };
        if (!body.text) {
          setPhase('idle');
          setNote(`Koi speech provider nahi chala (${body.error ?? 'no text'}). Neeche likh dein.`);
          return;
        }
        setHeardBy(body.provider ?? 'server');
        handle(body.text);
      } catch {
        setPhase('idle');
        setNote('The clip did not reach the server. Neeche likh dein.');
      }
    },
    [handle, line.skuCode, line.skuName],
  );

  const listenInBrowser = useCallback(() => {
    const w = window as unknown as RecogniserWindow;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setPath('typed');
      setNote('This browser has no recogniser. Neeche likh dein.');
      return;
    }
    const rec = new Ctor();
    rec.lang = 'hi-IN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let finalText = '';
    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      if (interim) setHeard(interim);
    };
    rec.onerror = (event) => {
      setPhase('idle');
      setNote(
        event.error === 'not-allowed' || event.error === 'service-not-allowed'
          ? 'The microphone was refused. Neeche likh dein.'
          : 'The recogniser stopped. Neeche likh dein.',
      );
    };
    rec.onend = () => {
      recogniser.current = null;
      if (finalText.trim()) {
        setHeardBy('browser');
        handle(finalText.trim());
      } else {
        setPhase('idle');
        setNote('Kuch sunai nahi diya. Phir se bolein, ya neeche likh dein.');
      }
    };
    recogniser.current = rec;
    rec.start();
    setHeard(null);
    setNote(null);
    setPhase('listening');
  }, [handle]);

  const start = useCallback(async () => {
    setNote(null);
    setHeard(null);
    setHeardBy(null);
    if (path === 'typed') {
      setNote('Speak is not available in this browser. Neeche likh dein.');
      return;
    }
    if (path === 'browser') {
      listenInBrowser();
      return;
    }
    const rec = new SweepRecorder({ onClip: (clip) => void send(clip) });
    recorder.current = rec;
    try {
      await rec.start();
      setPhase('listening');
    } catch {
      recorder.current = null;
      setPhase('idle');
      setPath('browser');
      setNote('The microphone was refused. Bolein daba kar dobara try karein, ya neeche likh dein.');
    }
  }, [listenInBrowser, path, send]);

  const stop = useCallback(() => {
    if (path === 'browser') {
      recogniser.current?.stop();
      return;
    }
    const rec = recorder.current;
    if (!rec) return;
    rec.close();
    rec.stop();
    recorder.current = null;
    setPhase('idle');
  }, [path]);

  const submitTyped = (event: React.FormEvent) => {
    event.preventDefault();
    const text = typed.trim();
    if (!text) return;
    setTyped('');
    setHeardBy('typed');
    handle(text);
  };

  return (
    <div className={styles.ask}>
      <p className={styles.askQ}>{line.question ?? `${line.qty} ${line.skuName ?? line.skuCode} pada hai?`}</p>
      <div className={styles.askRow}>
        {phase === 'listening' ? (
          <button type="button" className={styles.askBtn} data-live="yes" onClick={stop}>
            Listening. Bolein, phir daba dein
          </button>
        ) : (
          <button
            type="button"
            className={styles.askBtn}
            onClick={() => void start()}
            disabled={disabled || phase === 'thinking' || path === null}
          >
            {phase === 'thinking' ? 'Sun rahe hain…' : 'Answer by voice'}
          </button>
        )}
        <button type="button" className={styles.under} onClick={() => resolve(null)} disabled={disabled}>
          Not on the shelf
        </button>
      </div>
      {heard && <p className={styles.askHeard}>&quot;{heard}&quot;</p>}
      {heardBy && <p className={styles.askMeta}>heard by {heardBy}</p>}
      {pending !== null && <p className={styles.askNote}>{pending} ke hisaab se. Haan bolein to register badlega, nahi bolein to wahi rehne dein.</p>}
      {note && <p className={styles.askNote}>{note}</p>}
      <form className={styles.askTyped} onSubmit={submitTyped}>
        <input
          className={styles.askInput}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Ya yahan likh dein"
          aria-label="Type the answer"
        />
        <button type="submit" className={styles.under} disabled={disabled || !typed.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
