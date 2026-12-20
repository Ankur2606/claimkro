/**
 * Speech provider interface.
 *
 * Sarvam is the primary path: Saaras v4 speech to text in translit mode, Bulbul TTS. A
 * second provider sits behind the same interface, because one vendor down must
 * not take the voice product with it. Nothing here fabricates a transcript: a
 * failed call returns empty text with the reason and the caller decides.
 */

export type Transcript =
  | { text: string; provider: string; ms: number }
  | { text: ''; provider: string; error: string };

export interface SpeechProvider {
  name: string;
  transcribe(audio: Blob, opts?: { keyterms?: string[]; language?: string }): Promise<Transcript>;
  speak(text: string, language?: string): Promise<ArrayBuffer | null>;
}

export class SarvamProvider implements SpeechProvider {
  name = 'sarvam';
  lastError = '';
  constructor(private apiKey: string | undefined) {
    // A key pasted into a dashboard can carry a trailing space or newline, and a
    // header with one is refused exactly like a wrong key. Trim it once here.
    this.apiKey = apiKey?.trim() || undefined;
  }

  async transcribe(audio: Blob, opts?: { keyterms?: string[]; language?: string }): Promise<Transcript> {
    const started = Date.now();
    if (!this.apiKey) return { text: '', provider: this.name, error: 'no_api_key' };
    const form = new FormData();
    form.append('file', audio, 'clip.webm');
    form.append('model', 'saaras:v4');
    form.append('mode', 'translit');
    form.append('language_code', opts?.language ?? 'hi-IN');
    // keyterms is a JSON array on one form field, and it only biases saaras:v4. The
    // shop's own product names go in it so "masoor dal" is not heard as "maser dal".
    if (opts?.keyterms?.length) form.append('keyterms', JSON.stringify(opts.keyterms.slice(0, 50)));
    try {
      const res = await fetch('https://api.sarvam.ai/speech-to-text', {
        method: 'POST',
        headers: { 'api-subscription-key': this.apiKey },
        body: form,
      });
      if (!res.ok) {
        const body = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
        return { text: '', provider: this.name, error: `http_${res.status}${body ? `:${body}` : ''}` };
      }
      const data = (await res.json()) as { transcript?: string };
      const text = (data.transcript ?? '').trim();
      if (!text) return { text: '', provider: this.name, error: 'empty_transcript' };
      return { text, provider: this.name, ms: Date.now() - started };
    } catch (err) {
      return { text: '', provider: this.name, error: (err as Error).message };
    }
  }

  async speak(text: string, language = 'hi-IN'): Promise<ArrayBuffer | null> {
    if (!this.apiKey) { this.lastError = 'no_api_key'; return null; }
    try {
      const res = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: { 'api-subscription-key': this.apiKey, 'content-type': 'application/json' },
        body: JSON.stringify({ text, language_code: language, speaker: 'priya', model: 'bulbul:v3', output_audio_codec: 'wav', speech_sample_rate: 22050 }),
      });
      if (!res.ok) {
        const body = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
        this.lastError = `http_${res.status}${body ? `:${body}` : ''}`;
        return null;
      }
      const data = (await res.json()) as { audios?: string[] };
      const b64 = data.audios?.[0];
      if (!b64) return null;
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      return bin.buffer;
    } catch {
      return null;
    }
  }
}

/** Fallback: the browser's own voice, same interface, same contract. */
export class BrowserProvider implements SpeechProvider {
  name = 'browser';
  async transcribe(): Promise<Transcript> {
    return { text: '', provider: this.name, error: 'browser_recogniser_is_push_only' };
  }
  async speak(text: string): Promise<ArrayBuffer | null> {
    if (typeof window === 'undefined' || !window.speechSynthesis) return null;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'hi-IN';
    window.speechSynthesis.speak(u);
    return null;
  }
}

export function speechRouter(keys: { sarvam?: string }) {
  const providers: SpeechProvider[] = [new SarvamProvider(keys.sarvam), new BrowserProvider()];
  return {
    providers: providers.map((p) => p.name),
    /** Speak a line out loud: Sarvam first, then the browser's own voice. */
    async speak(text: string, language = 'hi-IN'): Promise<{ audio: ArrayBuffer | null; provider: string; error?: string }> {
      const reasons: string[] = [];
      for (const p of providers) {
        const out = await p.speak(text, language);
        if (out) return { audio: out, provider: p.name };
        const reason = (p as unknown as { lastError?: string }).lastError;
        if (reason) reasons.push(`${p.name}:${reason}`);
      }
      return { audio: null, provider: 'none', error: reasons.join('|') || 'no_provider_audio' };
    },
    async transcribe(audio: Blob, opts?: { keyterms?: string[]; language?: string }): Promise<Transcript> {
      const errors: string[] = [];
      for (const p of providers) {
        const out = await p.transcribe(audio, opts);
        if ('error' in out) { errors.push(`${p.name}:${out.error}`); continue; }
        return out;
      }
      return { text: '', provider: 'none', error: errors.join('|') || 'all_providers_failed' };
    },
  };
}
