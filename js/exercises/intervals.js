import * as why from '../explain.js';
import { runQuiz, ON_WRONG } from '../ui.js';
import { INTERVALS, randInt, pick } from '../theory.js';
import { playNote, playChord, now, stopAll } from '../audio.js';
import { adaptivePick } from '../storage.js';

const BY = Object.fromEntries(INTERVALS.map((i) => [i.semis, i]));

const ex = {
  id: 'intervals',
  title: 'Intervals',
  icon: '↕️',
  category: 'Intervals & chords',
  desc: 'Identify melodic (up / down) and harmonic intervals, including compound intervals.',
  defaults: { set: [2, 4, 5, 7, 12], dir: 'asc', root: 'random', labels: 'short', tempo: 0.7, onWrong: 'retry', adaptive: true },
  settings: [
    { key: 'set', label: 'Intervals', type: 'multi', min: 2, options: INTERVALS.filter((i) => i.semis > 0).map((i) => [i.semis, i.short]),
      presets: { 'Starter': [2, 4, 5, 7, 12], 'Thirds & 6ths': [3, 4, 8, 9], 'Within octave': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'Compound': [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24], 'All': INTERVALS.slice(1).map((i) => i.semis) } },
    { key: 'dir', label: 'Direction', type: 'seg', options: [['asc', 'Ascending'], ['desc', 'Descending'], ['harm', 'Harmonic'], ['mixed', 'Mixed']] },
    { key: 'root', label: 'Starting note', type: 'seg', options: [['random', 'Random'], ['C', 'Always C']] },
    { key: 'labels', label: 'Labels', type: 'seg', options: [['short', 'm3, P5…'], ['long', 'Minor 3rd…']] },
    { key: 'tempo', label: 'Note length (s)', type: 'number', min: 0.3, max: 1.5, step: 0.1 },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive (practise weak intervals more)', type: 'toggle' },
  ],
  mount(root, s) {
    return runQuiz(root, {
      id: ex.id,
      choices: (s) => s.set.slice().sort((a, b) => a - b).map((x) => ({ value: x, label: s.labels === 'long' ? BY[x].name : BY[x].short, sub: s.labels === 'long' ? null : BY[x].name })),
      makeQuestion(s) {
        const dir = s.dir === 'mixed' ? pick(['asc', 'desc', 'harm']) : s.dir;
        const semis = adaptivePick(ex.id, s.set, (x) => `${dir}:${x}`, s.adaptive);
        const maxSpan = Math.max(...s.set);
        const lo = s.root === 'C' ? (dir === 'desc' ? 60 - semis : 60) : randInt(48, Math.max(50, 79 - maxSpan));
        const top = lo + semis;
        const play = (iv = semis) => {
          stopAll();
          const t = now();
          const d = s.tempo;
          if (dir === 'harm') playChord([lo, lo + iv], t, d * 2.2, 0.75);
          else if (dir === 'asc') { playNote(lo, t, d); playNote(lo + iv, t + d, d * 1.4); }
          else { playNote(top, t, d); playNote(top - iv, t + d, d * 1.4); }
        };
        const dirLabel = { asc: 'ascending', desc: 'descending', harm: 'harmonic' }[dir];
        return {
          parts: 1, prompt: `Identify the ${dirLabel} interval`,
          answer: () => semis, item: () => `${dir}:${semis}`, itemFor: (v) => `${dir}:${v}`,
          play: () => play(), playChoice: (v) => play(v), why: why.interval,
        };
      },
    }, s);
  },
};
export default ex;
