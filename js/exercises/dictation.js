// Melodic dictation: hear a melody in a key and enter it on a keyboard.
import { h, clear, scoreBar, timers } from '../ui.js';
import { tonicNear, spellInKey, mod } from '../theory.js';
import { playSeq, playNote, now, stopAll, ac } from '../audio.js';
import { record, getSettings } from '../storage.js';
import { withDisplayAccidentals } from '../staff.js';
import { scoreEl } from '../engrave.js';
import { keyboard } from '../keyboard.js';
import { generateMelody } from '../melody.js';
import { KEY_FIELDS, sessionKey, playCadence, degLabel } from './common.js';

const ex = {
  id: 'dictation',
  title: 'Melodic Dictation',
  icon: '',
  category: 'Dictation',
  desc: 'Hear a melody after a cadence and write it down on the keyboard; see it on the staff.',
  defaults: { mode: 'major', keyChoice: 'random', changeEvery: 1, length: 5, motion: 'stepwise', range: 'octave', chromatic: false, tempo: 80, firstGiven: true, cadence: true, showDegrees: true },
  settings: [
    ...KEY_FIELDS,
    { key: 'length', label: 'Notes', type: 'number', min: 3, max: 16 },
    { key: 'motion', label: 'Motion', type: 'seg', options: [['stepwise', 'Stepwise'], ['small', 'Small leaps'], ['leaps', 'Larger leaps']] },
    { key: 'range', label: 'Range', type: 'seg', options: [['narrow', '1 – 5'], ['octave', 'Octave'], ['wide', 'Wide (5̣ – 3̇)']] },
    { key: 'chromatic', label: 'Chromatic passing/neighbour notes', type: 'toggle' },
    { key: 'tempo', label: 'Tempo (bpm)', type: 'number', min: 40, max: 160, step: 5 },
    { key: 'cadence', label: 'Play cadence before melody', type: 'toggle' },
    { key: 'firstGiven', label: 'Give the first note', type: 'toggle' },
    { key: 'showDegrees', label: 'Show scale degrees under your notes', type: 'toggle' },
  ],
  mount(root, s) {
    const T = timers();
    const score = scoreBar();
    const session = { count: 0, data: {} };
    let key, tonic, melody, input, checked, kb;

    const promptEl = h('div', { class: 'prompt' });
    const controls = h('div', { class: 'controls' });
    const staffBox = h('div', { class: 'visual' });
    const answerBox = h('div', { class: 'visual' });
    const feedbackEl = h('div', { class: 'feedback' });
    const kbBox = h('div', { class: 'kbd-box' });
    const actions = h('div', { class: 'controls' });
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, controls, staffBox, feedbackEl, answerBox, kbBox, actions));

    const playMelody = (t = now()) => playSeq(melody.map((n) => n.midi), t, 60 / s.tempo, (60 / s.tempo) * 0.92);
    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);

    function drawInput() {
      const notes = input.map((m, i) => {
        const sp = spellInKey(key, m);
        let color = null;
        if (checked) color = m === melody[i]?.midi ? 'var(--good)' : 'var(--bad)';
        return { ...sp, ticks: 12, mi: 0, color, lyric: s.showDegrees ? degLabel(mod(m - tonic, 12)) : null };
      });
      const disp = withDisplayAccidentals(key, notes);
      for (let i = input.length; i < melody.length; i++) disp.push({ ticks: 12, placeholder: true, current: i === input.length && !checked });
      clear(staffBox).append(scoreEl({ key, clef: 'treble', measures: [disp], barlines: false, endBar: input.length >= melody.length ? 'final' : 'none' }));
    }

    function newQuestion() {
      T.clear(); stopAll();
      const k = sessionKey(s, session); key = k.key;
      session.count++;
      tonic = tonicNear(key, 62);
      melody = generateMelody(key, tonic, { length: s.length, motion: s.motion, range: s.range, chromatic: s.chromatic });
      input = s.firstGiven ? [melody[0].midi] : [];
      checked = false;
      promptEl.textContent = `${k.changed ? 'New key: ' : 'Key: '}${key.label} · ${s.length} notes`;
      clear(feedbackEl); feedbackEl.className = 'feedback';
      clear(answerBox);
      clear(controls).append(
        btn('Melody', () => { stopAll(); playMelody(); }),
        btn('Cadence', () => { stopAll(); playCadence(key); }),
        btn('Tonic', () => { stopAll(); playNote(tonic, now(), 1); }),
      );
      const loM = Math.min(tonic, ...melody.map((n) => n.midi));
      const hiM = Math.max(tonic + 12, ...melody.map((n) => n.midi));
      const kLo = loM - mod(loM, 12) + (mod(loM, 12) >= 5 ? 5 : 0);
      const kHi = hiM - mod(hiM, 12) + (mod(hiM, 12) >= 5 ? 12 : 4);
      const marks = {};
      for (let m = kLo; m <= kHi; m++) if (mod(m - tonic, 12) === 0) marks[m] = 'tonic';
      kb = keyboard({ lo: kLo, hi: kHi, marks, onPress: (m) => {
        playNote(m, now(), 0.6);
        if (checked || input.length >= melody.length) return;
        input.push(m); drawInput(); updateActions();
      } });
      clear(kbBox).append(kb.el);
      updateActions();
      drawInput();
      stopAll();
      if (s.cadence) { const t = playCadence(key); playMelody(t + 0.6); } else playMelody();
    }

    function updateActions() {
      clear(actions);
      if (checked) { actions.append(btn('Next', newQuestion, 'primary')); return; }
      actions.append(
        btn('Undo', () => { if (input.length > (s.firstGiven ? 1 : 0)) { input.pop(); drawInput(); updateActions(); } }),
        btn('Clear', () => { input = s.firstGiven ? [melody[0].midi] : []; drawInput(); updateActions(); }),
        h('button', { class: 'btn primary', disabled: input.length < melody.length, onclick: check }, 'Check'),
      );
    }

    function check() {
      checked = true;
      let right = 0;
      melody.forEach((n, i) => {
        const ok = input[i] === n.midi;
        if (ok) right++;
        if (!(s.firstGiven && i === 0)) record(ex.id, `${key.mode}:${n.semis}`, ok);
      });
      const all = right === melody.length;
      score.add(all);
      drawInput();
      feedbackEl.className = 'feedback ' + (all ? 'good' : 'bad');
      feedbackEl.textContent = all ? 'Perfect.' : `${right} of ${melody.length} notes correct. The melody was:`;
      if (!all) {
        const notes = withDisplayAccidentals(key, melody.map((n) => ({ ...n, ticks: 12, mi: 0, lyric: degLabel(n.semis) })));
        clear(answerBox).append(scoreEl({ key, clef: 'treble', measures: [notes], barlines: false }));
        clear(controls).append(
          btn('Hear melody', () => { stopAll(); playMelody(); }),
          btn('Hear yours', () => { stopAll(); playSeq(input, now(), 60 / s.tempo); }),
        );
      }
      updateActions();
      if (all && getSettings().autoAdvance) T.set(newQuestion, 1800);
    }

    const start = h('button', { class: 'btn primary big start-btn', onclick: () => { start.remove(); ac(); newQuestion(); } }, 'Begin');
    actions.append(start);
    return () => { T.clear(); stopAll(); };
  },
};
export default ex;
