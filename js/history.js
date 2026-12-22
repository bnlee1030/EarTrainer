// Music history: all chapters, grouped by era.
import { HISTORY_1 } from './history-1.js';
import { HISTORY_2 } from './history-2.js';
import { HISTORY_3 } from './history-3.js';

export const HISTORY = [...HISTORY_1, ...HISTORY_2, ...HISTORY_3];

export const HISTORY_UNITS = [
  ['Orientation', ['hist-intro']],
  ['The Middle Ages', ['hist-antiquity', 'hist-medieval', 'hist-arsnova']],
  ['The Renaissance', ['hist-renaissance1', 'hist-renaissance2', 'hist-renaissance3']],
  ['The Baroque', ['hist-baroque1', 'hist-baroque2', 'hist-baroque3']],
  ['The Classical Era', ['hist-classical', 'hist-beethoven']],
  ['The Nineteenth Century', ['hist-romantic1', 'hist-opera19', 'hist-romantic2']],
  ['The Twentieth Century & After', ['hist-modern1', 'hist-modern2', 'hist-postwar']],
  ['Beyond the Concert Hall', ['hist-american', 'hist-world']],
];

/** All self-check questions, tagged with their chapter. */
export function historyQuestions() {
  return HISTORY.flatMap((c) => c.blocks.filter((b) => b.quiz).flatMap((b) => b.quiz.map((q, i) => ({ ...q, chapter: c.id, chapterTitle: c.title, key: `${c.id}:${i}` }))));
}
