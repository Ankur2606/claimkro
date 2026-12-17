/**
 * Browser recorder: push to talk, plus energy based hands free detection.
 *
 * The numbers are the ones that mattered to the team whose behaviour we copied:
 * about 100 ms onset, 700 ms of trailing silence to close a phrase, a 12 second
 * cap, and the MediaRecorder recycled every 2.5 seconds so the first syllable
 * after a pause is not clipped. We reimplemented it here rather than vendoring
 * anything.
 */

export type RecorderOptions = {
  onsetMs?: number;
  trailingSilenceMs?: number;
  maxMs?: number;
  recycleMs?: number;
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
  private recycleTimer: number | null = null;
  private raf = 0;
  private speaking = false;
  private spoke = false;
  private stopped = false;
  private silenceStart = 0;
  private speechStart = 0;
  private opts: Required<Omit<RecorderOptions, 'onClip' | 'onLevel'>> & RecorderOptions;

  constructor(opts: RecorderOptions) {
    this.opts = {
      onsetMs: opts.onsetMs ?? 100,
      trailingSilenceMs: opts.trailingSilenceMs ?? 700,
      maxMs: opts.maxMs ?? 12000,
      recycleMs: opts.recycleMs ?? 2500,
      onClip: opts.onClip,
      onLevel: opts.onLevel,
    };
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.ctx = new AudioContext();
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    src.connect(this.analyser);
    this.recycle();
    this.loop();
  }

  private recycle() {
    if (!this.stream) return;
    const mime = pickMime();
    this.recorder = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.chunks = [];
    this.recorder.ondataavailable = (e) => { if (e.data.size > 0) this.chunks.push(e.data); };
    this.recorder.start();
    if (this.recycleTimer) window.clearInterval(this.recycleTimer);
    this.recycleTimer = window.setInterval(() => {
      if (!this.recorder || this.recorder.state !== 'recording') return;
      this.recorder.stop();
      this.recorder.start();
    }, this.opts.recycleMs);
  }

  private loop() {
    if (this.stopped || !this.analyser) return;
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i += 1) sum += buf[i] * buf[i];
    const level = Math.sqrt(sum / buf.length);
    this.opts.onLevel?.(level);

    const now = performance.now();
    const loud = level > 0.02;
    if (loud && !this.speaking && now - this.speechStart > this.opts.onsetMs) {
      this.speaking = true;
      this.spoke = true;
      this.speechStart = now;
      this.silenceStart = 0;
    }
    if (this.speaking) {
      if (!loud) {
        if (!this.silenceStart) this.silenceStart = now;
        else if (now - this.silenceStart > this.opts.trailingSilenceMs) this.close();
      } else {
        this.silenceStart = 0;
      }
      if (now - this.speechStart > this.opts.maxMs) this.close();
    }
    this.raf = requestAnimationFrame(() => this.loop());
  }

  /** Close the current phrase and hand the clip to the caller. */
  close() {
    this.speaking = false;
    this.silenceStart = 0;
    const chunks = this.chunks.slice();
    this.chunks = [];
    this.spoke = false;
    if (chunks.length) this.opts.onClip(new Blob(chunks, { type: pickMime() || 'audio/webm' }));
  }

  stop() {
    // A person taps stop because they think they have finished. Post what they
    // said before tearing the recorder down, and stay quiet if they said nothing.
    if (this.spoke) this.close();
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    if (this.recycleTimer) window.clearInterval(this.recycleTimer);
    this.recorder?.stop();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close();
  }
}
