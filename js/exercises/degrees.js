// Functional ear training: cadence establishes key, identify the scale degree of notes.
import { runQuiz, ON_WRONG } from '../ui.js';
import { DIATONIC_SEMIS, tonicNear, randInt, mod } from '../theory.js';
import { playNote, playSeq, now, stopAll } from '../audio.js';
import { adaptivePick } from '../storage.js';
import { degLabel, degSub, KEY_FIELDS, sessionKey, playCadence } from './common.js';

const CADENCE_STEP = 0.5; // seconds per cadence chord; the target follows on the next beat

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
  desc: 'Hear a cadence, then name the scale degree of each note (Functional Ear Trainer style).',
  defaults: {
    mode: 'major', keyChoice: 'random', changeEvery: 10, cadence: 'I-IV-V-I', cadenceAlways: true,
    degreeSet: 'diatonic', custom: [0, 4, 7], notes: 1, octaves: 1, tempo: 80, resolution: false, onWrong: 'retry', adaptive: true,
  },
  settings: [
    ...KEY_FIELDS,
    { key: 'cadence', label: 'Cadence', type: 'select', options: [['I-IV-V-I', 'I – IV – V – I'], ['I-IV-V7-I', 'I – IV – V7 – I'], ['ii-V-I', 'I – ii – V7 – I'], ['I-V-I', 'I – V – I'], ['I', 'Tonic chord only']] },
    { key: 'cadenceAlways', label: 'Play cadence before every question', type: 'toggle', help: 'Off = only when the key changes (harder).' },
    { key: 'degreeSet', label: 'Degrees', type: 'select', options: [['triad', '1 3 5 (tonic triad)'], ['lower', '1 – 5'], ['upper', '5 – 1'], ['diatonic', 'All diatonic'], ['chromatic', 'Chromatic (all 12)'], ['custom', 'Custom…']] },
    { key: 'custom', label: 'Custom degrees', type: 'multi', when: (s) => s.degreeSet === 'custom', options: () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((x) => [x, degLabel(x)]), presets: { 'Do Mi Sol': [0, 4, 7], 'Major': [0, 2, 4, 5, 7, 9, 11], 'Minor': [0, 2, 3, 5, 7, 8, 10], 'Pentatonic': [0, 2, 4, 7, 9] } },
    { key: 'notes', label: 'Notes per question', type: 'number', min: 1, max: 6 },
    { key: 'octaves', label: 'Range (octaves)', type: 'number', min: 1, max: 3 },
    { key: 'tempo', label: 'Note tempo (bpm)', type: 'number', min: 40, max: 160, step: 5, when: (s) => s.notes > 1 },
    { key: 'resolution', label: 'Play resolution to tonic after answering', type: 'toggle' },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive (practise weak degrees more)', type: 'toggle' },
  ],
  mount(root, s) {
    return runQuiz(root, {
      id: ex.id,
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
          key, parts: notes.length,
          prompt: changed ? `New key: ${key.label}` : `Key: ${key.label}`,
          answer: (i) => notes[i].semis,
          item: (i) => `${key.mode}:${notes[i].semis}`,
          itemFor: (v) => `${key.mode}:${v}`,
          start: () => {
            stopAll();
            if (s.cadenceAlways || changed) { playNotes(playCadence(key, s.cadence, now(), CADENCE_STEP)); }
            else playNotes();
          },
          play: () => { stopAll(); playNotes(); },
          refs: [
            { label: 'Cadence', fn: () => { stopAll(); playCadence(key, s.cadence, now(), CADENCE_STEP); } },
            { label: 'Tonic', fn: () => { stopAll(); playNote(tonic, now(), 1.2); } },
          ],
          playChoice: (v, i) => { stopAll(); playNote(notes[i].midi - notes[i].semis + v, now(), 0.7); },
          advance: 500,
          onDone: () => {
            if (!s.resolution) return 0;
            const last = notes[notes.length - 1];
            const path = resolution(last.midi, last.semis, key.mode);
            stopAll();
            const step2 = 0.32;
            playSeq(path, now() + 0.15, step2, step2 * 1.05);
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
