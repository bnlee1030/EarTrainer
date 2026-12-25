// Spelled notes { letter 0–6, oct, acc }: building and naming intervals, scales and chords with the right letters.
import { LETTERS, LETTER_PC, MAJOR, CHORDS, SCALES, makeKey, mod } from './theory.js';

const ACC_TXT = { '-3': '♭𝄫', '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪', 3: '♯𝄪' };
export const accText = (a) => ACC_TXT[a] ?? (a > 0 ? '♯'.repeat(a) : '♭'.repeat(-a));
export const nameOf = (n) => LETTERS[n.letter] + accText(n.acc);
export const midiOf = (n) => 12 * (n.oct + 1) + LETTER_PC[n.letter] + n.acc;
export const pcOf = (n) => mod(LETTER_PC[n.letter] + n.acc, 12);
export const stepOf = (n) => n.oct * 7 + n.letter;
export const atStep = (step, acc = 0) => ({ letter: mod(step, 7), oct: Math.floor(step / 7), acc });
export const sameNote = (a, b) => a.letter === b.letter && a.acc === b.acc;

/** The note `steps` letters and `semis` semitones above n (or below, if negative), correctly spelled. */
export function above(n, steps, semis) {
  const s = n.letter + steps;
  const letter = mod(s, 7), oct = n.oct + Math.floor(s / 7);
  return { letter, oct, acc: midiOf(n) + semis - (12 * (oct + 1) + LETTER_PC[letter]) };
}

// ---------- scales ----------
// Letters used by scales that do not have seven notes, as steps above the tonic; seven-note scales use each letter once.
const SCALE_STEPS = {
  majPent: [0, 1, 2, 4, 5], minPent: [0, 2, 3, 4, 6], blues: [0, 2, 3, 4, 4, 6], majBlues: [0, 1, 2, 2, 4, 5], wholeTone: [0, 1, 2, 3, 4, 6],
  dimHW: [0, 1, 2, 2, 3, 4, 5, 6], dimWH: [0, 1, 2, 3, 4, 5, 5, 6], bebopDom: [0, 1, 2, 3, 4, 5, 6, 6], bebopMaj: [0, 1, 2, 3, 4, 4, 5, 6], hirajoshi: [0, 1, 2, 4, 5], inSen: [0, 1, 3, 4, 6],
};
/** The notes of a scale from its tonic up to the octave. */
export function scaleNotes(tonic, id) {
  const iv = SCALES[id].iv, steps = SCALE_STEPS[id] || iv.map((_, i) => i);
  return [...iv.map((x, i) => above(tonic, steps[i], x)), above(tonic, 7, 12)];
}

// ---------- chords ----------
const CHORD_STEP = { 0: 0, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6, 13: 8, 14: 8, 15: 8, 17: 10, 18: 10, 20: 12, 21: 12 };
export const chordNotes = (root, id) => CHORDS[id].iv.map((x) => above(root, id === 'dim7' && x === 9 ? 6 : CHORD_STEP[x], x));
/** k-th inversion, lowest note first: note k is in the bass, less than an octave above the root, and the others lie above it. */
export function invert(notes, k) {
  if (!k) return notes.slice();
  const down = (n) => { let oct = n.oct; while (midiOf({ ...n, oct }) - midiOf(notes[0]) >= 12) oct--; return { ...n, oct }; };
  const bass = down(notes[k]), rest = notes.filter((_, i) => i !== k).map(down);
  return [bass, ...rest.map((n) => (midiOf(n) < midiOf(bass) ? { ...n, oct: n.oct + 1 } : n)).sort((a, b) => midiOf(a) - midiOf(b))];
}

// ---------- intervals: [short name, letter steps, semitones] ----------
export const SPELLED_INTERVALS = [['m2', 1, 1], ['M2', 1, 2], ['A2', 1, 3], ['m3', 2, 3], ['M3', 2, 4], ['d4', 3, 4], ['P4', 3, 5], ['A4', 3, 6], ['d5', 4, 6], ['P5', 4, 7], ['A5', 4, 8], ['m6', 5, 8], ['M6', 5, 9], ['A6', 5, 10], ['d7', 6, 9], ['m7', 6, 10], ['M7', 6, 11], ['P8', 7, 12]];
const QUALITY = { P: 'perfect', M: 'major', m: 'minor', A: 'augmented', d: 'diminished', AA: 'doubly augmented', dd: 'doubly diminished' };
const NUMBER = ['', 'unison', '2nd', '3rd', '4th', '5th', '6th', '7th', 'octave'];
export const longInterval = (short) => { const [, q, n] = short.match(/^(\D+)(\d+)$/); return `${QUALITY[q]} ${NUMBER[n] || n + 'th'}`; };
/** Name of the interval from a up to the next b (within an octave), or null if it has no usual name. */
export function intervalBetween(a, b) {
  const steps = mod(b.letter - a.letter, 7), diff = mod(pcOf(b) - pcOf(a) - MAJOR[steps] + 6, 12) - 6;
  const q = [0, 3, 4].includes(steps) ? { 0: 'P', 1: 'A', 2: 'AA', '-1': 'd', '-2': 'dd' }[diff] : { 0: 'M', '-1': 'm', 1: 'A', 2: 'AA', '-2': 'd', '-3': 'dd' }[diff];
  if (!q) return null;
  return steps === 0 && diff < 0 ? q + 8 : q + (steps + 1);
}

// ---------- keys: all fifteen signatures of each mode, from seven flats to seven sharps ----------
export const ALL_KEYS = {
  major: ['C♭', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯'],
  minor: ['A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'A♯'],
};
/** The key with `count` sharps (or, if negative, flats). */
export const keyWith = (count, mode = 'major') => makeKey(ALL_KEYS[mode][count + 7], mode);

// ---------- analysis ----------
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const FORM = { maj: ['', 1], min: ['', 0], dim: ['°', 0], aug: ['⁺', 1], maj7: ['ᵐᵃʲ⁷', 1], dom7: ['⁷', 1], min7: ['⁷', 0], m7b5: ['ø⁷', 0], dim7: ['°⁷', 0], mMaj7: ['ᵐᵃʲ⁷', 0], aug7: ['⁺⁷', 1] };
export const ANALYSED = Object.keys(FORM);
const FIGURES = { 3: ['', '⁶', '⁶₄'], 4: ['⁷', '⁶₅', '⁴₃', '⁴₂'] };
/** Roman numeral of a chord in a key, by the letter of its root. In minor the raised seventh degree takes no sign, as is usual. */
export function numeralOf(key, root, id, inv = 0) {
  const d = mod(root.letter - key.letter, 7), alt = mod(pcOf(root) - key.tonicPc - key.scale[d] + 6, 12) - 6;
  const raised7 = key.mode === 'minor' && d === 6 && alt === 1;
  const [suffix, upper] = FORM[id], figs = FIGURES[CHORDS[id].iv.length];
  return (raised7 ? '' : accText(alt)) + (upper ? ROMAN[d] : ROMAN[d].toLowerCase()) + (inv ? suffix.replace('⁷', '') + figs[inv] : suffix);
}
/** The seven triads (size 3) or seventh chords (size 4) of a key: [{ numeral, root, id, notes }]. Minor takes V and vii° from the harmonic scale. */
export function diatonicChords(key, size = 3) {
  const tonic = { letter: key.letter, acc: makeAcc(key), oct: 4 };
  const deg = (i, raise) => { const o = Math.floor(i / 7), k = mod(i, 7); return above(tonic, i, key.scale[k] + 12 * o + (raise && k === 6 ? 1 : 0)); };
  return ROMAN.map((_, d) => {
    const notes = [0, 2, 4, 6].slice(0, size).map((k) => deg(d + k, key.mode === 'minor' && (d === 4 || d === 6)));
    const shape = notes.map((n) => midiOf(n) - midiOf(notes[0])).join();
    const id = ANALYSED.find((x) => CHORDS[x].iv.join() === shape);
    return { numeral: numeralOf(key, notes[0], id), root: notes[0], id, notes };
  });
}
const makeAcc = (key) => mod(key.tonicPc - LETTER_PC[key.letter] + 6, 12) - 6;
export const tonicOf = (key, oct = 4) => ({ letter: key.letter, acc: makeAcc(key), oct });
/** "V⁷/ii" if a major triad or dominant seventh outside the key resolves a fifth down to one of its chords, else null. */
export function secondaryOf(key, root, id) {
  if (id !== 'maj' && id !== 'dom7') return null;
  if (id === 'maj' && diatonicChords(key).some((c) => sameNote(c.root, root) && c.id === 'maj')) return null;
  const goal = diatonicChords(key).find((c, d) => d > 0 && (c.id === 'maj' || c.id === 'min') && sameNote(c.root, above(root, -4, -7)));
  return goal ? `V${id === 'dom7' ? '⁷' : ''}/${goal.numeral}` : null;
}

// ---------- twelve-tone matrix ----------
/** Rows are P forms, columns I forms; the first row is the row itself. */
export const matrixOf = (row) => row.map((r) => row.map((x) => mod(x - r + row[0], 12)));
