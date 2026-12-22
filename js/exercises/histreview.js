// History review: spaced-repetition drill over every music-history self-check question.
import { runQuiz } from '../ui.js';
import { adaptivePick } from '../storage.js';
import { markup } from '../lesson.js';
import { historyQuestions, HISTORY_UNITS } from '../history.js';

const strip = (t) => String(t).replace(/\*\*?(.+?)\*\*?/g, '$1');

const ex = {
  id: 'histreview',
  title: 'History Review',
  icon: '',
  category: 'Music history',
  desc: 'Every music-history self-check question in one drill; the ones you miss come back more often.',
  defaults: { units: HISTORY_UNITS.map(([u]) => u), onWrong: 'reveal', adaptive: true },
  settings: [
    { key: 'units', label: 'Eras to include', type: 'multi', min: 1, options: HISTORY_UNITS.map(([u]) => [u, u]) },
    { key: 'onWrong', label: 'On a wrong answer', type: 'seg', options: [['retry', 'Try again'], ['reveal', 'Reveal & move on']] },
    { key: 'adaptive', label: 'Adaptive (repeat missed questions)', type: 'toggle' },
  ],
  mount(root, s) {
    const chapters = new Set(HISTORY_UNITS.filter(([u]) => s.units.includes(u)).flatMap(([, ids]) => ids));
    const pool = historyQuestions().filter((q) => chapters.has(q.chapter));
    let last = null;
    return runQuiz(root, {
      id: ex.id,
      cols: () => 1,
      choices: (s2, q) => q.qd.o.map((o, i) => ({ value: i, label: strip(o) })),
      makeQuestion() {
        let item;
        do { item = adaptivePick(ex.id, pool, (x) => x.key, s.adaptive); } while (pool.length > 1 && item === last);
        last = item;
        return {
          qd: item, parts: 1, prompt: '', visual: Object.assign(document.createElement('div'), { className: 'hist-q', innerHTML: `<p class="caption">${item.chapterTitle}</p><p class="hist-q-text">${markup(item.q)}</p>` }),
          answer: () => item.a, item: () => item.key,
          label: () => strip(item.o[item.a]),
          play: () => {}, noReplay: true,
          reveal: () => (item.why ? ` — ${strip(item.why)}` : ''),
        };
      },
    }, s);
  },
};
export default ex;
