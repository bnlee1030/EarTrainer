// Name the Style: place an unfamiliar excerpt by how it is made.
import { runQuiz, ON_WRONG, h } from '../ui.js';
import { makeKey, pick } from '../theory.js';
import { adaptivePick } from '../storage.js';
import { stopAll } from '../audio.js';
import { parseExample, playExample } from '../lesson.js';
import { scoreEl } from '../engrave.js';
import { METERS } from '../rhythm.js';
import { STYLES, EXCERPTS } from '../styles.js';

/** Parse an excerpt into the two staves the engraver and the player need. */
export function readExcerpt([style, o, upper, lower]) {
  const key = o.key ? makeKey(o.key, o.mode || 'major') : null, ctx = { key, meter: o.meter };
  return { style, key, o, measures: parseExample(upper, ctx), lower: lower && parseExample(lower, ctx) };
}

const ex = {
  id: 'style',
  title: 'Name the Style',
  icon: '',
  category: 'Music history',
  desc: 'Hear a few bars you have never heard before and say what style they are in, from texture, harmony and rhythm alone.',
  defaults: { set: ['chant', 'renaissance', 'classical', 'impressionist', 'ragtime'], score: false, onWrong: 'retry', adaptive: true },
  settings: [
    { key: 'set', label: 'Styles', type: 'multi', min: 3, options: Object.entries(STYLES).map(([k, [n]]) => [k, n]),
      presets: { 'Far apart': ['chant', 'renaissance', 'classical', 'impressionist', 'ragtime'], 'Before 1800': ['chant', 'organum', 'renaissance', 'baroque', 'classical'], 'Since 1900': ['impressionist', 'atonal', 'neoclassical', 'ragtime', 'minimalist'], All: Object.keys(STYLES) } },
    { key: 'score', label: 'Show the notation with the question', type: 'toggle' },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive', type: 'toggle' },
  ],
  mount(root, s) {
    let last = null;
    const play = (x, tempo = x.o.tempo) => { stopAll(); playExample(x.measures, { bpm: tempo, lower: x.lower }); };
    return runQuiz(root, {
      id: ex.id, cols: () => 2,
      choices: () => Object.keys(STYLES).filter((k) => s.set.includes(k)).map((k) => ({ value: k, label: STYLES[k][0], sub: STYLES[k][1] })),
      makeQuestion() {
        const id = adaptivePick(ex.id, s.set, String, s.adaptive);
        const e = pick(EXCERPTS.filter((x) => x[0] === id && x !== last)); last = e;
        const x = readExcerpt(e), tempo = Math.round(x.o.tempo * pick([0.92, 1, 1.08]));
        const [name, , clues, hear] = STYLES[id];
        const staff = () => scoreEl({ key: x.key, time: x.o.meter ? METERS[x.o.meter].sig : null, measures: x.measures, barlines: !!x.o.meter, endBar: x.o.meter ? 'final' : 'none', ...(x.lower ? { lower: { clef: 'bass', measures: x.lower } } : {}) });
        const visual = h('div', {}, s.score ? staff() : null);
        return {
          parts: 1, prompt: 'Which style is this?', visual, answer: () => id, item: () => id, itemFor: (v) => v,
          play: () => play(x, tempo),
          // hearing the style you named, next to the one that was played, is where the learning happens
          playChoice: (v) => play(readExcerpt(pick(EXCERPTS.filter((y) => y[0] === v)))),
          playRight: () => play(x, tempo), why: (v) => `${STYLES[v][0]} would have ${STYLES[v][2]}.`,
          onDone: () => {
            if (!s.score) visual.append(staff());
            visual.append(h('p', { class: 'caption center' }, `${name}: ${clues}. `, 'Now the real thing: ', hear.map((w, i) => [i ? ' · ' : '', h('a', { class: 'xref', href: 'https://open.spotify.com/search/' + encodeURIComponent(w), target: '_blank', rel: 'noopener' }, w)])));
            return 5000;
          },
          reveal: () => '',
        };
      },
    }, s);
  },
};
export default ex;
