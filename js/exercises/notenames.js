// Absolute pitch: identify the note name with no reference.
import * as why from '../explain.js';
import { runQuiz, ON_WRONG } from '../ui.js';
import { SOUNDS } from '../instruments.js';
import { noteName, randInt, rand, pick } from '../theory.js';
import { playNote, playSeq, now, stopAll, preloadInstrument } from '../audio.js';
import { adaptivePick, getSettings } from '../storage.js';

const ex = {
  id: 'notenames',
  title: 'Note Names (Absolute Pitch)',
  icon: '🅰️',
  category: 'Pitch',
  desc: 'Name single notes without a reference: absolute pitch, one note at a time.',
  defaults: { set: [0, 7], octaves: 2, reference: false, wash: true, onWrong: 'retry', adaptive: true, timbre: 'global' },
  settings: [
    { key: 'set', label: 'Notes', type: 'multi', min: 2, options: () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((p) => [p, noteName(p, getSettings().accidentals)]),
      presets: { 'C & G': [0, 7], 'C E G': [0, 4, 7], 'Naturals': [0, 2, 4, 5, 7, 9, 11], 'All 12': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] } },
    { key: 'octaves', label: 'Octave range', type: 'number', min: 1, max: 4 },
    { key: 'timbre', label: 'Timbre', type: 'select', options: [['global', 'App default'], ['random', 'Random each note'], ...SOUNDS] },
    { key: 'wash', label: 'Play a quick random cluster first (clears relative pitch memory)', type: 'toggle' },
    { key: 'reference', label: 'Play reference C before each note (relative mode)', type: 'toggle' },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive', type: 'toggle' },
  ],
  mount(root, s) {
    if (s.timbre === 'random') SOUNDS.forEach(([k]) => preloadInstrument(k)); else if (s.timbre !== 'global') preloadInstrument(s.timbre);
    return runQuiz(root, {
      id: ex.id,
      cols: (s, c) => Math.min(4, c.length),
      choices: (s) => s.set.slice().sort((a, b) => a - b).map((p) => ({ value: p, label: noteName(p, getSettings().accidentals) })),
      makeQuestion(s) {
        const pc = adaptivePick(ex.id, s.set, String, s.adaptive);
        const loOct = 4 - Math.floor(s.octaves / 2);
        const midi = (loOct + 1) * 12 + pc + 12 * rand(s.octaves);
        const inst = s.timbre === 'global' ? undefined : s.timbre === 'random' ? pick(SOUNDS.filter(([k]) => k !== 'synthpiano'))[0] : s.timbre;
        const play = (m = midi, t = now()) => { playNote(m, t, 1.4, 0.8, inst); };
        return {
          parts: 1, prompt: 'Name this note',
          answer: () => pc, item: () => String(pc), itemFor: (v) => String(v),
          start: () => {
            stopAll();
            let t = now();
            if (s.wash) { const w = Array.from({ length: 6 }, () => randInt(48, 84)); t = playSeq(w, t, 0.07, 0.1, 0.4) + 0.6; }
            if (s.reference) { playNote(60, t, 0.8); t += 1.1; }
            play(midi, t);
          },
          why: (v, r) => why.pitch(noteName(v, getSettings().accidentals), v, r),
          play: () => { stopAll(); play(); },
          playChoice: (v) => { stopAll(); play(midi - pc + v); },
          reveal: () => `(${noteName(midi, getSettings().accidentals, true)})`,
        };
      },
    }, s);
  },
};
export default ex;
