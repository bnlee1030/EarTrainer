import * as why from '../explain.js';
import { runQuiz, ON_WRONG } from '../ui.js';
import { NUMERALS, numeralById, voiceProgression, voiceChord, bassFor, CHORDS, pick } from '../theory.js';
import { playVoicedProgression, playChord, now, stopAll } from '../audio.js';
import { KEY_FIELDS, sessionKey, playCadence } from './common.js';

const W = { T: { T: 1, PD: 3, D: 2, SD: 1.2 }, PD: { T: 0.8, PD: 1, D: 4, SD: 0.8 }, D: { T: 5, PD: 0.4, D: 0.8, SD: 0.6 } };

function generate(pool, mode, len, startTonic, endTonic) {
  const tonic = mode === 'major' ? 'I' : 'i';
  const chords = pool.map((id) => numeralById(mode, id)).filter(Boolean);
  const seq = [startTonic ? tonic : pick(pool)];
  while (seq.length < len) {
    const prev = numeralById(mode, seq[seq.length - 1]);
    const remaining = len - seq.length;
    if (prev.to && pool.includes(prev.to)) { seq.push(prev.to); continue; }
    if (endTonic && remaining === 1 && pool.includes(tonic)) { seq.push(tonic); break; }
    const pf = prev.fn === 'SD' ? 'D' : prev.fn;
    const cands = chords.filter((c) => c.id !== prev.id && !(c.to && (!pool.includes(c.to) || remaining < 2 || (endTonic && remaining < 3))));
    if (!cands.length) { seq.push(prev.id); continue; }
    const weights = cands.map((c) => W[pf][c.fn] || 0.5);
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    let chosen = cands[cands.length - 1];
    for (let i = 0; i < cands.length; i++) { r -= weights[i]; if (r <= 0) { chosen = cands[i]; break; } }
    seq.push(chosen.id);
  }
  return seq;
}

const ex = {
  id: 'progressions',
  title: 'Chord Progressions',
  icon: '🔗',
  category: 'Functional hearing',
  desc: 'Roman-numeral dictation of progressions in a key: diatonic, borrowed and secondary chords.',
  defaults: {
    mode: 'major', keyChoice: 'random', changeEvery: 1, poolMajor: ['I', 'ii', 'IV', 'V', 'vi'], poolMinor: ['i', 'iv', 'V', 'VI', 'III'],
    length: 4, startTonic: true, endTonic: false, tempo: 60, cadenceFirst: false, onWrong: 'retry',
  },
  settings: [
    ...KEY_FIELDS,
    { key: 'poolMajor', label: 'Chords (major keys)', type: 'multi', min: 2, when: (s) => s.mode !== 'minor', options: NUMERALS.major.map((n) => [n.id, n.id]),
      presets: { 'I IV V': ['I', 'IV', 'V'], 'Pop': ['I', 'ii', 'IV', 'V', 'vi'], 'Diatonic': ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], 'Jazz 7ths': ['Imaj7', 'ii7', 'V7', 'vi7', 'IVmaj7', 'viiø7'], 'Borrowed': ['I', 'IV', 'V', 'iv', '♭VI', '♭VII', '♭III'], 'Secondary dom.': ['I', 'ii', 'IV', 'V', 'vi', 'V7/V', 'V7/vi', 'V7/ii', 'V7/IV'] } },
    { key: 'poolMinor', label: 'Chords (minor keys)', type: 'multi', min: 2, when: (s) => s.mode !== 'major', options: NUMERALS.minor.map((n) => [n.id, n.id]),
      presets: { 'i iv V': ['i', 'iv', 'V'], 'Common': ['i', 'iv', 'V', 'VI', 'III', 'VII'], 'All diatonic': ['i', 'ii°', 'III', 'iv', 'v', 'V', 'VI', 'VII', 'vii°'], '7ths': ['i7', 'iiø7', 'iv7', 'V7', 'vii°7'] } },
    { key: 'length', label: 'Chords per progression', type: 'number', min: 2, max: 8 },
    { key: 'startTonic', label: 'Always start on tonic', type: 'toggle' },
    { key: 'endTonic', label: 'Always end on tonic', type: 'toggle' },
    { key: 'tempo', label: 'Tempo (chords/min)', type: 'number', min: 30, max: 120, step: 5 },
    { key: 'cadenceFirst', label: 'Play a cadence first', type: 'toggle' },
    ON_WRONG,
  ],
  mount(root, s) {
    return runQuiz(root, {
      id: ex.id,
      cols: (s, c) => Math.min(4, c.length),
      choices: (s, q) => (q.key.mode === 'major' ? s.poolMajor : s.poolMinor).map((id) => ({ value: id, label: id })),
      makeQuestion(s, session) {
        const { key, changed } = sessionKey(s, session);
        const pool = key.mode === 'major' ? s.poolMajor : s.poolMinor;
        const ids = generate(pool, key.mode, s.length, s.startTonic && pool.includes(key.mode === 'major' ? 'I' : 'i'), s.endTonic);
        const voiced = voiceProgression(key, ids);
        const step = 60 / s.tempo;
        // never stops other sound itself: at the start the cadence is still to be heard
        const play = (t = now()) => playVoicedProgression(voiced, t, step);
        return {
          key, parts: ids.length,
          prompt: `${changed ? 'New key: ' : 'Key: '}${key.label}`,
          answer: (i) => ids[i], item: (i) => `${key.mode}:${ids[i]}`, itemFor: (v) => `${key.mode}:${v}`,
          why: (v, r) => why.numeral(key.mode, v, r),
          start: () => { stopAll(); if (s.cadenceFirst) { const t = playCadence(key); play(t + 0.6); } else play(); },
          play: () => { stopAll(); play(); },
          refs: [{ label: 'Cadence', fn: () => { stopAll(); playCadence(key); } }],
          playChoice: (v, i) => {
            stopAll();
            const n = numeralById(key.mode, v);
            const r = key.tonicPc + n.root;
            const prev = i > 0 ? voiced[i - 1].upper : null;
            const up = voiceChord(CHORDS[n.q].iv.map((x) => r + x), prev, 55, 77);
            playChord([bassFor(r), ...up], now(), 1.2, 0.7);
          },
        };
      },
    }, s);
  },
};
export default ex;
