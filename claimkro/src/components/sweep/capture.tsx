'use client';

/**
 * The real camera path, on the one screen the product keeps dark.
 *
 * Primary route: a file input with capture="environment". On a phone this opens
 * the camera app directly, in the rear camera, and hands back the full resolution
 * frame the sensor took. It needs no permission prompt of our own.
 *
 * Secondary route: getUserMedia, used only as a viewfinder. Its output is drawn
 * through a canvas, so it is capped at the video track's resolution.
 *
 * Every capture is hashed here, in the browser, before anything leaves the phone.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AskVoice } from './answer';
import styles from './capture.module.css';

export type Slot = { key: string; label: string; note: string };

export const SLOTS: Slot[] = [
  { key: 'storeroom', label: 'Storeroom', note: 'Fill the frame with the shelf, two metres back. Every package in it is counted.' },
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
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function size(url: string): Promise<{ width: number; height: number }> {
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => undefined);
  return { width: img.naturalWidth || 0, height: img.naturalHeight || 0 };
}

/**
 * The sweep, read by the harness and then saved to the account that took it.
 *
 * The frame the phone just took is sent to /api/harness/run as a PNG data URL
 * and the detector reads those pixels. What comes back is drawn here: each line
 * with its quantity, its rupee value and the confidence it was read at, plus
 * the register the accepted lines add up to. Nothing on this screen is a stored
 * answer, and the response says which provider actually ran.
 */
type RunLine = {
  lineId: string;
  skuCode: string;
  skuName: string | null;
  candidates?: { code: string; name: string }[];
  qty: number;
  valuePaise: number;
  unitCostPaise?: number;
  confidence: number;
  decision: string | null;
  question: string | null;
};

type RunResult = {
  provider: string;
  shelf: string;
  verdict: string;
  lines: RunLine[];
  valuation: { registerValuePaise: number; bandLowPaise: number; bandHighPaise: number; statedSumInsuredPaise?: number; shortfallPct: number; totalLossBornePaise: number; proposedSumInsuredPaise: number } | null;
  asked: number;
  accepted: number;
  note: string;
};

function rupeesFromPaise(paise: number): string {
  return `Rs ${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

/** The captured frame at a size the detector reads quickly, as PNG bytes. */
async function frameAsPng(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}

/**
 * The five sample photographs a judge can pick.
 *
 * Ordinary shop photos, ungraded on purpose, so what the detector does with them
 * is what it would do with a photo someone took that morning. The last one is a
 * wall with a switchboard: it is there so the refusal is part of the demo.
 */
const SAMPLES: { name: string; file: string; about: string }[] = [
  { name: 'Good light', file: 'shelf-good-light.jpg', about: 'Straight on, neat rows' },
  { name: 'Low light', file: 'shelf-low-light.jpg', about: 'Hard shadow across half the frame' },
  { name: 'On an angle', file: 'shelf-angle.jpg', about: 'Perspective running away, one shelf cut off' },
  { name: 'Gaps on the shelf', file: 'shelf-gaps.jpg', about: 'Stock sold, bare board showing' },
  { name: 'Not a shelf', file: 'not-a-shelf.jpg', about: 'A wall with a switchboard' },
];

type StepState = { key: string; state: 'pass' | 'ask' | 'refused' | 'skipped'; reason: string; ms: number };

function RunSweep({ frames, onRead }: { frames: { key: string; url: string; hash: string }[]; onRead: () => void }) {
  const [run, setRun] = useState<RunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [sample, setSample] = useState<{ name: string; url: string } | null>(null);
  const [steps, setSteps] = useState<StepState[]>([]);
  const [refused, setRefused] = useState<{ reason: string; step: string } | null>(null);

  /**
   * Send one answer back and take the register the server recomputes.
   *
   * The phone does not do the arithmetic: it sends the lines it was given and
   * the answer, and the value that comes back was computed from the catalog.
   */
  const resolve = async (lineId: string, qty: number | null, pick?: string) => {
    if (!run) return;
    const next = { ...answers, [lineId]: qty };
    setAnswers(next);
    setBusy(true);
    setNote(null);
    try {
      // Picking one of the two items the reader offered is an answer, not a
      // rewrite: the line keeps its quantity and changes which catalogue item it
      // is, and the server prices that item from its own catalogue.
      const sent = pick
        ? run.lines.map((l) => (l.lineId === lineId ? { ...l, skuCode: pick } : l))
        : run.lines;
      const response = await fetch('/api/harness/answer', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lines: sent, answers: next }),
      });
      const body = (await response.json()) as RunResult & { error?: string };
      if (!response.ok) {
        setNote(body.error ?? 'That answer did not reach the register.');
        return;
      }
      setRun((prev) =>
        prev ? { ...prev, lines: body.lines, valuation: body.valuation, accepted: body.accepted, asked: body.asked } : prev,
      );
    } catch {
      setNote('That answer did not reach the register.');
    } finally {
      setBusy(false);
    }
  };

  /**
   * Take the frame off the phone and get the tap over with.
   *
   * The frame is queued first, so the request that carries it answers in a few
   * hundred milliseconds and the photograph is on the server even if the read is
   * slow. Then the screen polls: each poll advances one bounded read attempt and
   * reports which pass it is on. A read that runs long costs another pass, not
   * the whole capture, and nothing is lost when the phone's connection stalls.
   */
  const runSweep = async () => {
    setBusy(true);
    setNote(null);
    setRefused(null);
    setSteps([]);
    try {
      const image = sample ? await frameAsPng(sample.url) : await frameAsPng(frames[0].url);
      const queued = await fetch('/api/harness/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ image, shelf: sample ? 'storeroom' : frames[0].key, sample: sample?.name ?? null }),
      });
      const ticket = (await queued.json()) as { id?: string; error?: string };
      if (!queued.ok || !ticket.id) {
        setNote(ticket.error ?? 'The frame did not reach the server. It is still on this phone.');
        return;
      }

      for (let pass = 0; pass < 40; pass += 1) {
        await new Promise((resolve) => setTimeout(resolve, pass === 0 ? 800 : 2500));
        const poll = await fetch(`/api/harness/jobs/${ticket.id}`, { cache: 'no-store' });
        const body = (await poll.json()) as RunResult & {
          state?: string;
          attempts?: number;
          stage?: string;
          error?: string;
          refused?: boolean;
          reason?: string;
          step?: string;
          steps?: StepState[];
        };
        if (body.state === 'done') {
          setSteps(body.steps ?? []);
          if (body.refused) {
            setRefused({ reason: body.reason ?? 'The reader refused this frame.', step: body.step ?? 'detect' });
            setRun(null);
            return;
          }
          setRun(body);
          onRead();
          return;
        }
        if (body.state === 'failed') {
          setNote(body.error ?? 'The reader could not finish this frame.');
          return;
        }
        const at = body.stage;
        setNote(at ? `Reading the shelf: ${at}.` : `The reader is working on the frame. Pass ${body.attempts ?? pass + 1} of 4.`);
      }
      setNote('The read is taking longer than the queue allows. The frame is on the server, so try again.');
    } catch {
      setNote('The frame did not reach the server. It is still on this phone.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!run?.valuation) return;
    setBusy(true);
    setNote(null);
    try {
      const response = await fetch('/api/scans', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          registerRupees: run.valuation.registerValuePaise / 100,
          photos: frames.length,
          label: `sweep-${frames[0].hash.slice(0, 8)}`,
          frames: frames.map((f) => ({ key: f.key, hash: f.hash })),
          lines: run.lines.map((l) => ({
            skuCode: l.skuCode,
            shelf: run.shelf,
            qty: l.qty,
            unitCostPaise: l.unitCostPaise ?? 0,
            confidence: l.confidence,
            decision: l.decision ?? 'ask',
          })),
        }),
      });
      if (response.status === 401) {
        setNote('Sign in to keep this sweep on your shop.');
        return;
      }
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setNote(body.error ?? 'That did not save.');
        return;
      }
      setSaved(true);
    } catch {
      setNote('The sweep did not save.');
    } finally {
      setBusy(false);
    }
  };

  if (!run) {
    return (
      <div className={styles.result}>
        <p className={styles.resultHead}>Or read one of the sample photographs</p>
        <div className={styles.sampleRow}>
          {SAMPLES.map((smp) => (
            <button
              key={smp.file}
              type="button"
              className={styles.sample}
              data-on={sample?.name === smp.name ? 'yes' : 'no'}
              onClick={() => setSample({ name: smp.name, url: `/samples/${smp.file}` })}
              disabled={busy}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/samples/${smp.file}`} alt="" className={styles.sampleImg} />
              <span className={styles.sampleName}>{smp.name}</span>
              <span className={styles.sampleAbout}>{smp.about}</span>
            </button>
          ))}
        </div>
        <button type="button" className={styles.under} onClick={() => void runSweep()} disabled={busy}>
          {busy ? 'Reading the shelf…' : sample ? `Read the ${sample.name.toLowerCase()} frame` : 'Read this shelf'}
        </button>
        {refused && (
          <div className={styles.refusal} role="alert">
            <p className={styles.refusalStep}>Refused at the {refused.step} step</p>
            <p className={styles.refusalText}>{refused.reason}</p>
          </div>
        )}
        {steps.length > 0 && (
          <ul className={styles.steps}>
            {steps.map((st) => (
              <li key={st.key} className={styles.step} data-state={st.state}>
                <span className={styles.stepKey}>{st.key}</span>
                <span className={styles.stepState}>{st.state}</span>
                <span className={styles.stepReason}>{st.reason}</span>
              </li>
            ))}
          </ul>
        )}
        {note && <span className={styles.error}>{note}</span>}
      </div>
    );
  }

  return (
    <div className={styles.result}>
      <p className={styles.resultHead}>
        {run.shelf} · {run.lines.length} {run.lines.length === 1 ? 'line' : 'lines'} · read by {run.provider}
      </p>
      <button
        type="button"
        className={styles.under}
        onClick={() => {
          setRun(null);
          setAnswers({});
          setSteps([]);
          setRefused(null);
          setNote(null);
          setSaved(false);
        }}
      >
        Read another frame
      </button>
      <ul className={styles.lines}>
        {run.lines.map((l) => (
          <li key={l.lineId} className={styles.line}>
            <span className={styles.lineName}>{l.skuName ?? l.skuCode}</span>
            <span className={styles.lineMeta}>x{l.qty} · {rupeesFromPaise(l.valuePaise)}</span>
            <span className={styles.lineConf} data-low={l.decision === 'ask' ? 'yes' : 'no'}>
              {l.confidence.toFixed(2)}{l.decision === 'ask' ? ' ask' : ''}
            </span>
          </li>
        ))}
      </ul>
      {steps.length > 0 && (
        <ul className={styles.steps}>
          {steps.map((st) => (
            <li key={st.key} className={styles.step} data-state={st.state}>
              <span className={styles.stepKey}>{st.key}</span>
              <span className={styles.stepState}>{st.state}</span>
              <span className={styles.stepReason}>{st.reason}</span>
            </li>
          ))}
        </ul>
      )}
      {run.valuation && (
        <p className={styles.register}>
          Register {rupeesFromPaise(run.valuation.registerValuePaise)} · band {rupeesFromPaise(run.valuation.bandLowPaise)} to {rupeesFromPaise(run.valuation.bandHighPaise)}
        </p>
      )}
      {(() => {
        const next = run.lines.find((l) => l.decision === 'ask' && l.question && !(l.lineId in answers));
        if (!next) {
          return run.asked > 0 ? <p className={styles.askMeta}>Saare sawaalon ka jawab mil gaya.</p> : null;
        }
        const offered = (next.candidates ?? []).filter((c) => c.code !== next.skuCode).slice(0, 3);
        return (
          <div key={next.lineId}>
            {offered.length > 0 && (
              <div className={styles.actions}>
                {offered.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    className={styles.under}
                    disabled={busy}
                    onClick={() => void resolve(next.lineId, next.qty, c.code)}
                  >
                    It is {c.name}
                  </button>
                ))}
              </div>
            )}
            <AskVoice
              line={next}
              disabled={busy}
              onResolve={(qty) => void resolve(next.lineId, qty)}
            />
          </div>
        );
      })()}
      <div className={styles.actions}>
        <button type="button" className={styles.under} onClick={() => void save()} disabled={busy || saved || !run.valuation}>
          {saved ? 'Saved' : busy ? 'Saving…' : 'Keep this sweep'}
        </button>
        {saved && <Link className={styles.under} href="/claims">File a claim on this sweep</Link>}
      </div>
      {note && <span className={styles.error}>{note}</span>}
    </div>
  );
}

export function SweepCapture() {
  const [captures, setCaptures] = useState<Record<string, Capture>>({});
  const [index, setIndex] = useState(0);
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [perm, setPerm] = useState<'idle' | 'asking' | 'denied' | 'unsupported'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [pressed, setPressed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const slot = SLOTS[Math.min(index, SLOTS.length - 1)];
  const capture = captures[slot.key];
  const done = SLOTS.filter((s) => captures[s.key]).length;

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
        const hash = await sha256(blob);
        const url = URL.createObjectURL(blob);
        const dim = await size(url);
        setCaptures((prev) => ({
          ...prev,
          [slot.key]: { key: slot.key, url, bytes: blob.size, hash, width: dim.width, height: dim.height, at: new Date().toISOString(), source },
        }));
        setError(null);
        setIndex((i) => Math.min(i + 1, SLOTS.length - 1));
      } catch {
        setError('This browser would not hash the file. The capture is still on the phone.');
      } finally {
        setBusy(false);
      }
    },
    [slot.key],
  );

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    await record(file, 'camera');
    if (inputRef.current) inputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const openLive = async () => {
    setError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPerm('unsupported');
      return;
    }
    setPerm('asking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
        audio: false,
      });
      streamRef.current = stream;
      setLive(true);
      setPerm('idle');
    } catch (e) {
      const name = (e as { name?: string }).name;
      setPerm(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unsupported');
    }
  };

  // The stream is attached once the video element is on the page. Doing this in a
  // requestAnimationFrame from the click handler raced React's commit on a phone,
  // which is how a granted permission could still show a black frame.
  useEffect(() => {
    if (!live) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
  }, [live]);

  /**
   * The white button opens the phone's own camera app.
   *
   * A file input with capture="environment" needs no permission of ours and
   * cannot be refused by the browser, so the shutter always does something: the
   * camera app opens, the photo comes back, and the frame is hashed here. The
   * pressed state and the line under it are what make that visible on a phone.
   */
  const openCameraApp = () => {
    setError(null);
    setPressed(true);
    window.setTimeout(() => setPressed(false), 4000);
    inputRef.current?.click();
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
    <div className={styles.wrap}>
      <div className={styles.head}>
        <p className={styles.shelf}>{slot.label}</p>
        <Link className={styles.close} href="/app">Close</Link>
      </div>
      <p className={styles.count}>{Math.min(index + 1, SLOTS.length)} of {SLOTS.length} · {done} {done === 1 ? 'frame' : 'frames'} taken</p>
      <div className={styles.rail} aria-hidden="true">
        {SLOTS.map((s) => <b key={s.key} data-done={captures[s.key] ? 'yes' : 'no'} />)}
      </div>

      <div className={styles.frame} data-live={live ? 'yes' : 'no'}>
        {capture ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={capture.url} alt={`${slot.label} capture`} className={styles.shot} />
        ) : live ? (
          <video ref={videoRef} className={styles.shot} playsInline muted />
        ) : (
          <div className={styles.empty} aria-hidden="true"><span className={styles.emptyMark} /></div>
        )}
        <div className={styles.overlay}>
          <p className={styles.note}>{capture ? `Hashed on this phone. ${(capture.bytes / 1024).toFixed(0)} KB.` : slot.note}</p>
        </div>
      </div>

      {capture ? (
        <div className={styles.done}>
          <p className={styles.hash}>{capture.hash.slice(0, 32)}…</p>
          <div className={styles.actions}>
            <button type="button" className={styles.under} onClick={() => { setCaptures((p) => { const n = { ...p }; delete n[slot.key]; return n; }); setIndex(SLOTS.findIndex((s) => s.key === slot.key)); }}>
              Retake
            </button>
            {index < SLOTS.length - 1 && (
              <button type="button" className={styles.under} onClick={() => setIndex(index + 1)}>Next shelf</button>
            )}
          </div>
          {done === SLOTS.length && <RunSweep onRead={() => setIndex(0)} frames={SLOTS.map((slotDef) => ({ key: slotDef.key, url: captures[slotDef.key].url, hash: captures[slotDef.key].hash }))} />}
        </div>
      ) : (
        <>
          <div className={styles.shutter}>
            <button
              type="button"
              className={styles.dial}
              data-busy={busy || pressed ? 'yes' : 'no'}
              onClick={openCameraApp}
              aria-label={`Take photo ${Math.min(done + 1, SLOTS.length)} of ${SLOTS.length}`}
            >
              <span className={styles.dialMark} aria-hidden="true" />
            </button>
            <p className={styles.meta} role="status">
              {busy
                ? 'Saving the frame…'
                : live
                  ? 'Camera on. Press Take the frame when the shelf fills it.'
                  : pressed
                    ? 'Camera opening. Take the photo and it lands here.'
                    : `Tap the white button for photo ${Math.min(done + 1, SLOTS.length)} of ${SLOTS.length}`}
            </p>
          </div>
          <div className={styles.actions}>
            {live ? (
              <button type="button" className={styles.under} onClick={() => void shoot()} disabled={busy}>Take the frame</button>
            ) : (
              <button type="button" className={styles.under} onClick={() => void openLive()}>Live viewfinder instead</button>
            )}
            <button type="button" className={styles.under} onClick={() => videoInputRef.current?.click()}>Record a video instead</button>
          </div>
          <input ref={inputRef} type="file" accept="image/*" capture="environment" className={styles.fileHidden}
            onChange={(e) => void onFile(e.target.files?.[0])} />
          <input ref={videoInputRef} type="file" accept="video/*" capture="environment" className={styles.fileHidden}
            onChange={(e) => void onFile(e.target.files?.[0])} />
          {perm === 'denied' && <p className={styles.error}>The camera permission was refused. Allow the camera for this site in your browser settings, or open the camera app below.</p>}
          {perm === 'unsupported' && <p className={styles.error}>This browser will not hand the camera to the page. Open the camera app below instead.</p>}
          {error && <p className={styles.error}>{error}</p>}
        </>
      )}
    </div>
  );
}
