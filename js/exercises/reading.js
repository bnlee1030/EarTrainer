// Clef & Score Reading: C clefs, transposing instruments, chords in open score, and lines to play.
import { runQuiz, ON_WRONG, h, clear, scoreBar, timers } from '../ui.js';
import { LETTERS, LETTER_PC, mod, pick, rand, shuffle } from '../theory.js';
import { playChord, playNote, now, stopAll } from '../audio.js';
import { adaptivePick, record } from '../storage.js';
import { scoreEl } from '../engrave.js';
import { above, SHAPES } from './written.js';
import { pianoInput } from '../piano-input.js';

const SYM = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
export const nameOf = (n) => LETTERS[mod(n.letter, 7)] + SYM[n.acc];
export const midiOf = (n) => 12 * (n.oct + 1) + LETTER_PC[n.letter] + n.acc;
const stepOf = (n) => n.oct * 7 + n.letter;
const noteAt = (step, acc = 0) => ({ letter: mod(step, 7), oct: Math.floor(step / 7), acc });
/** One engraving event for a spelled note (accidentals always printed: these examples have no key signature). */
const ev = (n, ticks = 48, extra = {}) => ({ ticks, step: stepOf(n), showAcc: n.acc || null, ...extra });

// bottom and top line of each staff, in steps (octave × 7 + letter)
export const CLEFS = { treble: { name: 'Treble', lines: [30, 38] }, alto: { name: 'Alto', lines: [24, 32] }, tenor: { name: 'Tenor', lines: [22, 30] }, bass: { name: 'Bass', lines: [18, 26] } };
const WHERE = { treble: 'the G clef marks G on the second line', alto: 'middle C is on the middle line', tenor: 'middle C is on the fourth line', bass: 'the F clef marks F on the fourth line' };

// what each instrument sounds, relative to what is written: [letter steps, semitones]
export const INSTRUMENTS = [
  ['Clarinet in B♭', -1, -2, 'a major 2nd lower'], ['Clarinet in A', -2, -3, 'a minor 3rd lower'], ['Trumpet in B♭', -1, -2, 'a major 2nd lower'],
  ['Horn in F', -4, -7, 'a perfect 5th lower'], ['Cor anglais', -4, -7, 'a perfect 5th lower'], ['Alto saxophone (E♭)', -5, -9, 'a major 6th lower'],
  ['Tenor saxophone (B♭)', -8, -14, 'a major 9th lower'], ['Clarinet in E♭', 2, 3, 'a minor 3rd higher'], ['Alto flute (G)', -3, -5, 'a perfect 4th lower'], ['Trumpet in D', 1, 2, 'a major 2nd higher'],
];

// open scores: [label, clef, lowest and highest sounding note, transposition as above]
const SCORES = {
  quartet: [['Violin I', 'treble', 67, 84], ['Violin II', 'treble', 57, 74], ['Viola', 'alto', 50, 67], ['Cello', 'bass', 36, 55]],
  winds: [['Oboe', 'treble', 67, 84], ['Clarinet in B♭', 'treble', 57, 74, -1, -2], ['Horn in F', 'treble', 48, 65, -4, -7], ['Bassoon', 'bass', 36, 55]],
};

/** A chord spread over the staves of a score. Returns { root, shape, notes: sounding, written } from the top staff down. */
export function scoreChord(kind, shape) {
  const parts = SCORES[kind];
  for (;;) {
    const root = { letter: rand(7), oct: 4, acc: pick([0, 0, 0, 1, -1]) };
    const tones = SHAPES[shape].map(([a, b]) => above(root, a, b));
    const order = shuffle(tones.length === 3 ? [...tones, tones[0]] : tones);
    const notes = parts.map(([, , lo, hi], i) => {
      const fits = [2, 3, 4, 5].map((oct) => ({ ...order[i], oct })).filter((n) => midiOf(n) >= lo && midiOf(n) <= hi);
      return fits.length ? pick(fits) : null;
    });
    if (notes.some((n) => !n) || notes.some((n, i) => i && midiOf(n) >= midiOf(notes[i - 1]))) continue;
    const written = notes.map((n, i) => (parts[i][4] ? above(n, -parts[i][4], -parts[i][5]) : n));
    if ([...tones, ...written].some((n) => Math.abs(n.acc) > 1)) continue;
    return { root, shape, notes, written };
  }
}

/** A line of n notes within one clef: mostly steps, some small leaps. */
export function readingLine(clef, n) {
  const [lo, hi] = CLEFS[clef].lines, out = [lo + 2 + rand(5)];
  while (out.length < n) {
    const s = out[out.length - 1] + pick([1, 1, -1, -1, 2, -2, 3, -3]);
    if (s >= lo - 2 && s <= hi + 2) out.push(s);
  }
  return out.map((s) => noteAt(s));
}

const plain = (n) => Math.abs(n.acc) <= 1 && !['E♯', 'B♯', 'C♭', 'F♭'].includes(nameOf(n));
const opts4 = (right, wrong) => shuffle([right, ...shuffle([...new Set(wrong)].filter((x) => x !== right)).slice(0, 3)]).map((v) => ({ value: v, label: v }));

export const GEN = {
  clefs(s) {
    const clef = adaptivePick('reading', s.clefs, (c) => `clef:${c}`, s.adaptive), [lo, hi] = CLEFS[clef].lines;
    const n = noteAt(lo - 2 + rand(hi - lo + 5));
    return { prompt: 'Name this note', clef, visual: () => scoreEl({ clef, measures: [[ev(n)]], barlines: false, endBar: 'none' }), item: `clef:${clef}`, right: nameOf(n), choices: LETTERS.map((l) => ({ value: l, label: l })), sound: [midiOf(n)], why: `${CLEFS[clef].name} clef: ${WHERE[clef]}` };
  },
  transpose(s) {
    const [name, st, se, how] = adaptivePick('reading', INSTRUMENTS, (x) => `inst:${x[0]}`, s.adaptive);
    let written, sounding;
    do { written = noteAt(29 + rand(10), pick([0, 0, 0, 1, -1])); sounding = above(written, st, se); } while (![written, sounding].every(plain));
    const toConcert = Math.random() < 0.65, given = toConcert ? written : sounding, want = toConcert ? sounding : written;
    const bass = !toConcert && midiOf(given) < 57;
    return { prompt: toConcert ? `${name}: which note sounds?` : `${name}: this note must sound. Which note do you write?`, visual: () => scoreEl({ clef: bass ? 'bass' : 'treble', measures: [[ev(given)]], barlines: false, endBar: 'none' }), item: `inst:${name}`, right: nameOf(want),
      choices: opts4(nameOf(want), [above(given, -st, -se), above(given, st, se), above(given, -1, -2), above(given, 1, 2), above(given, -4, -7), above(given, 4, 7), above(given, -2, -3), given, above(want, 1, 2), above(want, -1, -1), above(want, -1, -2), above(want, 3, 5), above(want, 4, 7)].filter(plain).map(nameOf)), sound: [midiOf(sounding)], why: `it sounds ${how} than written` };
  },
  score(s) {
    const shape = adaptivePick('reading', Object.keys(SHAPES).filter((x) => x !== 'augmented'), (x) => `score:${x}`, s.adaptive);
    const q = scoreChord(s.score, shape), label = (r, sh) => `${nameOf(r)} ${sh}`;
    const staves = SCORES[s.score].map(([name, clef], i) => ({ clef, measures: [[ev(q.written[i], 48, { above: name })]] }));
    const same = Object.keys(SHAPES).filter((x) => x !== 'augmented' && SHAPES[x].length === SHAPES[shape].length);
    return { prompt: 'Which chord sounds?', visual: () => scoreEl({ staves, measures: [], endBar: 'none', measureNumbers: false }), item: `score:${shape}`, right: label(q.root, shape),
      choices: opts4(label(q.root, shape), [...same.map((x) => label(q.root, x)), ...q.notes.map((n) => label(n, pick(same))), label(q.written[2], shape)]), sound: q.notes.map(midiOf), why: `from the bass up: ${q.notes.slice().reverse().map(nameOf).join(' ')}` };
  },
};

function mountPlay(root, s) {
  const T = timers(), score = scoreBar();
  const promptEl = h('div', { class: 'prompt' }), staffBox = h('div', { class: 'visual' }), fb = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  let clef, line, at, marks, missed, t0;
  const draw = () => clear(staffBox).append(scoreEl({ clef, measures: [line.map((n, i) => ev(n, 12, { color: marks[i] || null }))], barlines: false, endBar: 'none', highlight: at < line.length ? at : -1 }));
  const next = () => {
    T.clear(); stopAll();
    clef = adaptivePick('reading', s.clefs, (c) => `play:${c}`, s.adaptive);
    line = readingLine(clef, 8); at = 0; marks = []; missed = false; t0 = Date.now();
    promptEl.textContent = `${CLEFS[clef].name} clef: play the line`;
    fb.textContent = 'The octave counts.'; fb.className = 'feedback';
    draw();
  };
  const hit = (m) => {
    if (!line || at >= line.length) return;
    if (m !== midiOf(line[at])) {
      if (!missed) { missed = true; record('reading', `play:${clef}`, false); score.add(false); marks[at] = 'var(--bad)'; draw(); }
      fb.textContent = mod(m, 12) === mod(midiOf(line[at]), 12) ? 'Right note, wrong octave.' : 'Not that one. Look again.'; fb.className = 'feedback bad';
      return;
    }
    if (!missed) { record('reading', `play:${clef}`, true); score.add(true); marks[at] = 'var(--good)'; }
    missed = false; at++; draw(); fb.textContent = ''; fb.className = 'feedback';
    if (at === line.length) { fb.textContent = `Done: ${((Date.now() - t0) / 1000 / line.length).toFixed(1)} seconds a note. Under one second is fluent.`; fb.className = 'feedback good'; T.set(next, 2200); }
  };
  const input = pianoInput({ lo: 36, hi: 84, sound: s.sound, onKey: hit, onMidi: (e) => { if (e.on) hit(e.midi); } });
  const controls = h('div', { class: 'controls' }, h('button', { class: 'btn', onclick: () => { stopAll(); line.forEach((n, i) => playNote(midiOf(n), now() + i * 0.5, 0.45)); } }, 'Hear it'), h('button', { class: 'btn', onclick: next }, 'New line'));
  root.append(h('div', { class: 'quiz' }, score.el, promptEl, staffBox, controls, fb, input.el));
  next();
  return () => { T.clear(); stopAll(); input.stop(); };
}

const ex = {
  id: 'reading',
  title: 'Clef & Score Reading',
  icon: '',
  category: 'Reading',
  desc: 'Read alto and tenor clefs, transposing instruments and chords in open score, then play what you read.',
  defaults: { task: 'clefs', clefs: ['alto'], score: 'quartet', sound: false, onWrong: 'reveal', adaptive: true },
  settings: [
    { key: 'task', label: 'Task', type: 'select', options: [['clefs', 'Name notes'], ['transpose', 'Transposing instruments'], ['score', 'Name chords in a score'], ['play', 'Play a line (MIDI or on-screen keys)']] },
    { key: 'clefs', label: 'Clefs', type: 'multi', min: 1, options: Object.entries(CLEFS).map(([k, c]) => [k, c.name]), when: (s) => s.task === 'clefs' || s.task === 'play' },
    { key: 'score', label: 'Score', type: 'seg', options: [['quartet', 'String quartet'], ['winds', 'Winds, transposing']], when: (s) => s.task === 'score' },
    { key: 'sound', label: 'Sound the notes of the MIDI piano here too', type: 'toggle', when: (s) => s.task === 'play' },
    { ...ON_WRONG, when: (s) => s.task !== 'play' },
    { key: 'adaptive', label: 'Adaptive', type: 'toggle' },
  ],
  mount(root, s) {
    if (s.task === 'play') return mountPlay(root, s);
    return runQuiz(root, {
      id: ex.id, cols: (_, c) => (s.task === 'score' ? 1 : Math.min(4, c.length)), choices: (_, q) => q.opts,
      makeQuestion() {
        const g = GEN[s.task](s), t0 = Date.now();
        const play = () => { stopAll(); playChord(g.sound, now(), 1.4); };
        return { parts: 1, prompt: g.prompt, visual: g.visual(), opts: g.choices, answer: () => g.right, item: () => g.item, start: () => {}, play, noReplay: true, advance: s.task === 'clefs' ? 500 : 900,
          onDone: () => { play(); return s.task === 'clefs' ? 0 : 900; }, reveal: () => { const took = (Date.now() - t0) / 1000; return `(${g.why}${took < 60 ? `; ${took.toFixed(1)} s` : ''})`; } };
      },
    }, s);
  },
};
export default ex;
