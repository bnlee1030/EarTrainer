// Six calculators: accidentals, intervals, scales, chords, Roman-numeral analysis and the twelve-tone matrix.
import { h, clear } from './ui.js';
import { CHORDS, SCALES, LETTERS, PC_BOTH, keySignature, keySigAccFor, makeKey, parseName, mod, shuffle } from './theory.js';
import { playChord, playSeq, now, stopAll } from './audio.js';
import { keyboard } from './keyboard.js';
import { ministaff } from './ministaff.js';
import { above, accText, nameOf, midiOf, scaleNotes, chordNotes, invert, intervalBetween, longInterval, SPELLED_INTERVALS, ALL_KEYS, ANALYSED, numeralOf, diatonicChords, secondaryOf, tonicOf, matrixOf } from './spell.js';

export const CALCULATORS = [
  ['accidental', 'Accidental Calculator', 'what a key does to each note'],
  ['interval', 'Interval Calculator', 'a distance, or the note at that distance'],
  ['scale', 'Scale Calculator', 'the notes of any scale'],
  ['chord', 'Chord Calculator', 'the notes of any chord'],
  ['analysis', 'Analysis Calculator', 'the Roman numeral of a chord'],
  ['matrix', 'Matrix Calculator', 'every form of a twelve-tone row'],
];
const NOTES = LETTERS.flatMap((l) => [`${l}♭`, l, `${l}♯`]);
const note = (name, oct = 4) => { const { letter, acc } = parseName(name); return { letter, acc, oct }; };
// kept while the app is open, so that a calculator is as you left it
const S = {
  accidental: { mode: 'major', tonic: 'E♭', letter: 'B' }, interval: { from: 'C', iv: 'P5', dir: 'up', a: 'D', b: 'B♭' }, scale: { tonic: 'D', scale: 'major' },
  chord: { root: 'C', chord: 'dom7', inv: 0 }, analysis: { mode: 'major', tonic: 'C', root: 'G', chord: 'dom7', inv: 0 }, matrix: { row: [], names: true },
};

const field = (label, options, value, onchange) => h('label', { class: 'calc-field' }, h('span', {}, label),
  h('select', { onchange: (e) => onchange(options[e.target.selectedIndex][0]) }, options.map(([v, l]) => h('option', { selected: v === value }, l))));
const same = (list) => list.map((x) => [x, x]);
const seg = (options, value, onchange) => h('div', { class: 'seg' }, options.map(([v, l]) => h('button', { class: 'seg-btn' + (v === value ? ' on' : ''), 'aria-pressed': String(v === value), onclick: () => onchange(v) }, l)));
const result = (big, small) => h('div', { class: 'calc-out', role: 'status' }, h('b', {}, big), small ? h('span', {}, small) : null);
const play = (fn) => h('div', { class: 'controls center' }, h('button', { class: 'btn', onclick: () => { stopAll(); fn(); } }, '▸ Listen'));
const table = (head, rows) => h('div', { class: 'table-wrap' }, h('table', { class: 'lesson-table' }, h('thead', {}, h('tr', {}, head.map((x) => h('th', {}, x)))), h('tbody', {}, rows.map((r) => h('tr', {}, r.map((x) => h('td', {}, x)))))));
/** The notes marked on the keys, moved by octaves so that they fit. */
function keysFor(notes) {
  const ms = notes.map(midiOf), d = Math.ceil((48 - Math.min(...ms)) / 12) * 12, at = ms.map((m) => m + d), top = Math.max(71, ...at);
  return h('div', { class: 'kbd-box fit' }, keyboard({ lo: 48, hi: [1, 3, 6, 8, 10].includes(top % 12) ? top + 1 : top, labels: 'none', marks: Object.fromEntries(at.map((m) => [m, 'sel'])) }).el);
}
const keyFields = (s, set) => [seg([['major', 'Major'], ['minor', 'Minor']], s.mode, (mode) => set({ mode, tonic: ALL_KEYS[mode].includes(s.tonic) ? s.tonic : ALL_KEYS[mode][7] })), field('Key', same(ALL_KEYS[s.mode]), s.tonic, (tonic) => set({ tonic }))];

const PAGES = {
  accidental(s, set) {
    const key = makeKey(s.tonic, s.mode), sig = keySignature(key), n = { letter: LETTERS.indexOf(s.letter), oct: 4 }, acc = keySigAccFor(key, n.letter);
    return [keyFields(s, set), field('Note', same(LETTERS), s.letter, (letter) => set({ letter })),
      result(s.letter + accText(acc), `In ${key.label}, ${s.letter} is ${acc ? (acc > 0 ? 'sharp' : 'flat') : 'natural'}. The signature has ${sig.count ? `${sig.count} ${sig.type}${sig.count > 1 ? 's' : ''}` : 'no sharps or flats'}.`),
      ministaff({ sig, cols: [[{ ...n, acc: 0 }]], label: `${s.letter} in ${key.label}` }),
      table(LETTERS, [LETTERS.map((l, i) => l + accText(keySigAccFor(key, i)))])];
  },
  interval(s, set) {
    const [, steps, semis] = SPELLED_INTERVALS.find(([x]) => x === s.iv), d = s.dir === 'up' ? 1 : -1, from = note(s.from), to = above(from, d * steps, d * semis);
    const a = note(s.a); let b = note(s.b); if (b.letter < a.letter || (b.letter === a.letter && b.acc < a.acc)) b = { ...b, oct: 5 };
    const name = intervalBetween(a, b);
    return [h('h2', { class: 'lesson-h' }, 'Find the note'), field('From', same(NOTES), s.from, (v) => set({ from: v })), field('Interval', SPELLED_INTERVALS.map(([x]) => [x, longInterval(x)]), s.iv, (iv) => set({ iv })), seg([['up', 'Up'], ['down', 'Down']], s.dir, (dir) => set({ dir })),
      result(nameOf(to), `a ${longInterval(s.iv)} ${s.dir === 'up' ? 'above' : 'below'} ${s.from}`.replace(/^a (?=[ao])/, 'an ')), ministaff({ cols: [[from], [to]], label: `${s.from} and ${nameOf(to)}` }), play(() => playSeq([midiOf(from), midiOf(to)], now(), 0.6)),
      h('h2', { class: 'lesson-h' }, 'Name the interval'), field('Lower note', same(NOTES), s.a, (v) => set({ a: v })), field('Upper note', same(NOTES), s.b, (v) => set({ b: v })),
      result(name ? longInterval(name) : 'No usual name', name ? `${name}, from ${s.a} up to ${s.b}` : 'These two spellings are too far apart; respell one of the notes.'), ministaff({ cols: [[a], [b]], label: `${s.a} and ${s.b}` }), play(() => playSeq([midiOf(a), midiOf(b)], now(), 0.6))];
  },
  scale(s, set) {
    const notes = scaleNotes(note(s.tonic), s.scale), iv = [...SCALES[s.scale].iv, 12];
    return [field('Tonic', same(NOTES), s.tonic, (tonic) => set({ tonic })), field('Scale', Object.entries(SCALES).map(([k, v]) => [k, v.name]), s.scale, (scale) => set({ scale })),
      result(notes.map(nameOf).join(' '), 'Half steps between the notes: ' + iv.slice(1).map((x, i) => x - iv[i]).join(' ')), ministaff({ cols: notes.map((n) => [n]), sp: 9, label: notes.map(nameOf).join(' ') }), keysFor(notes), play(() => playSeq(notes.map(midiOf), now(), 0.3))];
  },
  chord(s, set) {
    const base = chordNotes(note(s.root), s.chord), inv = Math.min(s.inv, base.length > 4 ? 0 : base.length - 1), notes = invert(base, inv);
    return [field('Root', same(NOTES), s.root, (root) => set({ root })), field('Chord', Object.entries(CHORDS).map(([k, c]) => [k, `${c.name}${c.sym ? ` (${c.sym})` : ''}`]), s.chord, (chord) => set({ chord })),
      base.length <= 4 ? seg(['Root', '1st inv.', '2nd inv.', '3rd inv.'].slice(0, base.length).map((l, i) => [i, l]), inv, (x) => set({ inv: x })) : null,
      result(s.root + CHORDS[s.chord].sym + (inv ? '/' + nameOf(notes[0]) : ''), notes.map(nameOf).join(' ')), ministaff({ cols: [notes], label: notes.map(nameOf).join(' ') }), keysFor(notes), play(() => playChord(notes.map(midiOf), now(), 1.8))];
  },
  analysis(s, set) {
    const key = makeKey(s.tonic, s.mode), base = chordNotes(note(s.root), s.chord), inv = Math.min(s.inv, base.length - 1), notes = invert(base, inv), sec = secondaryOf(key, base[0], s.chord);
    const t = tonicOf(key), triads = diatonicChords(key), inKey = [...triads, ...diatonicChords(key, 4)].some((c) => c.id === s.chord && nameOf(c.root) === s.root);
    return [keyFields(s, set), field('Chord root', same(NOTES), s.root, (root) => set({ root })), field('Chord', ANALYSED.map((k) => [k, `${CHORDS[k].name}${CHORDS[k].sym ? ` (${CHORDS[k].sym})` : ''}`]), s.chord, (chord) => set({ chord })),
      seg(['Root', '1st inv.', '2nd inv.', '3rd inv.'].slice(0, base.length).map((l, i) => [i, l]), inv, (x) => set({ inv: x })),
      result(numeralOf(key, base[0], s.chord, inv), `${s.root}${CHORDS[s.chord].sym} (${notes.map(nameOf).join(' ')}) in ${key.label}${inKey ? '.' : sec ? `: outside the key. It may also be ${sec}${inv ? ', inverted' : ''}.` : ': outside the key.'}`),
      ministaff({ sig: null, cols: [notes], label: notes.map(nameOf).join(' ') }), play(() => { const e = playChord([midiOf(t) - 12, ...triads[0].notes.map(midiOf)], now(), 1); playChord(notes.map(midiOf), e + 0.1, 1.6); }),
      h('h2', { class: 'lesson-h' }, `The chords of ${key.label}`), table(['Triad', 'Chord', 'Notes'], triads.map((c) => [c.numeral, nameOf(c.root) + CHORDS[c.id].sym, c.notes.map(nameOf).join(' ')])),
      table(['Seventh', 'Chord', 'Notes'], diatonicChords(key, 4).map((c) => [c.numeral, nameOf(c.root) + CHORDS[c.id].sym, c.notes.map(nameOf).join(' ')])),
      s.mode === 'minor' ? h('p', { class: 'caption' }, 'V and vii° use the raised seventh degree, as in the harmonic minor scale.') : null];
  },
  matrix(s, set) {
    const show = (p) => (s.names ? PC_BOTH[p].split('/')[0] : '0123456789TE'[p]), row = s.row;
    const hear = (pcs) => { stopAll(); playSeq(pcs.map((p) => 60 + p), now(), 0.28); };
    const out = [h('p', { class: 'caption center' }, row.length < 12 ? `Tap the twelve notes in the order of your row (${row.length} so far).` : 'Your row is the top line. Tap a label to hear that form.'), seg([[true, 'Note names'], [false, 'Numbers']], s.names, (names) => set({ names })),
      h('div', { class: 'pcs' }, PC_BOTH.map((_, p) => h('button', { class: 'btn', disabled: row.includes(p), onclick: () => set({ row: [...row, p] }) }, show(p)))),
      h('div', { class: 'controls center' }, h('button', { class: 'btn', disabled: !row.length, onclick: () => set({ row: row.slice(0, -1) }) }, 'Undo'), h('button', { class: 'btn', disabled: !row.length, onclick: () => set({ row: [] }) }, 'Clear'), h('button', { class: 'btn', onclick: () => set({ row: shuffle([...Array(12).keys()]) }) }, 'Random row'))];
    if (row.length < 12) return [...out, h('p', { class: 'calc-row' }, row.map(show).join(' '))];
    const m = matrixOf(row), col = (j) => m.map((r) => r[j]);
    const lab = (form, n, pcs) => h('th', {}, h('button', { 'aria-label': `Hear ${form}${n}`, onclick: () => hear(pcs) }, form, h('sub', {}, n)));
    return [...out, h('div', { class: 'table-wrap' }, h('table', { class: 'matrix' },
      h('tr', {}, h('th'), m[0].map((n, j) => lab('I', n, col(j))), h('th')),
      m.map((r) => h('tr', {}, lab('P', r[0], r), r.map((p) => h('td', {}, show(p))), lab('R', r[0], r.slice().reverse()))),
      h('tr', {}, h('th'), m[0].map((n, j) => lab('RI', n, col(j).reverse())), h('th')))),
    h('p', { class: 'caption' }, 'Read P left to right, R right to left, I downwards and RI upwards. Each number is the pitch class (C = 0) on which the P or I form begins; R and RI keep the number of the form they reverse.')];
  },
};

/** Returns a clean-up function. */
export function calculatorPage(app, id, titleBlock) {
  const [, title, hint] = CALCULATORS.find(([x]) => x === id);
  app.append(titleBlock('', title, hint));
  const host = h('div', { class: 'calc' });
  app.append(host, h('p', { class: 'tool-jump' }, CALCULATORS.filter(([x]) => x !== id).map(([x, t]) => h('a', { class: 'chip', href: '#/calc/' + x }, t.replace(' Calculator', '')))));
  const draw = () => {
    const at = [...host.querySelectorAll('select,button')].indexOf(document.activeElement);
    clear(host).append(...PAGES[id](S[id], (patch) => { Object.assign(S[id], patch); draw(); }).flat().filter(Boolean));
    if (at >= 0) host.querySelectorAll('select,button')[at]?.focus({ preventScroll: true });
  };
  draw();
  return stopAll;
}
