import * as why from '../explain.js';
import { runQuiz, ON_WRONG } from '../ui.js';
import { SCALES, randInt } from '../theory.js';
import { playSeq, now, stopAll } from '../audio.js';
import { adaptivePick } from '../storage.js';

const ex = {
  id: 'scales',
  title: 'Scales & Modes',
  icon: '🪜',
  category: 'Intervals & chords',
  desc: 'Major/minor variants, the church modes, pentatonics, symmetric & jazz scales.',
  defaults: { set: ['major', 'natMinor', 'harmMinor', 'melMinor'], dir: 'asc', tempo: 200, onWrong: 'retry', adaptive: true },
  settings: [
    { key: 'set', label: 'Scales', type: 'multi', min: 2, options: Object.entries(SCALES).map(([k, v]) => [k, v.name]),
      presets: {
        'Major & minors': ['major', 'natMinor', 'harmMinor', 'melMinor'],
        'Modes': ['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'natMinor', 'locrian'],
        'Pentatonic & blues': ['majPent', 'minPent', 'blues', 'majBlues'],
        'Symmetric': ['wholeTone', 'dimHW', 'dimWH'],
        'Melodic-minor modes': ['melMinor', 'dorianB2', 'lydAug', 'lydDom', 'mixB6', 'locrianN2', 'altered'],
        'Exotic': ['phrygDom', 'harmMajor', 'doubleHarm', 'hungMinor', 'hirajoshi', 'inSen'],
        'All': Object.keys(SCALES),
      } },
    { key: 'dir', label: 'Direction', type: 'seg', options: [['asc', 'Up'], ['desc', 'Down'], ['both', 'Up & down']] },
    { key: 'tempo', label: 'Tempo (notes/min)', type: 'number', min: 80, max: 400, step: 10 },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive', type: 'toggle' },
  ],
  mount(root, s) {
    return runQuiz(root, {
      id: ex.id,
      cols: (s, c) => (c.length > 6 ? 2 : Math.min(3, c.length)),
      choices: (s) => s.set.map((k) => ({ value: k, label: SCALES[k].name })),
      makeQuestion(s) {
        const type = adaptivePick(ex.id, s.set, String, s.adaptive);
        const tonic = randInt(52, 64);
        const play = (k = type) => {
          stopAll();
          const up = [...SCALES[k].iv, 12].map((i) => tonic + i);
          const seq = s.dir === 'asc' ? up : s.dir === 'desc' ? up.slice().reverse() : [...up, ...up.slice(0, -1).reverse()];
          playSeq(seq, now(), 60 / s.tempo);
        };
        return { parts: 1, prompt: 'Which scale is this?', answer: () => type, item: () => type, itemFor: (v) => v, play: () => play(), playChoice: (v) => play(v), why: why.scale };
      },
    }, s);
  },
};
export default ex;
