// Course Review: spaced-repetition cards from every course's questions and glossary terms.
import { runQuiz, h, clear } from '../ui.js';
import { srsAnswer, srsDue, srsNext, getSrs, getProgress } from '../storage.js';
import { markup } from '../lesson.js';
import { shuffle } from '../theory.js';
import { loadCards } from '../content.js';
import { COURSES, CHAPTERS } from '../courses.js';

const strip = (t) => String(t).replace(/\*\*?(.+?)\*\*?/g, '$1');

/** Courses whose cards are in play: those chosen, or, by default, every course you have begun. */
export function reviewCourses(s) {
  if (s.scope === 'chosen') return s.courses;
  const begun = COURSES.filter((c) => c.chapters.some(([id]) => getProgress().read[id] || Object.keys(getSrs()).some((k) => k.startsWith(id + ':')))).map((c) => c.id);
  return begun.length ? begun : ['h1'];
}
/** By default only cards from chapters you have read (or already met) are used. */
export function reviewPool(cards, s) {
  if (s.scope === 'chosen') return cards;
  const read = getProgress().read, seen = getSrs();
  const mine = cards.filter((c) => read[c.chapter] || seen[c.key]);
  return mine.length ? mine : cards.filter((c) => c.chapter === cards[0].chapter);
}

const ex = {
  id: 'histreview',
  title: 'Course Review',
  icon: '',
  category: 'Courses',
  desc: 'Questions and key terms from the chapters you have read, scheduled by spaced repetition: a missed card returns in minutes, a known one after days, then weeks.',
  defaults: { scope: 'read', courses: ['h1'], terms: true, onWrong: 'reveal' },
  settings: [
    { key: 'scope', label: 'Cards from', type: 'seg', options: [['read', 'Chapters I have read'], ['chosen', 'Whole courses']] },
    { key: 'courses', label: 'Courses', type: 'multi', min: 1, options: COURSES.map((c) => [c.id, `${c.title}`]), when: (s) => s.scope === 'chosen' },
    { key: 'terms', label: 'Include key terms', type: 'toggle' },
  ],
  mount(root, s) {
    let stop = null, dead = false;
    const status = h('p', { class: 'caption' }, 'Loading…');
    root.append(status);
    loadCards(reviewCourses(s)).then((all) => {
      if (dead) return;
      const pool = reviewPool(all, s).filter((c) => s.terms || !c.term);
      const byKey = new Map(pool.map((c) => [c.key, c]));
      const keys = [...byKey.keys()];
      const show = () => { const seen = keys.filter((k) => getSrs()[k]).length; clear(status).append(`${srsDue(keys).length} due · ${keys.length - seen} new · ${keys.length} cards in all`); };
      show();
      let last = null;
      stop = runQuiz(root, {
        id: ex.id,
        cols: () => 1,
        choices: (_, q) => q.opts,
        makeQuestion() {
          const card = byKey.get(srsNext(keys, last)); last = card.key;
          show();
          const visual = h('div', { class: 'hist-q' }, h('p', { class: 'caption' }, CHAPTERS[card.chapter]?.title || ''), h('p', { class: 'hist-q-text', html: markup(card.q) }));
          return {
            parts: 1, prompt: '', visual,
            opts: shuffle(card.o.map((o, i) => ({ value: i, label: strip(o) }))),
            answer: () => card.a, item: () => card.chapter, onAnswer: (ok) => srsAnswer(card.key, ok),
            label: () => strip(card.o[card.a]), play: () => {}, noReplay: true,
            reveal: () => (card.why ? ` — ${strip(card.why)}` : ''),
          };
        },
      }, { ...s, onWrong: 'reveal' });
    }).catch((e) => { if (!dead) clear(status).append(`The course text could not be loaded (${e.message}).`); });
    return () => { dead = true; if (stop) stop(); };
  },
};
export default ex;
