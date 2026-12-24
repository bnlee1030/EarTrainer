// Jazz harmony by ear: chord qualities in jazz voicings, ii–V types, turnarounds, swing feel.
import * as why from '../explain.js';
import { runQuiz, ON_WRONG } from '../ui.js';
import { voiceChord, randInt, pick, mod, KEY_NAMES, makeKey } from '../theory.js';
import { playChord, playNote, click, now, stopAll } from '../audio.js';
import { adaptivePick } from '../storage.js';

// Upper-structure intervals (no root: the bass plays it). Labels as on a lead sheet.
const QUALITIES = {
  maj7: { label: 'maj7', name: 'Major 7th', up: [4, 7, 11, 14] },
  six9: { label: '6/9', name: 'Major 6/9', up: [4, 9, 14] },
  m7: { label: 'm7', name: 'Minor 7th', up: [3, 7, 10, 14] },
  mMaj7: { label: 'm(maj7)', name: 'Minor-major 7th', up: [3, 7, 11, 14] },
  dom7: { label: '7', name: 'Dominant 7th (9)', up: [4, 10, 14] },
  dom13: { label: '13', name: 'Dominant 13th', up: [4, 10, 14, 21] },
  sus: { label: '7sus4', name: 'Suspended dominant', up: [5, 10, 14] },
  b9: { label: '7♭9', name: 'Dominant ♭9', up: [4, 10, 13] },
  alt: { label: '7alt', name: 'Altered (♯9 ♭13)', up: [4, 10, 15, 20] },
  s11: { label: '7♯11', name: 'Lydian dominant', up: [4, 10, 14, 18] },
  m7b5: { label: 'ø7', name: 'Half-diminished', up: [3, 6, 10] },
  dim7: { label: '°7', name: 'Diminished 7th', up: [3, 6, 9] },
};

// root offsets (semitones from tonic) and quality ids
const CADENCES = {
  major: { label: 'Major ii–V–I', sub: 'Dm7 – G7 – Cmaj7', chords: [[2, 'm7'], [7, 'dom13'], [0, 'maj7']] },
  minor: { label: 'Minor ii–V–i', sub: 'Dø7 – G7♭9 – Cm(maj7)', chords: [[2, 'm7b5'], [7, 'b9'], [0, 'mMaj7']] },
  tritone: { label: 'Tritone sub', sub: 'Dm7 – D♭7 – Cmaj7', chords: [[2, 'm7'], [1, 'dom7'], [0, 'maj7']] },
  backdoor: { label: 'Backdoor', sub: 'Fm7 – B♭7 – Cmaj7', chords: [[5, 'm7'], [10, 'dom7'], [0, 'maj7']] },
  deceptive: { label: 'ii–V to vi', sub: 'Dm7 – G7 – Am7', chords: [[2, 'm7'], [7, 'dom13'], [9, 'm7']] },
};
const TURNAROUNDS = {
  basic: { label: 'I – vi – ii – V', sub: 'Cmaj7 Am7 Dm7 G7', chords: [[0, 'maj7'], [9, 'm7'], [2, 'm7'], [7, 'dom13']] },
  secondary: { label: 'I – VI7 – ii – V', sub: 'Cmaj7 A7 Dm7 G7', chords: [[0, 'maj7'], [9, 'b9'], [2, 'm7'], [7, 'dom13']] },
  iii: { label: 'iii – VI7 – ii – V', sub: 'Em7 A7 Dm7 G7', chords: [[4, 'm7'], [9, 'b9'], [2, 'm7'], [7, 'dom13']] },
  tritone: { label: 'I – ♭III7 – ♭VI7 – ♭II7', sub: 'Cmaj7 E♭7 A♭7 D♭7', chords: [[0, 'maj7'], [3, 'dom7'], [8, 'dom7'], [1, 'dom7']] },
};

/** Play a list of [rootPc, quality] as rootless voicings over a walking-ish bass, voice-led. */
function playChanges(chords, tonicPc, beat = 1.1, at = now()) {
  let prev = null;
  chords.forEach(([off, q], i) => {
    const rootPc = mod(tonicPc + off, 12);
    const pcs = QUALITIES[q].up.map((x) => rootPc + x);
    const upper = voiceChord(pcs, prev, 52, 74);
    prev = upper;
    let bass = 36 + rootPc; if (bass > 45) bass -= 12;
    const t = at + i * beat * 2;
    playNote(bass, t, beat * 2 * 0.95, 0.8);
    playChord(upper, t + 0.02, beat * 2 * 0.9, 0.5);
  });
  return at + chords.length * beat * 2;
}

const ex = {
  id: 'jazz',
  title: 'Jazz Harmony',
  icon: '',
  category: 'Jazz',
  desc: 'Jazz chord qualities in real voicings, ii–V–Is and their substitutes, turnarounds, and swing feel — by ear.',
  defaults: { task: 'qualities', set: ['maj7', 'm7', 'dom7', 'm7b5', 'dim7'], cadences: ['major', 'minor'], onWrong: 'retry', adaptive: true, tempo: 120 },
  settings: [
    { key: 'task', label: 'Listen for', type: 'select', options: [['qualities', 'Chord quality'], ['cadence', 'ii–V–I type & substitutes'], ['turnaround', 'Turnarounds'], ['swing', 'Swing or straight']] },
    { key: 'set', label: 'Chord types', type: 'multi', min: 2, when: (s) => s.task === 'qualities', options: Object.entries(QUALITIES).map(([k, v]) => [k, v.label]),
      presets: { 'Basic 7ths': ['maj7', 'm7', 'dom7', 'm7b5', 'dim7'], 'Minor colours': ['m7', 'mMaj7', 'm7b5', 'dim7'], 'Dominant colours': ['dom7', 'dom13', 'sus', 'b9', 'alt', 's11'], 'Everything': Object.keys(QUALITIES) } },
    { key: 'cadences', label: 'Progressions', type: 'multi', min: 2, when: (s) => s.task === 'cadence', options: Object.entries(CADENCES).map(([k, v]) => [k, v.label]) },
    { key: 'tempo', label: 'Tempo (swing)', type: 'number', min: 80, max: 240, step: 10, when: (s) => s.task === 'swing' },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive', type: 'toggle' },
  ],
  mount(root, s) {
    return runQuiz(root, {
      id: ex.id,
      cols: (s2, c) => (c.length > 6 ? 3 : 2),
      choices: () => {
        if (s.task === 'qualities') return s.set.map((k) => ({ value: k, label: QUALITIES[k].label, sub: QUALITIES[k].name }));
        if (s.task === 'cadence') return s.cadences.map((k) => ({ value: k, label: CADENCES[k].label, sub: CADENCES[k].sub }));
        if (s.task === 'turnaround') return Object.entries(TURNAROUNDS).map(([k, v]) => ({ value: k, label: v.label, sub: v.sub }));
        return [{ value: 'swing', label: 'Swung', sub: 'long – short' }, { value: 'straight', label: 'Straight', sub: 'even eighths' }];
      },
      makeQuestion() {
        const tonicPc = makeKey(pick(KEY_NAMES.major)).tonicPc;
        if (s.task === 'qualities') {
          const q = adaptivePick(ex.id, s.set, (k) => `q:${k}`, s.adaptive);
          const rootPc = randInt(0, 11);
          const play = (qq = q) => { stopAll(); playChanges([[0, qq]], rootPc, 1.2); };
          return { parts: 1, prompt: 'Which chord quality? (root in the bass, rootless voicing above)', answer: () => q, item: () => `q:${q}`, itemFor: (v) => `q:${v}`, why: (v, r) => `Compared with ${QUALITIES[v].label}, ${why.chordChange([0, ...QUALITIES[v].up], [0, ...QUALITIES[r].up])}.`, play: () => play(), playChoice: (v) => play(v) };
        }
        if (s.task === 'cadence') {
          const c = adaptivePick(ex.id, s.cadences, (k) => `c:${k}`, s.adaptive);
          const play = (cc = c) => { stopAll(); playChanges(CADENCES[cc].chords, tonicPc); };
          return { parts: 1, prompt: 'What kind of cadence is this?', answer: () => c, item: () => `c:${c}`, itemFor: (v) => `c:${v}`, why: (v, r) => why.changes(...[v, r].map((x) => CADENCES[x].sub.split(' – '))), play: () => play(), playChoice: (v) => play(v) };
        }
        if (s.task === 'turnaround') {
          const t = adaptivePick(ex.id, Object.keys(TURNAROUNDS), (k) => `t:${k}`, s.adaptive);
          const play = (tt = t) => { stopAll(); const e = playChanges(TURNAROUNDS[tt].chords, tonicPc, 0.75); playChanges([[0, 'maj7']], tonicPc, 0.75, e); };
          return { parts: 1, prompt: 'Which turnaround leads back to the tonic?', answer: () => t, item: () => `t:${t}`, itemFor: (v) => `t:${v}`, why: (v, r) => why.changes(...[v, r].map((x) => TURNAROUNDS[x].sub.split(' '))), play: () => play(), playChoice: (v) => play(v) };
        }
        // swing vs straight: a bebop-ish line in eighths over bass and ride clicks
        const swung = Math.random() < 0.5;
        const line = [0, 2, 4, 7, 9, 7, 4, 2, 0, -3, 0, 2, 4, 2, 0, -1].map((x) => 72 + tonicPc % 12 - 12 + x);
        const play = (sw = swung) => {
          stopAll();
          const beat = 60 / s.tempo;
          const t0 = now() + 0.1;
          for (let b = 0; b < 8; b++) { click(t0 + b * beat, b % 4 === 0, 0.25); playNote(36 + mod(tonicPc + [0, 4, 7, 9, 0, 4, 7, 9][b], 12), t0 + b * beat, beat * 0.9, 0.6); }
          line.forEach((m, i) => { const beatN = Math.floor(i / 2), off = i % 2 ? (sw ? 2 / 3 : 1 / 2) : 0; playNote(m, t0 + (beatN + off) * beat, beat * (i % 2 ? (sw ? 1 / 3 : 1 / 2) : (sw ? 2 / 3 : 1 / 2)) * 0.95, i % 2 ? 0.75 : 0.65); });
        };
        return { parts: 1, prompt: 'Are the eighth notes swung or straight?', answer: () => (swung ? 'swing' : 'straight'), item: () => (swung ? 's:swing' : 's:straight'), play: () => play(), playChoice: (v) => play(v === 'swing'), why: (v, r) => why.swing(r) };
      },
    }, s);
  },
};
export default ex;
