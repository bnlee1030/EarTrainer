// Web Audio engine: sampled instruments (with a synthesized fallback), other timbres, percussion.
import { getSettings } from './storage.js';
import { SAMPLED, sampledFor } from './instruments.js';

let ctx = null;
let master = null;
let busy = 0; // audio time until which something is playing (used to gate mic)
const voices = new Set();

export function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    master = ctx.createGain();
    master.gain.value = getSettings().volume;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}

export function setVolume(v) { if (master) master.gain.value = v; }
export const now = () => ac().currentTime + 0.06;
/** Seconds between scheduling a sound and the user hearing it. */
export const outputDelay = () => (ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : 0) + getSettings().latency / 1000;
export const playingUntil = () => busy;
const mark = (t) => { if (t > busy) busy = t; };

const freqOf = (midi) => getSettings().a4 * Math.pow(2, (midi - 69) / 12);

// ---------- Recorded instruments ----------
const samples = new Map(); // "piano/C4" -> { buf, onset, ready }
const errors = {}; // instrument -> samples that could not be loaded; after four, stop asking

function loadSample(inst, def) {
  if (samples.has(def.id) || errors[inst] >= 4) return;
  const entry = { buf: null, onset: 0, ready: null };
  samples.set(def.id, entry);
  entry.ready = fetch(`audio/${def.id}.mp3`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((ab) => new Promise((res, rej) => ac().decodeAudioData(ab, res, rej)))
    .then((buf) => { entry.onset = onsetOf(buf); entry.buf = buf; })
    .catch(() => { samples.delete(def.id); errors[inst] = (errors[inst] || 0) + 1; });
}

/** Seconds of near-silence before the hammer strikes: 10 to 15 ms in these samples, enough to matter when taps are timed. */
function onsetOf(buf) {
  const d = buf.getChannelData(0), n = Math.min(d.length, Math.floor(buf.sampleRate * 0.1));
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  let i = 0;
  while (i < n && Math.abs(d[i]) < peak * 0.1) i++;
  return Math.max(0, i / buf.sampleRate - 0.002);
}

/** Load the chosen instrument, and the piano that accompanies it. */
export function preloadInstrument(inst = getSettings().instrument) {
  if (!SAMPLED[inst]) return;
  for (const i of new Set([inst, 'piano'])) for (const d of SAMPLED[i].notes) loadSample(i, d);
}

export function sampleStatus() {
  const inst = getSettings().instrument, defs = SAMPLED[inst]?.notes;
  if (!defs) return 'this sound needs none';
  if (errors[inst] >= 4) return 'not available offline yet; a synthesised piano stands in';
  return `${defs.filter((d) => samples.get(d.id)?.buf).length} of ${defs.length} loaded`;
}

const nearestSample = (inst, midi) => SAMPLED[inst].notes.reduce((a, d) => (Math.abs(d.midi - midi) < Math.abs(a.midi - midi) ? d : a));

function track(nodes, endTime, out) {
  const v = {
    stop(t = ctx.currentTime) {
      try { out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.015); } catch (e) { /* ignore */ }
      nodes.forEach((n) => { try { n.stop(t + 0.1); } catch (e) { /* ignore */ } });
      voices.delete(v);
    },
  };
  voices.add(v);
  setTimeout(() => voices.delete(v), (endTime - ctx.currentTime + 0.5) * 1000);
  return v;
}

function playSampled(inst, midi, t, dur, vel, { release = SAMPLED[inst].release, exact = false } = {}) {
  const def = nearestSample(inst, midi);
  const entry = samples.get(def.id);
  if (!entry || !entry.buf) { loadSample(inst, def); return false; }
  const src = ctx.createBufferSource();
  src.buffer = entry.buf;
  src.playbackRate.value = Math.pow(2, (midi - def.midi) / 12) * (getSettings().a4 / 440);
  const g = ctx.createGain();
  const level = 0.9 * vel;
  g.gain.setValueAtTime(level, t);
  const rel = release;
  g.gain.setValueAtTime(level, t + dur);
  g.gain.setTargetAtTime(0, t + dur, rel / 3);
  src.connect(g).connect(master);
  src.start(t, exact ? entry.onset : 0);
  const end = t + dur + rel * 2;
  src.stop(end);
  track([src], end, g);
  return true;
}

function synthPiano(midi, t, dur, vel) {
  const f = freqOf(midi);
  const out = ctx.createGain();
  out.gain.value = 0.32 * vel;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(16000, f * 9), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 2.5), t + 1.2);
  lp.connect(out).connect(master);
  const partials = [1, 0.55, 0.32, 0.22, 0.12, 0.08, 0.05];
  const B = 0.0004;
  const decay = 2.6 * Math.pow(261 / f, 0.45);
  const nodes = [];
  const end = t + dur + 0.6;
  partials.forEach((amp, i) => {
    const n = i + 1;
    const fr = f * n * Math.sqrt(1 + B * n * n);
    if (fr > 18000) return;
    const o = ctx.createOscillator();
    o.frequency.value = fr;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.004);
    g.gain.setTargetAtTime(amp * 0.35, t + 0.004, decay / (n * 0.9) * 0.25);
    g.gain.setTargetAtTime(0, t + 0.3, decay / Math.sqrt(n));
    g.gain.cancelScheduledValues(t + dur);
    g.gain.setTargetAtTime(0, t + dur, 0.12);
    o.connect(g).connect(lp);
    o.start(t); o.stop(end);
    nodes.push(o);
  });
  track(nodes, end, out);
}

function synthGeneric(midi, t, dur, vel, kind) {
  const f = freqOf(midi);
  const out = ctx.createGain();
  const nodes = [];
  let end = t + dur + 0.3;
  if (kind === 'sine') {
    const o = ctx.createOscillator(); o.frequency.value = f;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.35 * vel, t + 0.02);
    out.gain.setValueAtTime(0.35 * vel, t + dur);
    out.gain.linearRampToValueAtTime(0, t + dur + 0.08);
    o.connect(out); o.start(t); o.stop(end); nodes.push(o);
  } else if (kind === 'organ') {
    [[1, 0.5], [2, 0.3], [3, 0.15], [4, 0.12], [8, 0.05]].forEach(([n, a]) => {
      const o = ctx.createOscillator(); o.frequency.value = f * n;
      const g = ctx.createGain(); g.gain.value = a;
      o.connect(g).connect(out); o.start(t); o.stop(end); nodes.push(o);
    });
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.28 * vel, t + 0.015);
    out.gain.setValueAtTime(0.28 * vel, t + dur);
    out.gain.linearRampToValueAtTime(0, t + dur + 0.06);
  } else if (kind === 'epiano') {
    const car = ctx.createOscillator(); car.frequency.value = f;
    const modo = ctx.createOscillator(); modo.frequency.value = f * 14;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(f * 1.6, t);
    mg.gain.setTargetAtTime(0, t, 0.08);
    const mod2 = ctx.createOscillator(); mod2.frequency.value = f;
    const mg2 = ctx.createGain();
    mg2.gain.setValueAtTime(f * 0.9, t);
    mg2.gain.setTargetAtTime(f * 0.15, t, 0.5);
    modo.connect(mg).connect(car.frequency);
    mod2.connect(mg2).connect(car.frequency);
    car.connect(out);
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.35 * vel, t + 0.003);
    out.gain.setTargetAtTime(0.0, t + 0.01, 1.8 * Math.pow(261 / f, 0.4));
    out.gain.cancelScheduledValues(t + dur);
    out.gain.setTargetAtTime(0, t + dur, 0.1);
    end = t + dur + 0.6;
    [car, modo, mod2].forEach((o) => { o.start(t); o.stop(end); nodes.push(o); });
  } else if (kind === 'strings') {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, f * 6); lp.Q.value = 0.5;
    [-6, 0, 6].forEach((det) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 5.2; const lg = ctx.createGain(); lg.gain.value = 6;
      lfo.connect(lg).connect(o.detune);
      o.connect(lp); o.start(t); o.stop(end + 0.3); lfo.start(t); lfo.stop(end + 0.3); nodes.push(o, lfo);
    });
    lp.connect(out);
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.12 * vel, t + 0.12);
    out.gain.setValueAtTime(0.12 * vel, t + dur);
    out.gain.linearRampToValueAtTime(0, t + dur + 0.25);
    end += 0.3;
  }
  out.connect(master);
  track(nodes, end, out);
}

/** Play one note. midi may be fractional (microtonal). Returns note end time. */
export function playNote(midi, t = now(), dur = 0.8, vel = 0.8, instrument = null) {
  ac();
  const inst = instrument || getSettings().instrument;
  if (SAMPLED[inst]) {
    if (!playSampled(sampledFor(inst, midi), midi, t, dur, vel)) synthPiano(midi, t, dur, vel);
  } else if (inst === 'synthpiano') synthPiano(midi, t, dur, vel);
  else synthGeneric(midi, t, dur, vel, inst);
  mark(t + dur);
  return t + dur;
}

export function playChord(midis, t = now(), dur = 1.2, vel = 0.65, strum = 0, instrument = null) {
  const v = vel / Math.max(1, Math.sqrt(midis.length) * 0.75);
  midis.forEach((m, i) => playNote(m, t + i * strum, dur - i * strum, v, instrument));
  return t + dur;
}

/** Play notes one after another. Returns end time. */
export function playSeq(midis, t = now(), step = 0.6, dur = null, vel = 0.8) {
  midis.forEach((m, i) => {
    if (Array.isArray(m)) playChord(m, t + i * step, dur || step * 0.95, vel);
    else if (m != null) playNote(m, t + i * step, dur || step * 0.95, vel);
  });
  return t + midis.length * step;
}

/** Voiced chord sequence [{bass, upper}]; the piano accompanies when the chosen instrument plays one note at a time. */
export function playVoicedProgression(chords, t = now(), step = 0.9) {
  const inst = SAMPLED[getSettings().instrument]?.solo ? 'piano' : null;
  chords.forEach((c, i) => playChord([c.bass, ...c.upper], t + i * step, step * 0.97, 0.7, 0, inst));
  return t + chords.length * step;
}

// ---------- Percussion ----------
export function click(t, accent = false, vol = 0.5) {
  ac();
  const o = ctx.createOscillator();
  o.type = 'square';
  o.frequency.value = accent ? 1760 : 1175;
  const g = ctx.createGain();
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = accent ? 2200 : 1600;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol * (accent ? 1 : 0.7), t + 0.001);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(bp).connect(g).connect(master);
  o.start(t); o.stop(t + 0.07);
  track([o], t + 0.07, g);
}

// ---------- Rhythms, on the piano ----------
const RHYTHM_NOTE = 72, BEAT_LOW = 48, BEAT_HIGH = 55;

/** One sampled (or, until the sample has loaded, synthesised) piano note that starts exactly at t and stops cleanly, so that rests are heard. */
function pianoTap(midi, t, dur, vel) {
  ac();
  if (!playSampled('piano', midi, t, dur, vel, { release: 0.12, exact: true })) synthPiano(midi, t, dur, Math.min(1, vel * 0.6));
}

/** A note of a rhythm, held for its written length. */
export function rhythmNote(t, dur) {
  pianoTap(RHYTHM_NOTE, t, Math.max(0.05, dur * 0.88), 1.6);
  mark(t + dur);
}

/** The beat under a rhythm: a low piano note, lowest on the first beat of the bar. Like click(), it does not gate the microphone. */
export function rhythmBeat(t, accent = false, vol = 0.5) { pianoTap(accent ? BEAT_LOW : BEAT_HIGH, t, 0.12, vol * (accent ? 1.2 : 1)); }

/** Load the samples rhythms need, whatever instrument is chosen. Resolves when they are ready, or after `wait` ms. */
export async function preloadRhythm(wait = 2000) {
  const defs = [RHYTHM_NOTE, BEAT_LOW, BEAT_HIGH].map((m) => nearestSample('piano', m));
  defs.forEach((d) => loadSample('piano', d));
  await Promise.race([Promise.all(defs.map((d) => samples.get(d.id)?.ready)), new Promise((r) => setTimeout(r, wait))]);
}

export function stopAll() {
  if (!ctx) return;
  const t = ctx.currentTime;
  [...voices].forEach((v) => v.stop(t));
  voices.clear();
  busy = 0;
}

// Feedback blips
export function blip(good) {
  ac();
  const t = ctx.currentTime + 0.01;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(good ? 880 : 220, t);
  if (good) o.frequency.setValueAtTime(1320, t + 0.07);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g).connect(master); o.start(t); o.stop(t + 0.2);
}

// iOS: route Web Audio through the media channel even when the ringer switch is silent.
export function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ignore */ }
  ac();
}

/** Sustained organ drone that does NOT gate the microphone (for singing against it). Returns stop(). */
export function drone(midis, vel = 0.35) {
  ac();
  const t = ctx.currentTime + 0.05;
  const before = busy;
  midis.forEach((m, i) => synthGeneric(m, t, 3600, vel * (i === 0 ? 1 : 0.7), 'organ'));
  busy = before; // synthGeneric does not mark, but keep the gate untouched regardless
  const mine = [...voices].slice(-midis.length);
  return () => mine.forEach((v) => v.stop());
}
