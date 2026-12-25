// Microphone pitch detection (YIN algorithm).
import { ac, playingUntil } from './audio.js';
import { getSettings } from './storage.js';

function yin(buf, sr, minF = 65, maxF = 1100, threshold = 0.15) {
  const maxTau = Math.min(Math.floor(sr / minF), Math.floor(buf.length / 2));
  const minTau = Math.floor(sr / maxF);
  const W = buf.length - maxTau;
  const d = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + tau]; sum += x * x; }
    d[tau] = sum;
  }
  // cumulative mean normalised difference
  let running = 0;
  d[0] = 1;
  for (let tau = 1; tau <= maxTau; tau++) { running += d[tau]; d[tau] = running ? (d[tau] * tau) / running : 1; }
  let tau = -1;
  for (let t = minTau; t <= maxTau; t++) {
    if (d[t] < threshold) { while (t + 1 <= maxTau && d[t + 1] < d[t]) t++; tau = t; break; }
  }
  if (tau < 0) return null;
  // parabolic interpolation
  const a = d[tau - 1] ?? d[tau], b = d[tau], c = d[tau + 1] ?? d[tau];
  const denom = a + c - 2 * b;
  const shift = denom ? (a - c) / (2 * denom) : 0;
  return { freq: sr / (tau + shift), clarity: 1 - b };
}

export class PitchTracker {
  constructor(onPitch) { this.onPitch = onPitch; this.running = false; this.hist = []; }

  /** Resolves once listening. If stop() was called while the permission prompt was open, releases the mic and rejects with .cancelled. */
  async start() {
    const ctx = ac();
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { /* ignore */ }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    if (this.stopped) { stream.getTracks().forEach((t) => t.stop()); throw Object.assign(new Error('Cancelled'), { cancelled: true }); }
    this.stream = stream;
    this.src = ctx.createMediaStreamSource(this.stream);
    this.an = ctx.createAnalyser();
    this.an.fftSize = 2048;
    this.src.connect(this.an);
    this.buf = new Float32Array(this.an.fftSize);
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.tick();
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  tick() {
    const ctx = ac();
    this.an.getFloatTimeDomainData(this.buf);
    let rms = 0;
    for (let i = 0; i < this.buf.length; i++) rms += this.buf[i] * this.buf[i];
    rms = Math.sqrt(rms / this.buf.length);
    const gated = ctx.currentTime < playingUntil() + 0.15;
    let res = null;
    if (rms > 0.008 && !gated) res = yin(this.buf, ctx.sampleRate);
    if (res && res.clarity > 0.8) {
      const midi = 69 + 12 * Math.log2(res.freq / getSettings().a4);
      this.hist.push(midi); if (this.hist.length > 5) this.hist.shift();
      const sorted = this.hist.slice().sort((a, b) => a - b);
      const med = sorted[Math.floor(sorted.length / 2)];
      this.onPitch({ midi: med, freq: res.freq, rms, gated: false });
    } else {
      this.hist = [];
      this.onPitch({ midi: null, rms, gated });
    }
  }

  stop() {
    this.stopped = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    try { this.src && this.src.disconnect(); } catch (e) { /* ignore */ }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ignore */ }
  }
}

/** Keeps one held note from passing for two: the next note must be sung anew if it is the same (or, with any octave allowed, the same in another octave). */
export class Reattack {
  constructor() { this.need = false; this.from = null; }
  /** A note has been accepted (sung: the pitch heard, if any); next: the one now wanted, if any. */
  after(note, next, octaveFree, sung = null) { this.need = next != null && (octaveFree ? (next - note) % 12 === 0 : next === note); this.from = sung; }
  /** Still the old note? A silence, another pitch or a jump to another octave ends it. */
  blocks(midi, inTune) {
    if (midi == null || !inTune || (this.from != null && Math.abs(midi - this.from) > 6)) this.need = false;
    return this.need;
  }
}

/** Signed cents from target, optionally octave-insensitive. */
export function centsOff(midi, target, octaveFree = true) {
  let d = midi - target;
  if (octaveFree) d = ((d % 12) + 18) % 12 - 6;
  return d * 100;
}
