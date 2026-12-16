'use client';

/**
 * The real camera path.
 *
 * Primary route: a file input with capture="environment". On a phone this opens
 * the camera app directly, in the rear camera, and hands back the full resolution
 * frame the sensor took. That is the route that matters: it works on iOS Safari,
 * on Android Chrome, and inside an installed PWA, and it does not need a
 * permission prompt of our own.
 *
 * Secondary route: getUserMedia, used only as a viewfinder when someone wants to
 * see the frame before they take it. Its output is drawn through a canvas, so it
 * is capped at the video track's resolution.
 *
 * Every capture is hashed here, in the browser, with SHA-256 over the file's own
 * bytes. The hash is what the pack names; it is computed before anything leaves
 * the phone, so a claim can prove which photograph it priced.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './capture.module.css';

export type Slot = { key: string; label: string; note: string };

export const SLOTS: Slot[] = [
  { key: 'storeroom', label: 'Storeroom', note: 'The back room, first of three. Fill the frame, two metres back.' },
  { key: 'counter', label: 'Counter', note: 'What is behind the till, at eye level.' },
  { key: 'back shelf', label: 'Back shelf', note: 'The shelf you cannot walk round. If it is too deep for one frame, record a video instead.' },
];

export type Capture = {
  key: string;
  url: string;
  bytes: number;
  hash: string;
  width: number;
  height: number;
  at: string;
  source: 'camera' | 'viewfinder' | 'file';
};

async function sha256(file: Blob): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function size(url: string): Promise<{ width: number; height: number }> {
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => undefined);
  return { width: img.naturalWidth || 0, height: img.naturalHeight || 0 };
}

function SlotCard({
  slot,
  capture,
  onCapture,
  onClear,
}: {
  slot: Slot;
  capture?: Capture;
  onCapture: (c: Capture) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const stopLive = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLive(false);
  }, []);

  useEffect(() => stopLive, [stopLive]);

  const record = useCallback(
    async (blob: Blob, source: Capture['source']) => {
      setBusy(true);
      try {
        const [hash, url] = [await sha256(blob), URL.createObjectURL(blob)];
        const dim = await size(url);
        onCapture({
          key: slot.key,
          url,
          bytes: blob.size,
          hash,
          width: dim.width,
          height: dim.height,
          at: new Date().toISOString(),
          source,
        });
        setError(null);
      } catch {
        setError('This browser would not hash the file. The capture is still on the phone.');
      } finally {
        setBusy(false);
      }
    },
    [onCapture, slot.key],
  );

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    await record(file, 'camera');
    if (inputRef.current) inputRef.current.value = '';
  };

  const openLive = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
        audio: false,
      });
      streamRef.current = stream;
      setLive(true);
      setError(null);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      setError('The live viewfinder is not available here. The camera button above still opens the camera app.');
      setLive(false);
    }
  };

  const shoot = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    stopLive();
    if (blob) await record(blob, 'viewfinder');
  };

  return (
    <li className={styles.slot} data-captured={capture ? 'yes' : 'no'}>
      <div className={styles.frame}>
        {capture ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={capture.url} alt={`${slot.label} capture`} className={styles.shot} />
        ) : live ? (
          <video ref={videoRef} className={styles.shot} playsInline muted />
        ) : (
          <div className={styles.empty} aria-hidden="true">
            <span className={styles.emptyMark} />
          </div>
        )}
      </div>

      <div className={styles.body}>
        <p className={styles.label}>{slot.label}</p>
        {capture ? (
          <>
            <p className={styles.meta}>
              {capture.width}×{capture.height} · {(capture.bytes / 1024).toFixed(0)} KB · {capture.source}
            </p>
            <p className={styles.hash} title={capture.hash}>{capture.hash.slice(0, 16)}…</p>
            <button type="button" className={styles.link} onClick={onClear}>
              Retake
            </button>
          </>
        ) : (
          <>
            <p className={styles.note}>{slot.note}</p>
            <div className={styles.actions}>
              {live ? (
                <button type="button" className={styles.primary} onClick={() => void shoot()} disabled={busy}>
                  {busy ? 'Hashing…' : 'Take the frame'}
                </button>
              ) : (
                <label className={styles.primary}>
                  {busy ? 'Hashing…' : 'Open the camera'}
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className={styles.input}
                    onChange={(e) => void onFile(e.target.files?.[0])}
                  />
                </label>
              )}
              {live ? (
                <button type="button" className={styles.secondary} onClick={stopLive}>
                  Close
                </button>
              ) : (
                <button type="button" className={styles.secondary} onClick={() => void openLive()}>
                  Viewfinder
                </button>
              )}
            </div>
            {error && <p className={styles.error}>{error}</p>}
          </>
        )}
      </div>
    </li>
  );
}

export function SweepCapture() {
  const [captures, setCaptures] = useState<Record<string, Capture>>({});
  const done = SLOTS.filter((s) => captures[s.key]).length;

  return (
    <div className={styles.wrap}>
      <ol className={styles.list}>
        {SLOTS.map((slot) => (
          <SlotCard
            key={slot.key}
            slot={slot}
            capture={captures[slot.key]}
            onCapture={(c) => setCaptures((prev) => ({ ...prev, [c.key]: c }))}
            onClear={() =>
              setCaptures((prev) => {
                const next = { ...prev };
                delete next[slot.key];
                return next;
              })
            }
          />
        ))}
      </ol>

      <div className={styles.summary} data-complete={done === SLOTS.length ? 'yes' : 'no'}>
        <p className={styles.summaryK}>
          {done} of {SLOTS.length} captures
        </p>
        <p className={styles.summaryLine}>
          {done === SLOTS.length
            ? 'Three frames, hashed on this phone. Nothing has left the device.'
            : 'Each frame is hashed the moment it is taken, before anything is uploaded.'}
        </p>
        {done > 0 && (
          <ul className={styles.hashes}>
            {SLOTS.filter((s) => captures[s.key]).map((s) => (
              <li key={s.key}>
                <span>{s.label}</span>
                <code>{captures[s.key].hash.slice(0, 24)}</code>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
