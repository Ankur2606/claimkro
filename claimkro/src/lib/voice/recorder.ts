/**
 * Browser recorder: push to talk, and nothing else.
 *
 * The take starts when the microphone opens and ends only when the shopkeeper
 * taps stop. There is no silence detection, no length cap and no chunk timer,
 * because every one of those ended a take on its own and sent the clip to the
 * provider while the person was still speaking. The meter below drives the
 * level indicator in the page; it never decides anything.
 */

export type RecorderOptions = {
  onClip: (clip: Blob) => void;
  onLevel?: (level: number) => void;
};

export function pickMime(): string {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  for (const m of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

export class SweepRecorder {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private raf = 0;
  private stopped = false;
  private cancelled = false;
  private delivered = false;
  private opts: RecorderOptions;

  constructor(opts: RecorderOptions) {
    this.opts = opts;
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = pickMime();
    // One recorder, started once and stopped once: no timeslice, so the clip is
    // assembled in the browser and handed over a single time, at the stop.
    this.recorder = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.chunks = [];
    this.recorder.ondataavailable = (e) => { if (e.data.size > 0) this.chunks.push(e.data); };
    this.recorder.onstop = () => {
      this.deliver();
      this.stream?.getTracks().forEach((t) => t.stop());
      this.stream = null;
    };
    this.recorder.start();
    this.ctx = new AudioContext();
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    src.connect(this.analyser);
    this.meter();
  }

  /** Level only. Nothing here ends a take. */
  private meter() {
    if (this.stopped || !this.analyser) return;
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i += 1) sum += buf[i] * buf[i];
    this.opts.onLevel?.(Math.sqrt(sum / buf.length));
    this.raf = requestAnimationFrame(() => this.meter());
  }

  private deliver() {
    if (this.delivered || this.cancelled) return;
    this.delivered = true;
    const chunks = this.chunks.slice();
    this.chunks = [];
    if (chunks.length) this.opts.onClip(new Blob(chunks, { type: pickMime() || 'audio/webm' }));
  }

  /** The one and only end of a take: the person tapped stop. */
  stop() {
    if (this.stopped) return;
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    void this.ctx?.close();
    this.ctx = null;
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    else { this.deliver(); this.stream?.getTracks().forEach((t) => t.stop()); }
  }

  /** Leaving the page or starting a new take drops the clip instead of sending it. */
  cancel() {
    this.cancelled = true;
    this.stop();
  }
}
