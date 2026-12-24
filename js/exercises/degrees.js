// Functional ear training: cadence establishes key, identify the scale degree of notes.
import * as why from '../explain.js';
import { runQuiz, ON_WRONG } from '../ui.js';
import { DIATONIC_SEMIS, tonicNear, randInt, mod } from '../theory.js';
import { playNote, playSeq, now, stopAll } from '../audio.js';
import { adaptivePick } from '../storage.js';
import { pianoInput } from '../piano-input.js';
import { degLabel, degSub, KEY_FIELDS, sessionKey, playCadence } from './common.js';

// seconds per chord of the cadence (the target follows on the next beat) and per note of the resolution
const CADENCE_STEP = { slow: 0.85, medium: 0.5, fast: 0.32 };
const RESOLVE_STEP = { vslow: 0.9, slow: 0.6, medium: 0.4, fast: 0.25, vfast: 0.15 };
const RESOLVE = [['off', 'Off'], ['vslow', 'Very slow'], ['slow', 'Slow'], ['medium', 'Medium'], ['fast', 'Fast'], ['vfast', 'Very fast']];

const isBlack = (m) => [1, 3, 6, 8, 10].includes(mod(m, 12));
const whiteBelow = (m) => (isBlack(m) ? m - 1 : m), whiteAbove = (m) => (isBlack(m) ? m + 1 : m);

const SETS = {
  triad: (m) => [0, m === 'minor' ? 3 : 4, 7],
  lower: (m) => DIATONIC_SEMIS[m].slice(0, 5),
  upper: (m) => [0, ...DIATONIC_SEMIS[m].slice(4)],
  diatonic: (m) => DIATONIC_SEMIS[m],
  chromatic: () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

function allowed(s, mode) {
  return s.degreeSet === 'custom' ? s.custom.slice().sort((a, b) => a - b) : SETS[s.degreeSet](mode);
}

/** Resolution path from a note to the nearest tonic (1–4 down, 5–7 up), FET-style. */
function resolution(midi, semis, mode) {
  const dia = DIATONIC_SEMIS[mode];
  const base = midi - semis;
  const path = [midi];
  if (semis === 0) return path;
  if (semis < 6) {
    for (let i = dia.length - 1; i >= 0; i--) if (dia[i] < semis) path.push(base + dia[i]);
  } else {
    for (const d of [...dia, 12]) if (d > semis) path.push(base + d);
  }
  return path;
}

const ex = {
  id: 'degrees',
  title: 'Scale Degrees',
  icon: '🎯',
  category: 'Functional hearing',
  desc: 'Hear a cadence, then play or name each note that follows, by its place in the key (after Alain Benbassat’s method).',
  defaults: {
    mode: 'major', keyChoice: 'random', changeEvery: 10, cadence: 'I-IV-V-I', cadenceAlways: true,
    degreeSet: 'diatonic', custom: [0, 4, 7], notes: 1, octaves: 1, tempo: 80, answer: 'piano', cadenceSpeed: 'medium', resolve: 'medium', onWrong: 'retry', adaptive: true,
  },
  quick: [
    { key: 'mode', label: 'Scale', type: 'seg', options: [['major', 'Major'], ['minor', 'Minor'], ['mixed', 'Both']] },
    { key: 'degreeSet', label: 'Notes', type: 'seg', options: [['diatonic', 'In the scale'], ['chromatic', 'Chromatic']] },
    { key: 'answer', label: 'Answer', type: 'seg', options: [['piano', 'Play it'], ['buttons', 'Name it']] },
    { key: 'resolve', label: 'Resolution', type: 'select', options: RESOLVE },
  ],
  settings: [
    { key: 'answer', label: 'Answer with', type: 'seg', options: [['piano', 'Piano keys'], ['buttons', 'Degree buttons']], help: 'On the piano keys (or a MIDI piano), the right note counts in any octave.' },
    ...KEY_FIELDS,
    { key: 'cadence', label: 'Cadence', type: 'select', options: [['I-IV-V-I', 'I – IV – V – I'], ['I-IV-V7-I', 'I – IV – V7 – I'], ['ii-V-I', 'I – ii – V7 – I'], ['I-V-I', 'I – V – I'], ['I', 'Tonic chord only']] },
    { key: 'cadenceSpeed', label: 'Cadence speed', type: 'seg', options: [['slow', 'Slow'], ['medium', 'Medium'], ['fast', 'Fast']] },
    { key: 'cadenceAlways', label: 'Play cadence before every question', type: 'toggle', help: 'Off = only when the key changes (harder).' },
    { key: 'degreeSet', label: 'Degrees', type: 'select', options: [['triad', '1 3 5 (tonic triad)'], ['lower', '1 – 5'], ['upper', '5 – 1'], ['diatonic', 'All diatonic'], ['chromatic', 'Chromatic (all 12)'], ['custom', 'Custom…']] },
    { key: 'custom', label: 'Custom degrees', type: 'multi', when: (s) => s.degreeSet === 'custom', options: () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((x) => [x, degLabel(x)]), presets: { 'Do Mi Sol': [0, 4, 7], 'Major': [0, 2, 4, 5, 7, 9, 11], 'Minor': [0, 2, 3, 5, 7, 8, 10], 'Pentatonic': [0, 2, 4, 7, 9] } },
    { key: 'notes', label: 'Notes per question', type: 'number', min: 1, max: 6 },
    { key: 'octaves', label: 'Range (octaves)', type: 'number', min: 1, max: 3 },
    { key: 'tempo', label: 'Note tempo (bpm)', type: 'number', min: 40, max: 160, step: 5, when: (s) => s.notes > 1 },
    { key: 'resolve', label: 'Resolution to the tonic after answering', type: 'select', options: RESOLVE, help: 'After your answer the note walks along the scale to the tonic, so you hear where it belongs.' },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive (practise weak degrees more)', type: 'toggle' },
  ],
  mount(root, s) {
    let kb = null, last = null;
    return runQuiz(root, {
      id: ex.id,
      input: s.answer !== 'piano' ? null : (s, q, part, answer) => {
        const p = pianoInput({ lo: whiteBelow(q.lo), hi: whiteAbove(q.hi), sound: true, onKey: (m) => { last = m; answer(mod(m - q.key.tonicPc, 12)); }, onMidi: (e) => { if (e.on) { last = e.midi; answer(mod(e.midi - q.key.tonicPc, 12)); } } });
        kb = p.kb;
        for (let m = q.lo; m <= q.hi; m++) if (mod(m - q.key.tonicPc, 12) === 0) kb.mark(m, 'tonic');
        return { el: p.el, stop: p.stop, mark: (v, ok) => kb.flash(last, ok ? 'sel' : 'bad') };
      },
      cols: (s, c) => (c.length > 8 ? 4 : c.length > 4 ? 4 : c.length),
      choices: (s, q) => allowed(s, q.key.mode).map((x) => ({ value: x, label: degLabel(x), sub: degSub(x) })),
      makeQuestion(s, session) {
        const { key, changed } = sessionKey(s, session);
        const tonic = tonicNear(key, 60);
        const lo = s.octaves === 1 ? tonic : tonic - 12;
        const hi = s.octaves === 3 ? tonic + 23 : tonic + 11;
        const degs = allowed(s, key.mode);
        const notes = [];
        for (let i = 0; i < s.notes; i++) {
          const semis = adaptivePick(ex.id, degs, (x) => `${key.mode}:${x}`, s.adaptive);
          const octs = [];
          for (let o = lo - tonic; o <= hi - tonic; o += 12) if (tonic + o + semis <= hi + 0) octs.push(o);
          const midi = tonic + semis + octs[randInt(0, octs.length - 1)];
          notes.push({ semis, midi });
        }
        const step = 60 / s.tempo;
        const playNotes = (t = now()) => playSeq(notes.map((n) => n.midi), t, step, step * 0.95);
        const q = {
          key, parts: notes.length, lo: Math.min(tonic, lo), hi: Math.max(tonic + 12, hi + 1), label: (i) => degLabel(notes[i].semis),
          prompt: changed ? `New key: ${key.label}` : `Key: ${key.label}`,
          answer: (i) => notes[i].semis,
          item: (i) => `${key.mode}:${notes[i].semis}`,
          itemFor: (v) => `${key.mode}:${v}`,
          start: () => {
            stopAll();
            if (s.cadenceAlways || changed) { playNotes(playCadence(key, s.cadence, now(), CADENCE_STEP[s.cadenceSpeed])); }
            else playNotes();
          },
          play: () => { stopAll(); playNotes(); },
          refs: [
            { label: 'Cadence', fn: () => { stopAll(); playCadence(key, s.cadence, now(), CADENCE_STEP[s.cadenceSpeed]); } },
            { label: 'Tonic', fn: () => { stopAll(); playNote(tonic, now(), 1.2); } },
          ],
          playChoice: (v, i) => { stopAll(); playNote(notes[i].midi - notes[i].semis + v, now(), 0.7); },
          why: (v, r) => why.degree(v, r, key.mode),
          advance: 500, resolves: true,
          onDone: () => {
            const step2 = RESOLVE_STEP[s.resolve];
            if (!step2) return 0;
            const last = notes[notes.length - 1];
            const path = resolution(last.midi, last.semis, key.mode);
            stopAll();
            const t0 = now() + 0.15;
            playSeq(path, t0, step2, step2 * 1.05);
            if (s.answer === 'piano') { const keys = kb; path.forEach((m, i) => setTimeout(() => keys.flash(m, 'sel', step2 * 900), 200 + i * step2 * 1000)); }
            return path.length * step2 * 1000;
          },
        };
        return q;
      },
    }, s);
  },
};
export default ex;

export { resolution, mod };
