// Rhythm cells, generation, SVG rendering and playback. 12 ticks = one beat.
import { click, wood, now } from './audio.js';
import { takadimi } from './syllables.js';

export const METERS = {
  '2/4': { beats: 2, compound: false, sig: [2, 4] },
  '3/4': { beats: 3, compound: false, sig: [3, 4] },
  '4/4': { beats: 4, compound: false, sig: [4, 4] },
  '6/8': { beats: 2, compound: true, sig: [6, 8] },
  '9/8': { beats: 3, compound: true, sig: [9, 8] },
  '12/8': { beats: 4, compound: true, sig: [12, 8] },
};

// durations in ticks; negative = rest. lvl = difficulty level at which the cell appears.
export const CELLS = {
  simple: [
    { d: [12], lvl: 1 }, { d: [24], lvl: 1 }, { d: [-12], lvl: 1 }, { d: [48], lvl: 1 }, { d: [36], lvl: 2 },
    { d: [6, 6], lvl: 2 }, { d: [18, 6], lvl: 3 }, { d: [-6, 6], lvl: 3 }, { d: [6, -6], lvl: 3 },
    { d: [3, 3, 3, 3], lvl: 4 }, { d: [6, 3, 3], lvl: 4 }, { d: [3, 3, 6], lvl: 4 },
    { d: [9, 3], lvl: 5 }, { d: [3, 9], lvl: 5 }, { d: [3, 6, 3], lvl: 5 }, { d: [6, 12, 6], lvl: 5 }, { d: [-3, 3, 3, 3], lvl: 5 },
    { d: [4, 4, 4], lvl: 6 }, { d: [8, 4], lvl: 6 }, { d: [-4, 4, 4], lvl: 6 }, { d: [4, 8], lvl: 6 },
  ],
  compound: [
    { d: [12], lvl: 1 }, { d: [24], lvl: 1 }, { d: [-12], lvl: 1 },
    { d: [4, 4, 4], lvl: 2 }, { d: [8, 4], lvl: 2 },
    { d: [4, 8], lvl: 3 }, { d: [-4, 4, 4], lvl: 3 }, { d: [4, 4, -4], lvl: 3 }, { d: [-8, 4], lvl: 3 },
    { d: [6, 2, 4], lvl: 4 }, { d: [2, 2, 4, 4], lvl: 4 }, { d: [4, 2, 2, 4], lvl: 4 }, { d: [4, 4, 2, 2], lvl: 4 },
    { d: [2, 2, 2, 2, 2, 2], lvl: 5 }, { d: [8, 2, 2], lvl: 5 }, { d: [-4, 8], lvl: 5 }, { d: [6, 6], lvl: 5 },
  ],
};

export const cellTicks = (c) => c.d.reduce((a, b) => a + Math.abs(b), 0);
export const cellId = (c) => c.d.join(',');

export function cellsFor(meter, level, exactLevel = false) {
  const m = METERS[meter];
  return CELLS[m.compound ? 'compound' : 'simple'].filter((c) => (exactLevel ? c.lvl === level : c.lvl <= level) && cellTicks(c) <= m.beats * 12 && !(c.d[0] === 48 && m.beats !== 4) && !(c.d[0] === 36 && m.beats < 3));
}

/** Generate measures (array of arrays of cells). */
export function generateRhythm(meter, level, measures, { restWeight = 1 } = {}) {
  const m = METERS[meter];
  const pool = cellsFor(meter, level);
  const out = [];
  for (let i = 0; i < measures; i++) {
    let rem = m.beats * 12;
    const bar = [];
    while (rem > 0) {
      const fits = pool.filter((c) => cellTicks(c) <= rem && !(c.d.length === 1 && c.d[0] < 0 && bar.length === 0 && i === 0));
      // weight the newest level more, and long notes less
      const w = fits.map((c) => (c.lvl === level ? 2.5 : 1) * (cellTicks(c) > 12 ? 0.45 : 1) * (c.d.every((x) => x < 0) ? 0.5 : 1) * (c.d.some((x) => x < 0) ? restWeight : 1));
      let r = Math.random() * w.reduce((a, b) => a + b, 0);
      let pickC = fits[fits.length - 1];
      for (let k = 0; k < fits.length; k++) { r -= w[k]; if (r <= 0) { pickC = fits[k]; break; } }
      bar.push(pickC);
      rem -= cellTicks(pickC);
    }
    if (bar.every((c) => c.d.every((x) => x < 0))) { i--; continue; }
    out.push(bar);
  }
  return out;
}

/** Flatten to events [{start, dur, rest}] in ticks. */
export function events(measures) {
  const ev = [];
  let t = 0;
  for (const bar of measures) for (const c of bar) for (const d of c.d) { ev.push({ start: t, dur: Math.abs(d), rest: d < 0 }); t += Math.abs(d); }
  return ev;
}

// ---------- notation ----------
/** Convert cell measures to engraving events (single-line percussion staff). colors: per event incl. rests. */
export function rhythmEvents(measures, meter, colors, lyrics = false) {
  const comp = METERS[meter].compound;
  let k = 0;
  return measures.map((bar) => {
    let t = 0;
    return bar.flatMap((c) => (c.ph ? [{ ticks: 12, placeholder: true, current: !!c.cur }] : c.d.map((d) => {
      const ticks = Math.abs(d);
      const tuplet = !comp && (ticks === 4 || ticks === 8);
      const ev = { ticks, rest: d < 0, step: 34, tuplet, color: colors ? colors[k] || null : null };
      if (lyrics && d > 0) ev.lyric = takadimi(t, comp, tuplet);
      k++; t += ticks;
      return ev;
    })));
  });
}

// ---------- playback ----------
/** Schedule count-in + rhythm. Returns {start (audio time of downbeat), end, beatSec}. */
export function playRhythm(measures, meter, bpm, { countIn = true, metronome = true, at = now(), pitch = 76, sound = true } = {}) {
  const m = METERS[meter];
  const beat = 60 / bpm;
  const tick = beat / 12;
  let t0 = at;
  if (countIn) {
    for (let b = 0; b < m.beats; b++) click(at + b * beat, b === 0, 0.55);
    t0 = at + m.beats * beat;
  }
  const total = measures.length * m.beats;
  if (metronome) for (let b = 0; b < total; b++) click(t0 + b * beat, b % m.beats === 0, 0.3);
  if (sound) for (const e of events(measures)) if (!e.rest) wood(t0 + e.start * tick, Math.min(0.25, e.dur * tick * 0.8), pitch);
  return { start: t0, end: t0 + total * beat, beatSec: beat, tickSec: tick };
}

const GLYPH = { 48: '𝅝', 36: '𝅗𝅥.', 24: '𝅗𝅥', 18: '♩.', 12: '♩', 9: '♪.', 8: '♩³', 6: '♪', 4: '♪³', 3: '𝅘𝅥𝅯', 2: '𝅘𝅥𝅯' };
const RGLYPH = { 48: '𝄻', 24: '𝄼', 12: '𝄽', 8: '𝄽³', 6: '𝄾', 4: '𝄾³', 3: '𝄿' };
/** Text label for a cell id like "6,-6" (for stats). */
export function cellLabel(id) {
  return String(id).split(',').map(Number).map((d) => (d < 0 ? RGLYPH[-d] || 'rest' : GLYPH[d] || d)).join(' ');
}
