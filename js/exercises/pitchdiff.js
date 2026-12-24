// Pitch discrimination: adaptive staircase on cents difference.
import { runQuiz } from '../ui.js';
import { randInt } from '../theory.js';
import { playNote, now, stopAll } from '../audio.js';

const ex = {
  id: 'pitchdiff',
  title: 'Pitch Discrimination',
  icon: '🎚️',
  category: 'Pitch',
  desc: 'Is the second note higher or lower? Adapts down to a few cents — great for intonation.',
  defaults: { adapt: true, start: 50, timbre: 'sine', gap: 0.3 },
  settings: [
    { key: 'adapt', label: 'Change the difference as you answer', type: 'toggle', help: 'On: smaller after a right answer, larger after a wrong one. Off: always the same, as in the levels.' },
    { key: 'start', label: 'Difference to start with (cents)', type: 'number', min: 5, max: 100, step: 5 },
    { key: 'timbre', label: 'Timbre', type: 'select', options: [['sine', 'Sine'], ['piano', 'Piano'], ['organ', 'Organ'], ['strings', 'Strings']] },
    { key: 'gap', label: 'Gap between notes (s)', type: 'number', min: 0, max: 1, step: 0.1 },
  ],
  mount(root, s) {
    let cents = s.start;
    return runQuiz(root, {
      id: ex.id,
      cols: () => 2,
      choices: () => [{ value: 'lower', label: '↓ Lower' }, { value: 'higher', label: '↑ Higher' }],
      makeQuestion(s, session) {
        if (s.adapt && session.data.last != null) cents = session.data.last ? Math.max(1, cents * 0.8) : Math.min(100, cents * 1.6);
        const c = Math.round(cents);
        const base = randInt(57, 72) + (Math.random() - 0.5) * 0.5;
        const up = Math.random() < 0.5;
        const second = base + (up ? c : -c) / 100;
        const play = () => { stopAll(); const t = now(); playNote(base, t, 0.8, 0.8, s.timbre); playNote(second, t + 0.8 + s.gap, 0.8, 0.8, s.timbre); };
        const q = {
          parts: 1, prompt: `Difference: ${c} cents`,
          answer: () => (up ? 'higher' : 'lower'),
          item: () => (c <= 5 ? '≤5¢' : c <= 10 ? '6–10¢' : c <= 25 ? '11–25¢' : c <= 50 ? '26–50¢' : '>50¢'),
          play, playRight: play,
          why: () => `The second note was ${c} cent${c === 1 ? '' : 's'} ${up ? 'higher' : 'lower'}. Hum the first note, then slide to the second.`,
          onDone: (ok) => { session.data.last = ok; return 0; },
        };
        // a wrong first try also counts toward the staircase
        session.data.last = null;
        const origAnswer = q.answer;
        q.answer = (i) => origAnswer(i);
        return q;
      },
    }, { ...s, onWrong: 'reveal' });
  },
};
export default ex;
