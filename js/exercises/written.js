// Written theory: generated drills in notation reading, spelling, analysis, set theory and row technique.
import { runQuiz, ON_WRONG } from '../ui.js';
import { LETTERS, LETTER_PC, KEY_NAMES, makeKey, keySignature, mod, pick, rand, shuffle, spellDegree } from '../theory.js';
import { playChord, playSeq, now, stopAll } from '../audio.js';
import { adaptivePick } from '../storage.js';
import { parseExample } from '../lesson.js';
import { scoreEl } from '../engrave.js';

const ACC_TXT = { '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: 'x' };
const ACC_SYM = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
const nameOf = (n) => LETTERS[n.letter] + ACC_SYM[n.acc];
const midiOf = (n) => 12 * (n.oct + 1) + LETTER_PC[n.letter] + n.acc;
const txt = (n) => LETTERS[n.letter] + ACC_TXT[n.acc] + n.oct;

/** The note `steps` letters and `semis` semitones above n, correctly spelled. */
export function above(n, steps, semis) {
  const s = n.letter + steps;
  const letter = mod(s, 7), oct = n.oct + Math.floor(s / 7);
  return { letter, oct, acc: midiOf(n) + semis - (12 * (oct + 1) + LETTER_PC[letter]) };
}
const okNote = (n) => Math.abs(n.acc) <= 1;

// chord shapes as [letter steps, semitones] above the root
export const SHAPES = {
  'major': [[0, 0], [2, 4], [4, 7]], 'minor': [[0, 0], [2, 3], [4, 7]], 'diminished': [[0, 0], [2, 3], [4, 6]], 'augmented': [[0, 0], [2, 4], [4, 8]],
  'major 7th': [[0, 0], [2, 4], [4, 7], [6, 11]], 'dominant 7th': [[0, 0], [2, 4], [4, 7], [6, 10]], 'minor 7th': [[0, 0], [2, 3], [4, 7], [6, 10]],
  'half-diminished 7th': [[0, 0], [2, 3], [4, 6], [6, 10]], 'diminished 7th': [[0, 0], [2, 3], [4, 6], [6, 9]],
};
const stack = (root, shape) => SHAPES[shape].map(([a, b]) => above(root, a, b));
/** k-th inversion: move the lowest k notes up an octave. */
const invert = (notes, k) => [...notes.slice(k), ...notes.slice(0, k).map((n) => ({ ...n, oct: n.oct + 1 }))];

const staff = (src, { key = null, clef = 'treble' } = {}) => scoreEl({ key, clef, measures: parseExample(src, { key }), barlines: false, endBar: 'none' });
const chordTxt = (notes) => `[${notes.map(txt).join('')}]w`;
const soundChord = (notes) => () => { stopAll(); playChord(notes.map(midiOf), now(), 1.6); };
/** The right answer plus three distinct wrong ones, shuffled. */
const options = (right, wrong) => shuffle([right, ...shuffle([...new Set(wrong)].filter((x) => x !== right)).slice(0, 3)]).map((v) => ({ value: v, label: v }));

const INTERVALS = [];
[['P', 'A', 'd'], ['m', 'M', 'A'], ['m', 'M', 'd'], ['P', 'A', 'd'], ['P', 'd', 'A'], ['m', 'M', 'A'], ['m', 'M', 'd'], ['P']].forEach((qs, i) => {
  const base = [0, 2, 4, 5, 7, 9, 11, 12][i], perfect = [0, 3, 4, 7].includes(i);
  qs.forEach((q) => { if (i === 0) return; INTERVALS.push({ steps: i, semis: base + (perfect ? { P: 0, A: 1, d: -1 } : { M: 0, m: -1, A: 1, d: -2 })[q], name: q + (i + 1) }); });
});

// chromatic chords: [label, root as [degree, alteration], shape] or explicit notes from the tonic [steps, semis]
const CHROMATIC = {
  'V⁷/V': [[1, 2], [3, 6], [5, 9], [7, 12]], 'V⁷/ii': [[5, 9], [7, 13], [9, 16], [11, 19]], 'V⁷/vi': [[2, 4], [4, 8], [6, 11], [8, 14]], 'V⁷/IV': [[0, 0], [2, 4], [4, 7], [6, 10]],
  'vii°⁷/V': [[3, 6], [5, 9], [7, 12], [9, 15]], '♭II⁶ (Neapolitan)': [[3, 5], [5, 8], [8, 13]], 'It⁺⁶': [[5, 8], [7, 12], [10, 18]], 'Fr⁺⁶': [[5, 8], [7, 12], [8, 14], [10, 18]],
  'Ger⁺⁶': [[5, 8], [7, 12], [9, 15], [10, 18]], 'iv (borrowed)': [[3, 5], [5, 8], [7, 12]], '♭VI': [[5, 8], [7, 12], [9, 15]], '♭III': [[2, 3], [4, 7], [6, 10]],
};
const ROMAN = { major: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], minor: ['i', 'ii°', 'III', 'iv', 'V', 'VI', 'vii°'] };

/** Normal order, then the more left-packed of the set and its inversion, transposed to 0 (Rahn's prime form). */
export function primeForm(pcs) {
  const s = [...new Set(pcs.map((p) => mod(p, 12)))].sort((a, b) => a - b);
  const best = (set) => {
    const rots = set.map((_, i) => set.map((__, k) => mod(set[(i + k) % set.length] - set[i], 12)));
    return rots.sort((a, b) => { for (let k = a.length - 1; k > 0; k--) if (a[k] !== b[k]) return a[k] - b[k]; return 0; })[0];
  };
  const a = best(s), b = best(s.map((p) => mod(-p, 12)).sort((x, y) => x - y));
  for (let k = a.length - 1; k > 0; k--) if (a[k] !== b[k]) return a[k] < b[k] ? a : b;
  return a;
}
const HEX = '0123456789TE';
const formName = (pcs) => `(${primeForm(pcs).map((x) => HEX[x]).join('')})`;
export const rowForm = (row, form, n) => {
  const p = row.map((x) => mod(x - row[0], 12));
  const base = form.endsWith('I') ? p.map((x) => mod(-x, 12)) : p;
  const t = base.map((x) => mod(x + n, 12));
  return form.startsWith('R') ? t.reverse() : t;
};

const GEN = {
  keys() {
    const mode = pick(['major', 'minor']), name = pick(KEY_NAMES[mode]);
    const key = makeKey(name, mode), sig = keySignature(key);
    return { prompt: `Which ${mode} key has this signature?`, visual: staff('rw', { key }), item: `keys:${sig.count}${sig.type === 'sharp' ? '♯' : '♭'} ${mode}`, right: name, wrong: KEY_NAMES[mode], why: sig.count ? `${sig.count} ${sig.type}${sig.count > 1 ? 's' : ''}` : 'no sharps or flats' };
  },
  intervals(s) {
    const iv = adaptivePick('written', INTERVALS, (x) => `interval:${x.name}`, s.adaptive);
    let lo, hi;
    do { lo = { letter: rand(7), oct: 4, acc: pick([0, 0, 0, 1, -1]) }; hi = above(lo, iv.steps, iv.semis); } while (!okNote(hi));
    return { prompt: 'Name the interval', visual: staff(`${txt(lo)}w ${txt(hi)}w`), item: `interval:${iv.name}`, right: iv.name,
      wrong: INTERVALS.filter((x) => Math.abs(x.steps - iv.steps) <= 1).map((x) => x.name), play: () => { stopAll(); playSeq([midiOf(lo), midiOf(hi)], now(), 0.7); }, why: `${nameOf(lo)} up to ${nameOf(hi)} is ${iv.semis} semitone${iv.semis === 1 ? '' : 's'}` };
  },
  chords(s) {
    const shape = adaptivePick('written', Object.keys(SHAPES), (x) => `chord:${x}`, s.adaptive);
    let root, notes;
    do { root = { letter: rand(7), oct: 4, acc: pick([0, 0, 0, 1, -1]) }; notes = stack(root, shape); } while (!notes.every(okNote));
    const inv = rand(notes.length), v = invert(notes, inv);
    const label = (r, sh) => `${nameOf(r)} ${sh}`;
    const same = Object.keys(SHAPES).filter((x) => SHAPES[x].length === SHAPES[shape].length);
    return { prompt: 'Name the chord (root and quality)', visual: staff(chordTxt(v)), item: `chord:${shape}`, right: label(root, shape),
      wrong: [label(v[0], shape), ...same.map((x) => label(root, x)), ...notes.map((n) => label(n, pick(same)))], play: soundChord(v), why: ['root position', 'first inversion', 'second inversion', 'third inversion'][inv] };
  },
  roman() {
    const mode = pick(['major', 'minor']), key = makeKey(pick(KEY_NAMES[mode].slice(0, 9)), mode);
    const d = rand(7), seventh = d === 4 ? Math.random() < 0.5 : false;
    const deg = (i) => { const sp = spellDegree(key, i, mode === 'minor' && mod(i, 7) === 6 && (d === 4 || d === 6) ? 1 : 0); return { ...sp, oct: 4 + Math.floor((key.letter + i) / 7) }; };
    let notes = [0, 2, 4, ...(seventh ? [6] : [])].map((k) => deg(d + k));
    const inv = rand(seventh ? 4 : 3);
    notes = invert(notes, inv);
    if (notes[0].oct > 4) notes = notes.map((n) => ({ ...n, oct: n.oct - 1 }));
    const fig = seventh ? ['⁷', '⁶₅', '⁴₃', '⁴₂'] : ['', '⁶', '⁶₄'];
    const R = ROMAN[mode], right = R[d] + fig[inv];
    return { prompt: `${key.label}: analyse the chord`, visual: staff(chordTxt(notes), { key }), item: `roman:${right}`, right,
      wrong: [...fig.map((f) => R[d] + f), ...[1, 2, 4, 5].map((k) => R[(d + k) % 7] + (seventh && (d + k) % 7 !== 4 ? '' : fig[inv]))], play: soundChord(notes) };
  },
  chromatic(s) {
    const id = adaptivePick('written', Object.keys(CHROMATIC), (x) => `chromatic:${x}`, s.adaptive);
    const key = makeKey(pick(['C', 'G', 'D', 'A', 'F', 'B♭', 'E♭']));
    const tonic = { letter: key.letter, oct: 3, acc: spellDegree(key, 0).acc };
    const notes = CHROMATIC[id].map(([a, b]) => above(tonic, a, b));
    const lift = midiOf(notes[0]) < 57 ? 1 : 0;
    const v = notes.map((n) => ({ ...n, oct: n.oct + lift }));
    return { prompt: `${key.label}: name the chromatic chord`, visual: staff(chordTxt(v), { key }), item: `chromatic:${id}`, right: id, wrong: Object.keys(CHROMATIC), play: soundChord(v), why: v.map(nameOf).join(' ') };
  },
  sets(s) {
    const n = pick([3, 3, 4]);
    let pcs; do { pcs = shuffle([...Array(12).keys()]).slice(0, n); } while (primeForm(pcs)[n - 1] < n);
    const spell = (p) => ({ 0: 'C4', 1: 'C#4', 2: 'D4', 3: 'Eb4', 4: 'E4', 5: 'F4', 6: 'F#4', 7: 'G4', 8: 'Ab4', 9: 'A4', 10: 'Bb4', 11: 'B4' })[p];
    const right = formName(pcs), wrong = [];
    while (new Set(wrong.filter((x) => x !== right)).size < 6) wrong.push(formName(shuffle([...Array(12).keys()]).slice(0, n)));
    return { prompt: `Prime form of this ${n === 3 ? 'trichord' : 'tetrachord'}?`, visual: staff(pcs.map((p) => spell(p) + 'q').join(' ')), item: `set:${n === 3 ? 'trichords' : 'tetrachords'}`, right, wrong, play: () => { stopAll(); playSeq(pcs.map((p) => 60 + p), now(), 0.4); }, why: `pitch classes {${pcs.slice().sort((a, b) => a - b).map((x) => HEX[x]).join(', ')}}` };
  },
  rows() {
    const row = shuffle([...Array(12).keys()]).map((x, _, a) => mod(x - a[0], 12));
    const form = pick(['P', 'I', 'R', 'RI']), n = rand(12);
    const show = (r) => r.slice(0, 5).map((x) => HEX[x]).join(' ') + ' …';
    const right = show(rowForm(row, form, n));
    return { prompt: `How does ${form}${n} of this row begin?`, visual: Object.assign(document.createElement('p'), { className: 'hist-q-text center', textContent: `P0 = ${row.map((x) => HEX[x]).join(' ')}` }), item: `row:${form}`, right,
      wrong: [...['P', 'I', 'R', 'RI'].map((f) => show(rowForm(row, f, n))), ...[1, 2, 5].map((k) => show(rowForm(row, form, n + k)))], why: { P: 'add the index to every member of P0', I: 'subtract each member of P0 from the index', R: 'the P form with the same index, read backwards', RI: 'the I form with the same index, read backwards' }[form] };
  },
};
export const TOPICS = [['keys', 'Key signatures'], ['intervals', 'Interval spelling'], ['chords', 'Triads & 7th chords'], ['roman', 'Roman numerals & inversions'], ['chromatic', 'Chromatic chords'], ['sets', 'Set classes (prime form)'], ['rows', 'Twelve-tone rows']];

const ex = {
  id: 'written',
  title: 'Written Theory',
  icon: '',
  category: 'Theory',
  desc: 'Read and analyse on the page: key signatures, interval and chord spelling, Roman numerals, chromatic chords, set classes and tone rows.',
  defaults: { topic: 'keys', onWrong: 'reveal', adaptive: true },
  settings: [
    { key: 'topic', label: 'Topic', type: 'select', options: TOPICS },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive', type: 'toggle' },
  ],
  mount(root, s) {
    return runQuiz(root, {
      id: ex.id,
      cols: () => 2,
      choices: (_, q) => q.opts,
      makeQuestion() {
        const g = GEN[s.topic](s);
        return { parts: 1, prompt: g.prompt, visual: g.visual, opts: options(g.right, g.wrong), answer: () => g.right, item: () => g.item, start: () => {}, play: g.play || (() => {}), noReplay: !g.play, reveal: () => (g.why ? `(${g.why})` : '') };
      },
    }, s);
  },
};
export default ex;
export { GEN };
