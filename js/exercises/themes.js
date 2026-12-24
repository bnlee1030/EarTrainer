// Know the Theme: recognise famous works (or their composer or era) from their opening notes.
import { runQuiz, ON_WRONG, h } from '../ui.js';
import { shuffle, makeKey } from '../theory.js';
import { adaptivePick } from '../storage.js';
import { parseExample, playExample } from '../lesson.js';
import { scoreEl } from '../engrave.js';
import { METERS } from '../rhythm.js';
import { stopAll } from '../audio.js';
import { THEMES } from '../themes.js';

const uniq = (a) => [...new Set(a)];
const ex = {
  id: 'themes',
  title: 'Know the Theme',
  icon: '',
  category: 'Music history',
  desc: 'Hear the opening of a famous work and name it — the “drop the needle” test of a music-history exam.',
  defaults: { ask: 'work', eras: uniq(THEMES.map((t) => t[2])), score: false, onWrong: 'reveal', adaptive: true },
  settings: [
    { key: 'ask', label: 'Name the', type: 'seg', options: [['work', 'Work'], ['composer', 'Composer'], ['era', 'Era']] },
    { key: 'eras', label: 'Eras', type: 'multi', min: 2, options: uniq(THEMES.map((t) => t[2])).map((e) => [e, e]) },
    { key: 'score', label: 'Show the notation with the question', type: 'toggle' },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive', type: 'toggle' },
  ],
  mount(root, s) {
    const pool = THEMES.filter((t) => s.eras.includes(t[2]));
    let last = null;
    return runQuiz(root, {
      id: ex.id, cols: () => 1, choices: (_, q) => q.opts,
      makeQuestion() {
        let t; do { t = adaptivePick(ex.id, pool, (x) => x[1], s.adaptive); } while (t === last && pool.length > 1);
        last = t;
        const [composer, work, era, o, n] = t;
        const key = o.key ? makeKey(o.key) : null;
        const measures = parseExample(n, { key, meter: o.meter });
        const val = (x) => (s.ask === 'work' ? x[1] : s.ask === 'composer' ? x[0] : x[2]);
        // wrong answers from the same era first: they are the plausible ones
        const near = uniq([...shuffle(THEMES.filter((x) => x[2] === era)), ...shuffle(THEMES)].map(val)).filter((v) => v !== val(t)).slice(0, 3);
        const staff = () => scoreEl({ key, clef: o.clef || 'treble', time: o.meter ? METERS[o.meter].sig : null, measures, barlines: !!o.meter, endBar: 'none' });
        const visual = h('div', {}, s.score ? staff() : null);
        return {
          parts: 1, prompt: { work: 'Which work is this?', composer: 'Who wrote this?', era: 'Which era is this from?' }[s.ask], visual,
          opts: shuffle([val(t), ...near]).map((v) => ({ value: v, label: v })), answer: () => val(t), item: () => work,
          play: () => playExample(measures, { bpm: o.tempo || 84 }), playRight: () => playExample(measures, { bpm: o.tempo || 84 }),
          playChoice: s.ask !== 'work' ? undefined : (v) => { const [, , , o2, n2] = THEMES.find((x) => x[1] === v); stopAll(); playExample(parseExample(n2, { key: o2.key ? makeKey(o2.key) : null, meter: o2.meter }), { bpm: o2.tempo || 84 }); },
          onDone: () => { if (!s.score) visual.append(staff()); return 1200; },
          reveal: () => `${composer}, ${work}`,
        };
      },
    }, s);
  },
};
export default ex;
